import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import OwnerClient from "./OwnerClient";

/**
 * Owner — server-side role gate (portal separation, 2026-12-05).
 * Owner-only: admins do NOT pass (the admin portal is /admin). The gate
 * runs on the server before any staff markup, tab, or data fetch ships.
 * Signed-out visitors go to /owner/login (dedicated staff login);
 * admins go to their own portal (/admin), never home silently; plain
 * users go to their account. The underlying /api/owner/* routes
 * already 403 non-owners.
 */
export default async function OwnerPage() {
  const user = await getSessionUser();
  if (!user) redirect("/owner/login");
  if (user.role === "admin") redirect("/admin");
  if (user.role !== "owner") redirect("/account");
  return <OwnerClient />;
}
