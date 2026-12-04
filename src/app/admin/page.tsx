export const dynamic = "force-dynamic";

const SECTIONS = ["Players", "Money — deposits", "Money — withdrawals", "Ledger", "Commission", "Fraud", "KYC", "Referrals", "Reports", "Tickets", "Tournaments", "Live feed", "Campaigns", "Promo codes"];

/** Admin shell — same design system, restyled in place. No logic or
 * permission change. Data tables land in the full rebuild. */
export default function AdminPage() {
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 20px 0" }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(30px, 5vw, 44px)", textTransform: "uppercase", margin: "0 0 4px" }}>Admin</h1>
      <p style={{ margin: "0 0 18px", color: "var(--color-muted)" }}>Run the casino. Staff-only — players never see this.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 12 }}>
        {SECTIONS.map((s) => (
          <div key={s} className="card" style={{ padding: 16 }}>
            <div style={{ fontWeight: 800 }}>{s}</div>
            <div style={{ fontSize: 13, color: "var(--color-muted)", marginTop: 4 }}>Data table lands in the full rebuild.</div>
          </div>
        ))}
      </div>
    </div>
  );
}
