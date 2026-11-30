import { neon } from "@neondatabase/serverless";
import fs from "fs";
import path from "path";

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

async function migrateInvoices() {
  console.log("Adding financial columns to invoices table...");
  await sql`
    ALTER TABLE invoices
    ADD COLUMN IF NOT EXISTS paid_amount_usd NUMERIC(10, 2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS paid_amount_khr NUMERIC(12, 2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS balance_usd NUMERIC(10, 2),
    ADD COLUMN IF NOT EXISTS balance_khr NUMERIC(12, 2),
    ADD COLUMN IF NOT EXISTS previous_balance_usd NUMERIC(10, 2) DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS notes TEXT;
  `;

  // Backfill existing invoices: if status is 'paid', paid_amount = total, balance = 0
  await sql`
    UPDATE invoices
    SET 
      paid_amount_usd = CASE WHEN status = 'paid' THEN total_usd ELSE 0.00 END,
      paid_amount_khr = CASE WHEN status = 'paid' THEN total_khr ELSE 0.00 END,
      balance_usd = CASE WHEN status = 'paid' THEN 0.00 ELSE total_usd END,
      balance_khr = CASE WHEN status = 'paid' THEN 0.00 ELSE total_khr END
    WHERE balance_usd IS NULL;
  `;

  console.log("✓ Invoices table updated and backfilled successfully!");
}

migrateInvoices().catch(console.error);
