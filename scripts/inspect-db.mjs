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

async function inspect() {
  const users = await sql`SELECT id, name, email FROM neon_auth.user;`;
  console.log("Users:", users);

  const props = await sql`SELECT id, landlord_id, name FROM properties;`;
  console.log("Properties:", props);

  const expenses = await sql`SELECT id, property_id, category, amount_usd, expense_date FROM expenses;`;
  console.log("Expenses:", expenses);

  const maint = await sql`SELECT id, property_id, room_id, issue_category, priority, status FROM maintenance_requests;`;
  console.log("Maintenance:", maint);
}

inspect().catch(console.error);
