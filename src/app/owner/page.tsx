import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import OwnerClient from "./OwnerClient";

/**
 * Owner — server-side role gate (portal separation, 2026-12-05).
 * Owner-only: admins do NOT pass (the admin portal is /admin). The gate
 * runs on the server before any staff markup, tab, or data fetch ships.
 * Signed-out visitors go home (login lives in the header modal); plain
 * users and admins go to their account. The underlying /api/owner/*
 * routes already 403 non-owners.
 */
export default async function OwnerPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role !== "owner") redirect("/account");
  return <OwnerClient />;
}
