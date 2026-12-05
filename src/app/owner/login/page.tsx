import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import StaffLoginForm from "@/components/StaffLoginForm";

export const metadata = { title: "Owner Login — MonarchPlay" };

/**
 * /owner/login — dedicated staff login (2026-12-05). Same story as
 * /admin/login: signed-out staff used to bounce to the homepage with
 * no way into the owner portal, and on phones the Login button is
 * hidden. Owner-only card (fixed overlay covers the player
 * header/dock/footer — no Shell or globals edits). An admin opening
 * this page goes to their own portal (/admin); a player goes to
 * /account; an owner goes straight to /owner.
 */
export default async function OwnerLoginPage() {
  const user = await getSessionUser();
  if (user) {
    if (user.role === "user") redirect("/account");
    if (user.role === "admin") redirect("/admin");
    redirect("/owner");
  }
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 300,
        overflowY: "auto",
        display: "flex",
        padding: 16,
        background:
          "radial-gradient(640px 320px at 50% -80px, rgba(242,194,48,.16), transparent 70%), #070812",
      }}
    >
      <StaffLoginForm expectedRole="owner" portalHref="/owner" />
    </div>
  );
}
