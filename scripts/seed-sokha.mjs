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

async function seedSokha() {
  const sokhaPropId = "18acea2d-202a-4695-87f5-e4050ad6f18a";
  const r102 = "4f5a9335-2815-4a84-be70-4a372ab5eddf";
  const r103 = "d2257dc3-0c11-40da-88d5-6abaef9d07bc";
  const r104 = "c2b0cb61-4845-4de1-b4e6-df7400b42605";

  // Check existing expenses
  const existingExp = await sql`SELECT count(*) as count FROM expenses WHERE property_id = ${sokhaPropId};`;
  if (parseInt(existingExp[0].count, 10) === 0) {
    await sql`
      INSERT INTO expenses (property_id, room_id, category, description, amount_usd, amount_khr, expense_date, payment_method)
      VALUES 
        (${sokhaPropId}, NULL, 'edc_master', 'វិក្កយបត្រភ្លើងមេ EDC ប្រចាំខែ (អគារទាំងមូល)', 125.00, 512500, CURRENT_DATE - INTERVAL '10 days', 'aba'),
        (${sokhaPropId}, NULL, 'ppwsa_master', 'វិក្កយបត្រទឹកមេ PPWSA ប្រចាំខែ (រដ្ឋាករទឹក)', 35.00, 143500, CURRENT_DATE - INTERVAL '9 days', 'aba'),
        (${sokhaPropId}, NULL, 'waste_collection', 'សេវាប្រមូលសំរាមប្រចាំខែ (ក្រុមហ៊ុនសំរាម)', 12.20, 50000, CURRENT_DATE - INTERVAL '8 days', 'cash'),
        (${sokhaPropId}, ${r102}, 'maintenance', 'ជួសជុលទុយោទឹក និងប្តូរក្បាលរ៉ូប៊ីណេបន្ទប់ ១០២', 15.00, 61500, CURRENT_DATE - INTERVAL '3 days', 'cash'),
        (${sokhaPropId}, NULL, 'cleaning', 'ទិញសាប៊ូជូតឥដ្ឋ និងសម្ភារៈសម្អាតច្រកដើរ', 8.50, 34850, CURRENT_DATE - INTERVAL '1 day', 'cash');
    `;
    console.log("✓ Seeded 5 expenses for Sokha's property");
  }

  // Check existing maintenance
  const existingMaint = await sql`SELECT count(*) as count FROM maintenance_requests WHERE property_id = ${sokhaPropId};`;
  if (parseInt(existingMaint[0].count, 10) === 0) {
    await sql`
      INSERT INTO maintenance_requests (property_id, room_id, issue_category, description, priority, status, estimated_cost, actual_cost, reported_at, completed_at)
      VALUES 
        (${sokhaPropId}, ${r102}, 'plumbing', 'ទុយោទឹកធ្លាយក្រោមឡាបូ លិចទឹកលើឥដ្ឋ', 'high', 'completed', 15.00, 15.00, now() - INTERVAL '4 days', now() - INTERVAL '3 days'),
        (${sokhaPropId}, ${r103}, 'electrical', 'អំពូលភ្លើងបន្ទប់ទឹកដាច់ ត្រូវការប្តូរអំពូល LED ថ្មី', 'medium', 'in_progress', 5.00, 0.00, now() - INTERVAL '1 day', NULL),
        (${sokhaPropId}, ${r104}, 'ac', 'ម៉ាស៊ីនត្រជាក់មិនសូវត្រជាក់ ត្រូវការលាងសម្អាត និងបញ្ចូលហ្គាស', 'medium', 'pending', 25.00, 0.00, now() - INTERVAL '5 hours', NULL);
    `;
    console.log("✓ Seeded 3 maintenance tickets for Sokha's property");
  }

  console.log("Done seeding Sokha's property!");
}

seedSokha().catch(console.error);
