import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import StaffLoginForm from "@/components/StaffLoginForm";

export const metadata = { title: "Admin Login — MonarchPlay" };

/**
 * /admin/login — dedicated staff login (2026-12-05). The portal links
 * used to bounce signed-out staff to the homepage, where the only
 * visible way in was a Join button that opens a create-account form —
 * and on phones the header Login button is hidden entirely. That is
 * why the portals read as "not opening at all". Staff now land here
 * instead: a dark standalone card (fixed overlay covers the player
 * header/dock/footer — no Shell or globals edits), no sign-up, no
 * forgot-password, no link back to the player site. Already signed
 * in staff go straight to their portal; players go to /account.
 */
export default async function AdminLoginPage() {
  const user = await getSessionUser();
  if (user) {
    if (user.role === "user") redirect("/account");
    redirect("/admin");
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
      <StaffLoginForm expectedRole="admin" portalHref="/admin" />
    </div>
  );
}
