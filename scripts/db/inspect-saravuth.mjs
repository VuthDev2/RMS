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

async function inspectRoomsAndInvoices() {
  const propId = '8440c4ea-a147-46cf-852c-a871141466e6';
  const rooms = await sql`SELECT id, room_number, floor, price_usd, status FROM rooms WHERE property_id = ${propId} ORDER BY room_number;`;
  console.log("Rooms:", rooms);

  const tenants = await sql`SELECT id, room_id, full_name, phone, start_date, deposit_usd FROM tenants WHERE property_id = ${propId};`;
  console.log("Tenants:", tenants);

  const invoices = await sql`SELECT id, room_id, invoice_number, month_year, total_usd, total_khr, status, payment_method, paid_at FROM invoices WHERE property_id = ${propId};`;
  console.log("Invoices:", invoices);

  const meters = await sql`SELECT id, room_id, month_year, electric_old, electric_new, water_old, water_new FROM meter_readings WHERE month_year = '2026-11';`;
  console.log("Meters count:", meters.length);
}

inspectRoomsAndInvoices().catch(console.error);
