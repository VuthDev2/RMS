import { NextResponse } from "next/server";
import { sql } from "@/lib/neon/db";
import { getCurrentLandlord } from "@/lib/auth/landlord";
import { recentBillingMonths } from "@/lib/billing";

const MONTH_NAMES: Record<string, { kh: string; en: string }> = {
  "01": { kh: "មករា", en: "January" },
  "02": { kh: "កុម្ភៈ", en: "February" },
  "03": { kh: "មីនា", en: "March" },
  "04": { kh: "មេសា", en: "April" },
  "05": { kh: "ឧសភា", en: "May" },
  "06": { kh: "មិថុនា", en: "June" },
  "07": { kh: "កក្កដា", en: "July" },
  "08": { kh: "សីហា", en: "August" },
  "09": { kh: "កញ្ញា", en: "September" },
  "10": { kh: "តុលា", en: "October" },
  "11": { kh: "វិច្ឆិកា", en: "November" },
  "12": { kh: "ធ្នូ", en: "December" },
};

function formatKhmerDigits(num: number | string): string {
  const khmerDigits = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];
  return String(num).replace(/\d/g, (d) => khmerDigits[parseInt(d, 10)]);
}

export async function GET() {
  try {
    const landlord = await getCurrentLandlord("reports");
    if (!landlord) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const { property, landlordId } = landlord;
    const exRate = property.exchange_rate || 4100;

    // Rooms: total plus how many are actually occupied right now (used for the
    // current month; older months fall back to the rooms that were billed).
    const roomRows = await sql`
      SELECT
        count(*) as count,
        count(*) FILTER (WHERE act.tenant_id IS NOT NULL) as occupied
      FROM rooms r
      LEFT JOIN LATERAL (
        SELECT t.id AS tenant_id
        FROM tenants t
        WHERE t.room_id = r.id AND LOWER(t.status) = 'active'
        LIMIT 1
      ) act ON TRUE
      WHERE r.property_id = ${property.id}
        OR (${landlord.modules === null} AND r.landlord_id = ${landlordId});
    `;
    const totalRooms = parseInt(roomRows[0]?.count || 0, 10) || 0;
    const currentlyOccupiedRooms = parseInt(roomRows[0]?.occupied || 0, 10) || 0;

    // Fetch all invoices grouped by month_year
    const invoiceRows = await sql`
      SELECT 
        inv.month_year,
        count(inv.id) as invoice_count,
        count(DISTINCT inv.room_id) as billed_rooms,
        SUM(COALESCE(inv.paid_amount_usd, 0)) as collected_usd,
        SUM(COALESCE(inv.paid_amount_khr, 0)) as collected_khr,
        -- Each component's collected share: payments are not tagged by component,
        -- so an invoice's money is split in the same proportion as its charges.
        -- Partial payments are therefore included, and the four parts add up to
        -- the collected total instead of only counting fully-paid invoices.
        SUM(CASE WHEN inv.total_usd > 0
          THEN inv.room_rent_usd * COALESCE(inv.paid_amount_usd, 0) / inv.total_usd
          ELSE 0 END) as rent_usd,
        SUM(CASE WHEN inv.total_khr > 0
          THEN inv.electric_cost_khr * COALESCE(inv.paid_amount_usd, 0) / inv.total_khr
          ELSE 0 END) as electric_usd,
        SUM(CASE WHEN inv.total_khr > 0
          THEN inv.water_cost_khr * COALESCE(inv.paid_amount_usd, 0) / inv.total_khr
          ELSE 0 END) as water_usd,
        SUM(CASE WHEN inv.total_khr > 0
          THEN inv.garbage_cost_khr * COALESCE(inv.paid_amount_usd, 0) / inv.total_khr
          ELSE 0 END) as garbage_usd
      FROM invoices inv
      WHERE inv.property_id = ${property.id}
        OR (${landlord.modules === null} AND inv.landlord_id = ${landlordId})
      GROUP BY inv.month_year
      ORDER BY inv.month_year DESC;
    `;

    // Fetch all meter readings grouped by month_year
    const meterRows = await sql`
      SELECT 
        m.month_year,
        SUM(GREATEST(0, m.electric_new - m.electric_old)) as total_electric_kwh,
        SUM(GREATEST(0, m.water_new - m.water_old)) as total_water_m3
      FROM meter_readings m
      JOIN rooms r ON r.id = m.room_id
      WHERE r.property_id = ${property.id}
        OR (${landlord.modules === null} AND r.landlord_id = ${landlordId})
      GROUP BY m.month_year;
    `;

    const meterMap = new Map();
    for (const m of meterRows) {
      meterMap.set(m.month_year, {
        kwh: parseFloat(m.total_electric_kwh || 0),
        m3: parseFloat(m.total_water_m3 || 0),
      });
    }

    // Statements for the current month and the three before it.
    const defaultMonths = recentBillingMonths(4);
    const statements = [];

    let totalAllTimeUsd = 0;
    let totalAllTimeKhr = 0;
    let totalAllTimeKwh = 0;
    let totalAllTimeM3 = 0;
    let currentMonthUsd = 0;
    let currentMonthKhr = 0;

    for (let i = 0; i < defaultMonths.length; i++) {
      const my = defaultMonths[i];
      const [year, monthNum] = my.split('-');
      const monthMeta = MONTH_NAMES[monthNum] || { kh: `ខែ ${monthNum}`, en: `Month ${monthNum}` };
      const isCurrent = i === 0;

      const invData = invoiceRows.find((r) => r.month_year === my);
      const meterData = meterMap.get(my) || { kwh: 0, m3: 0 };

      // Real numbers only: a month without invoices or readings reports zeros.
      const collectedUsd = invData ? parseFloat(invData.collected_usd || 0) : 0;
      const collectedKhr = invData ? parseFloat(invData.collected_khr || 0) : 0;
      const kwh = meterData.kwh;
      const m3 = meterData.m3;
      // Current month: real room occupancy. Past months: rooms that were billed.
      const occupiedCount = isCurrent
        ? currentlyOccupiedRooms
        : invData
          ? parseInt(invData.billed_rooms, 10) || 0
          : 0;
      const rentCollectedUsd = invData ? parseFloat(invData.rent_usd || 0) : 0;
      const electricCollectedUsd = invData ? parseFloat(invData.electric_usd || 0) : 0;
      const waterCollectedUsd = invData ? parseFloat(invData.water_usd || 0) : 0;

      if (isCurrent) {
        currentMonthUsd = collectedUsd;
        currentMonthKhr = collectedKhr;
      }

      totalAllTimeUsd += collectedUsd;
      totalAllTimeKhr += collectedKhr;
      totalAllTimeKwh += kwh;
      totalAllTimeM3 += m3;

      const occupancyRate = `${totalRooms > 0 ? Math.min(100, Math.round((occupiedCount / totalRooms) * 100)) : 0}%`;

      statements.push({
        monthKey: my,
        monthKh: `${monthMeta.kh} ${formatKhmerDigits(year)}`,
        monthEn: `${monthMeta.en} ${year}`,
        totalRooms,
        occupiedRooms: occupiedCount,
        occupancyRate,
        rentCollected: Math.round(rentCollectedUsd),
        electricityKwh: Math.round(kwh),
        // Collected money per utility, not usage valued at today's tariff, so the
        // breakdown always reconciles to totalCollectedUsd.
        electricityCollected: Math.round(electricCollectedUsd * 100) / 100,
        waterM3: Math.round(m3),
        waterCollected: Math.round(waterCollectedUsd * 100) / 100,
        totalCollectedUsd: Math.round(collectedUsd * 100) / 100,
        totalCollectedKhr: Math.round(collectedKhr),
        status: isCurrent ? ("Current" as const) : ("Closed" as const),
      });
    }

    return NextResponse.json({
      success: true,
      statements,
      summary: {
        totalRevenueCollectedUsd: Math.round(totalAllTimeUsd * 100) / 100,
        totalRevenueCollectedKhr: Math.round(totalAllTimeKhr),
        currentMonthRevenueUsd: Math.round(currentMonthUsd * 100) / 100,
        currentMonthRevenueKhr: Math.round(currentMonthKhr),
        totalElectricityKwh: Math.round(totalAllTimeKwh),
        totalWaterM3: Math.round(totalAllTimeM3),
        averageOccupancyRate: statements.length > 0
          ? `${Math.round(
              statements.reduce((sum, s) => sum + (parseInt(s.occupancyRate, 10) || 0), 0) /
                statements.length
            )}%`
          : "0%",
      },
      property: {
        id: property.id,
        name: property.name,
        exchangeRate: exRate,
        electricRateKhr: property.electric_rate_khr || 1000,
        waterRateKhr: property.water_rate_khr || 2000,
      },
    });
  } catch (error: any) {
    console.error("Error in reports summary API:", error);
    return NextResponse.json({ success: false, error: "Internal server error" }, { status: 500 });
  }
}
