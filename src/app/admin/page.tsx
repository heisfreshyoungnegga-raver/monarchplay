import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AdminClient from "./AdminClient";

/**
 * Admin — server-side role gate (portal separation, 2026-12-05).
 * Only admin and owner ever reach the staff shell: the gate runs on the
 * server before any staff markup, tab, or data fetch ships. Signed-out
 * visitors go to /admin/login (the dedicated staff login — the old
 * bounce to the homepage is why the portals read as "not opening at
 * all": the homepage offers no staff way in, and on phones the header
 * Login button is hidden); plain users go to their account. The
 * underlying /api/admin/* routes already 403 non-staff.
 */
export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/admin/login");
  if (user.role !== "admin" && user.role !== "owner") redirect("/account");
  // Role-branched (Prince order 2026-12-05): the owner keeps the full
  // staff portal; a plain admin sees only their own commission +
  // payout requests (AdminCommission). The gate above is unchanged.
  return <AdminClient role={user.role} />;
}
