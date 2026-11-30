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
if (!dbUrl) {
  console.error("Missing DATABASE_URL");
  process.exit(1);
}

const sql = neon(dbUrl);

async function main() {
  console.log("=== Migrating technicians (handyman directory) to Neon Postgres ===");

  await sql`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`;

  await sql`
    CREATE TABLE IF NOT EXISTS technicians (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      property_id UUID NOT NULL REFERENCES properties(id) ON DELETE CASCADE,
      landlord_id TEXT NOT NULL,
      name VARCHAR(255) NOT NULL,
      phone VARCHAR(50) NOT NULL,
      telegram VARCHAR(100),
      category VARCHAR(30) NOT NULL DEFAULT 'general',
      experience_years INTEGER,
      standard_rate_usd NUMERIC(10, 2),
      notes TEXT,
      is_active BOOLEAN NOT NULL DEFAULT TRUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `;

  await sql`CREATE INDEX IF NOT EXISTS idx_technicians_property ON technicians(property_id) WHERE is_active;`;

  // The property table shipped with the original developer's own ABA account and
  // address as column defaults, so every new signup inherited a stranger's bank
  // details. New properties must start blank and be filled in via Settings.
  await sql`ALTER TABLE properties ALTER COLUMN aba_account_name DROP DEFAULT;`;
  await sql`ALTER TABLE properties ALTER COLUMN aba_account_number DROP DEFAULT;`;
  await sql`ALTER TABLE properties ALTER COLUMN khan DROP DEFAULT;`;
  await sql`ALTER TABLE properties ALTER COLUMN sangkat DROP DEFAULT;`;

  console.log("Done. technicians table ready; fake property defaults removed.");
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
