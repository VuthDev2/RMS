import { auth } from "@/lib/auth/server";
import { sql } from "@/lib/neon/db";

export interface LandlordProperty {
  id: string;
  landlord_id: string;
  name: string;
  property_type: string;
  address: string | null;
  province: string | null;
  khan: string | null;
  sangkat: string | null;
  phone: string | null;
  aba_account_name: string;
  aba_account_number: string;
  electric_rate_khr: number;
  water_rate_khr: number;
  electric_tariff_mode?: string | null;
  water_tariff_mode?: string | null;
  garbage_fee_khr: number;
  exchange_rate: number;
  default_rent_usd?: number | null;
  billing_day?: number | null;
  fixed_fees?: Array<{ label: string; amountUsd: number }> | null;
  first_bill_include_utilities?: boolean | null;
  telegram_chat_id?: string | null;
  grace_days?: number | null;
  late_fee_type?: "none" | "flat" | "percent" | null;
  late_fee_value?: number | null;
  late_fee_cap_usd?: number | null;
}

/** Modules a staff member may not open unless their role grants them. */
export type StaffModule =
  | "rooms"
  | "residents"
  | "meters"
  | "maintenance"
  | "payments"
  | "expenses"
  | "reports"
  | "settings";

/**
 * Resolves the signed-in user from the Neon Auth session.
 * Returns null when there is no valid session.
 */
export async function getSessionUser(): Promise<{
  id: string;
  name: string;
  email: string;
} | null> {
  try {
    const session = await auth.getSession();
    const user = session?.data?.user;
    if (!user?.id) return null;
    return {
      id: user.id,
      name: user.name || "Landlord",
      email: user.email || "",
    };
  } catch {
    // No cookie or unparseable session — treat as signed out.
    return null;
  }
}

/**
 * Resolves the signed-in landlord and their property.
 * Returns null when there is no valid session — callers must respond 401.
 */
export async function getCurrentLandlord(module?: StaffModule): Promise<{
  landlordId: string;
  user: { id: string; name: string; email: string };
  property: LandlordProperty;
  /** null for the owner (full access), otherwise the assigned role's modules. */
  modules: string[] | null;
  staffMemberId: string | null;
} | null> {
  try {
    const user = await getSessionUser();
    if (!user) {
      return null;
    }

    const landlordId = user.id;
    const userName = user.name;
    const userEmail = user.email;

    // Fetch or auto-provision property for this landlord
    let properties = await sql`SELECT * FROM properties WHERE landlord_id = ${landlordId} ORDER BY created_at ASC LIMIT 1;`;

    // Not an owner: the email may belong to a staff member invited to a property.
    if (properties.length === 0 && userEmail) {
      const staff = await sql`
        SELECT m.id AS member_id, m.landlord_id AS owner_id, m.is_active, p.*, COALESCE(r.modules, '[]'::jsonb) AS role_modules
        FROM staff_members m
        JOIN properties p ON p.id = m.property_id
        LEFT JOIN staff_roles r ON r.id = m.role_id
        WHERE lower(m.email) = lower(${userEmail})
        ORDER BY m.is_active DESC, m.created_at ASC
        LIMIT 1;
      `;
      if (staff.length > 0 && !staff[0].is_active) {
        // A deactivated staff account must not fall through to auto-provisioning
        // a brand new property for them.
        return null;
      }

      if (staff.length > 0) {
        const row = staff[0];
        const { member_id, owner_id, role_modules, ...property } = row;
        const modules = Array.isArray(role_modules) ? (role_modules as string[]) : [];
        // Default-deny: callers must name the module they serve, otherwise a
        // staff account would reach every endpoint through the owner's data.
        if (!module || !modules.includes(module)) {
          return null;
        }
        return {
          landlordId: owner_id as string,
          user: { id: user.id, name: userName, email: userEmail },
          property: property as LandlordProperty,
          modules,
          staffMemberId: member_id as string,
        };
      }
    }

    if (properties.length === 0) {
      const propName = `${userName}'s Rental Property (បន្ទប់ជួល ${userName})`;
      properties = await sql`
        INSERT INTO properties (
          landlord_id,
          name,
          aba_account_name,
          phone
        )
        VALUES (
          ${landlordId},
          ${propName},
          ${userName},
          NULL
        )
        RETURNING *;
      `;
    }

    return {
      landlordId,
      user: { id: landlordId, name: userName, email: userEmail },
      property: properties[0] as LandlordProperty,
      modules: null,
      staffMemberId: null,
    };
  } catch (err) {
    console.error("Error retrieving current landlord:", err);
    return null;
  }
}
