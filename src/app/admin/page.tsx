import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import AdminClient from "./AdminClient";

/**
 * Admin — server-side role gate (portal separation, 2026-12-05).
 * Only admin and owner ever reach the staff shell: the gate runs on the
 * server before any staff markup, tab, or data fetch ships. Signed-out
 * visitors go home (login lives in the header modal); plain users go to
 * their account. The underlying /api/admin/* routes already 403 non-staff.
 */
export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role !== "admin" && user.role !== "owner") redirect("/account");
  return <AdminClient />;
}
