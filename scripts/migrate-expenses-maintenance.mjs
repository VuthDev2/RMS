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
  console.log("=== Migrating Expenses & Maintenance tables to Neon Postgres ===");

  await sql`CREATE EXTENSION IF NOT EXISTS "pgcrypto";`;

  // 1. Expenses Table
  await sql`
    CREATE TABLE IF NOT EXISTS expenses (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
      room_id UUID REFERENCES rooms(id) ON DELETE SET NULL,
      category VARCHAR(100) NOT NULL,
      description TEXT NOT NULL,
      amount_usd NUMERIC(14, 2) NOT NULL DEFAULT 0.00,
      amount_khr NUMERIC(14, 0) NOT NULL DEFAULT 0,
      expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
      payment_method VARCHAR(30) DEFAULT 'cash',
      receipt_path TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT now()
    );
  `;
  console.log("✓ expenses table ready");

  // 2. Maintenance Requests Table
  await sql`
    CREATE TABLE IF NOT EXISTS maintenance_requests (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      property_id UUID REFERENCES properties(id) ON DELETE CASCADE,
      room_id UUID REFERENCES rooms(id) ON DELETE CASCADE,
      tenant_id UUID REFERENCES tenants(id) ON DELETE SET NULL,
      issue_category VARCHAR(100) NOT NULL,
      description TEXT NOT NULL,
      priority VARCHAR(30) NOT NULL DEFAULT 'medium',
      status VARCHAR(30) NOT NULL DEFAULT 'pending',
      estimated_cost NUMERIC(14, 2) DEFAULT 0.00,
      actual_cost NUMERIC(14, 2) DEFAULT 0.00,
      reported_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      completed_at TIMESTAMPTZ
    );
  `;
  console.log("✓ maintenance_requests table ready");

  // 3. Seed realistic sample expenses if empty
  const existingExpenses = await sql`SELECT count(*) as count FROM expenses;`;
  if (parseInt(existingExpenses[0].count, 10) === 0) {
    const props = await sql`SELECT id FROM properties LIMIT 1;`;
    if (props.length > 0) {
      const propId = props[0].id;
      const rooms = await sql`SELECT id, room_number FROM rooms WHERE property_id = ${propId} LIMIT 5;`;
      const r102 = rooms.find(r => r.room_number.includes('102'))?.id || null;

      await sql`
        INSERT INTO expenses (property_id, room_id, category, description, amount_usd, amount_khr, expense_date, payment_method)
        VALUES 
          (${propId}, NULL, 'edc_master', 'វិក្កយបត្រភ្លើងមេ EDC ប្រចាំខែ (អគារទាំងមូល)', 125.00, 512500, CURRENT_DATE - INTERVAL '10 days', 'aba'),
          (${propId}, NULL, 'ppwsa_master', 'វិក្កយបត្រទឹកមេ PPWSA ប្រចាំខែ (រដ្ឋាករទឹក)', 35.00, 143500, CURRENT_DATE - INTERVAL '9 days', 'aba'),
          (${propId}, NULL, 'waste_collection', 'សេវាប្រមូលសំរាមប្រចាំខែ (ក្រុមហ៊ុនសំរាម)', 12.20, 50000, CURRENT_DATE - INTERVAL '8 days', 'cash'),
          (${propId}, ${r102}, 'maintenance', 'ជួសជុលទុយោទឹក និងប្តូរក្បាលរ៉ូប៊ីណេបន្ទប់ ១០២', 15.00, 61500, CURRENT_DATE - INTERVAL '3 days', 'cash'),
          (${propId}, NULL, 'cleaning', 'ទិញសាប៊ូជូតឥដ្ឋ និងសម្ភារៈសម្អាតច្រកដើរ', 8.50, 34850, CURRENT_DATE - INTERVAL '1 day', 'cash');
      `;
      console.log("✓ Seeded realistic initial expenses");
    }
  }

  // 4. Seed realistic maintenance requests if empty
  const existingMaint = await sql`SELECT count(*) as count FROM maintenance_requests;`;
  if (parseInt(existingMaint[0].count, 10) === 0) {
    const props = await sql`SELECT id FROM properties LIMIT 1;`;
    if (props.length > 0) {
      const propId = props[0].id;
      const rooms = await sql`SELECT id, room_number FROM rooms WHERE property_id = ${propId};`;
      const r102 = rooms.find(r => r.room_number.includes('102'))?.id || rooms[0]?.id;
      const r103 = rooms.find(r => r.room_number.includes('103'))?.id || rooms[1]?.id;
      const r104 = rooms.find(r => r.room_number.includes('104'))?.id || rooms[2]?.id;

      if (r102 && r103) {
        await sql`
          INSERT INTO maintenance_requests (property_id, room_id, issue_category, description, priority, status, estimated_cost, actual_cost, reported_at, completed_at)
          VALUES 
            (${propId}, ${r102}, 'plumbing', 'ទុយោទឹកធ្លាយក្រោមឡាបូ លិចទឹកលើឥដ្ឋ', 'high', 'completed', 15.00, 15.00, now() - INTERVAL '4 days', now() - INTERVAL '3 days'),
            (${propId}, ${r103}, 'electrical', 'អំពូលភ្លើងបន្ទប់ទឹកដាច់ ត្រូវការប្តូរអំពូល LED ថ្មី', 'medium', 'in_progress', 5.00, 0.00, now() - INTERVAL '1 day', NULL),
            (${propId}, ${r104}, 'ac', 'ម៉ាស៊ីនត្រជាក់មិនសូវត្រជាក់ ត្រូវការលាងសម្អាត និងបញ្ចូលហ្គាស', 'medium', 'pending', 25.00, 0.00, now() - INTERVAL '5 hours', NULL);
        `;
        console.log("✓ Seeded realistic initial maintenance requests");
      }
    }
  }

  console.log("🎉 Migration completed successfully!");
}

main().catch(err => {
  console.error("Migration error:", err);
  process.exit(1);
});
