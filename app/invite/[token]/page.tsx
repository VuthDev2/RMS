import Link from "next/link";
import { sql } from "@/lib/neon/db";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function InviteInvalid() {
  return (
    <main className="min-h-svh flex items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-2xs space-y-4">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Dormify</p>
        <h1 className="text-xl font-bold text-foreground">This invitation is not active</h1>
        <p className="text-xs text-muted-foreground">
          The link may have been removed or the team member deactivated. Ask the property owner for a
          new invitation.
        </p>
        <Link href="/login" className="inline-block text-xs font-medium text-primary">
          Back to sign in
        </Link>
      </div>
    </main>
  );
}

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;

  if (!UUID.test(token)) return <InviteInvalid />;

  const rows = await sql`
    SELECT m.full_name, m.email, m.is_active, p.name AS property_name,
           COALESCE(r.name, 'No role yet') AS role_name
    FROM staff_members m
    JOIN properties p ON p.id = m.property_id
    LEFT JOIN staff_roles r ON r.id = m.role_id
    WHERE m.invite_token = ${token}
    LIMIT 1;
  `;

  const invite = rows[0];
  if (!invite || invite.is_active === false) return <InviteInvalid />;

  return (
    <main className="min-h-svh flex items-center justify-center bg-background px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-border bg-card p-8 shadow-2xs space-y-5">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">Dormify</p>
          <h1 className="text-xl font-bold text-foreground">You have been invited</h1>
        </div>

        <div className="rounded-xl border border-border bg-muted/20 px-4 py-3 space-y-1 text-xs">
          <p className="text-foreground">
            <span className="text-muted-foreground">Property:</span> {invite.property_name}
          </p>
          <p className="text-foreground">
            <span className="text-muted-foreground">Role:</span> {invite.role_name}
          </p>
          <p className="text-foreground">
            <span className="text-muted-foreground">Email:</span> {invite.email}
          </p>
        </div>

        <p className="text-xs text-muted-foreground">
          Create your account with this email address. You will then see only the modules your role
          allows.
        </p>

        <Link
          href={`/signup?email=${encodeURIComponent(invite.email)}`}
          className="flex items-center justify-center h-10 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-colors"
        >
          Create your account
        </Link>

        <p className="text-[11px] text-muted-foreground text-center">
          Already have an account?{" "}
          <Link href="/login" className="text-primary font-medium">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
