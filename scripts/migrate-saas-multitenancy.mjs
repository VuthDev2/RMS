import { neon } from "@neondatabase/serverless";
import fs from "fs";
import path from "path";

// Load .env.local
const envPath = path.resolve(process.cwd(), ".env.local");
if (fs.existsSync(envPath)) {
  const envContent = fs.readFileSync(envPath, "utf-8");
  for (const line of envContent.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
  }
}

const dbUrl = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL;
const sql = neon(dbUrl);

async function migrateMultiTenancy() {
  console.log("Migrating database to Multi-Tenant SaaS architecture...");

  // 1. Create properties table
  await sql`
    CREATE TABLE IF NOT EXISTS properties (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      landlord_id TEXT NOT NULL,
      name VARCHAR(255) NOT NULL,
      property_type VARCHAR(100) NOT NULL DEFAULT 'Boarding House (បន្ទប់ជួល)',
      address TEXT,
      province VARCHAR(100) DEFAULT 'Phnom Penh',
      khan VARCHAR(100) DEFAULT 'Toul Kork',
      sangkat VARCHAR(100) DEFAULT 'Boeung Kak 2',
      phone VARCHAR(50),
      aba_account_name VARCHAR(100) DEFAULT 'Saravuth Kry',
      aba_account_number VARCHAR(50) DEFAULT '000 123 456',
      electric_rate_khr INT NOT NULL DEFAULT 1000,
      water_rate_khr INT NOT NULL DEFAULT 2000,
      garbage_fee_khr INT NOT NULL DEFAULT 4000,
      exchange_rate INT NOT NULL DEFAULT 4100,
      created_at TIMESTAMPTZ DEFAULT now()
    );
  `;
  console.log("✓ properties table ready");

  // 2. Add property_id and landlord_id columns to rooms if not exists
  await sql`
    ALTER TABLE rooms 
    ADD COLUMN IF NOT EXISTS property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
    ADD COLUMN IF NOT EXISTS landlord_id TEXT;
  `;
  console.log("✓ rooms table updated with multi-tenant foreign keys");

  // 3. Add landlord_id to tenants and invoices
  await sql`
    ALTER TABLE tenants 
    ADD COLUMN IF NOT EXISTS landlord_id TEXT,
    ADD COLUMN IF NOT EXISTS property_id UUID REFERENCES properties(id) ON DELETE CASCADE;
  `;
  await sql`
    ALTER TABLE invoices 
    ADD COLUMN IF NOT EXISTS landlord_id TEXT,
    ADD COLUMN IF NOT EXISTS property_id UUID REFERENCES properties(id) ON DELETE CASCADE;
  `;
  console.log("✓ tenants & invoices tables updated with multi-tenant foreign keys");

  // 4. Find all existing landlords in neon_auth.user
  const users = await sql`SELECT id, name, email FROM neon_auth.user;`;
  console.log(`Found ${users.length} registered landlord(s)`);

  for (const u of users) {
    // Check if property exists for this landlord
    const existingProps = await sql`SELECT id FROM properties WHERE landlord_id = ${u.id};`;
    let propertyId;

    if (existingProps.length === 0) {
      const propName = u.name ? `${u.name}'s Rental Property (បន្ទប់ជួល ${u.name})` : "My Rental Property";
      const newProp = await sql`
        INSERT INTO properties (
          landlord_id,
          name,
          aba_account_name,
          phone
        )
        VALUES (
          ${u.id},
          ${propName},
          ${u.name || "Landlord"},
          '012 345 678'
        )
        RETURNING id;
      `;
      propertyId = newProp[0].id;
      console.log(`✓ Created property "${propName}" for landlord ${u.email}`);
    } else {
      propertyId = existingProps[0].id;
    }

    // Assign existing unlinked rooms to this property if needed
    await sql`
      UPDATE rooms 
      SET property_id = ${propertyId}, landlord_id = ${u.id}
      WHERE landlord_id IS NULL;
    `;
    await sql`
      UPDATE tenants 
      SET property_id = ${propertyId}, landlord_id = ${u.id}
      WHERE landlord_id IS NULL;
    `;
    await sql`
      UPDATE invoices 
      SET property_id = ${propertyId}, landlord_id = ${u.id}
      WHERE landlord_id IS NULL;
    `;
  }

  console.log("🎉 Multi-tenant SaaS migration completed successfully!");
}

migrateMultiTenancy().catch((err) => {
  console.error("Migration error:", err);
  process.exit(1);
});
