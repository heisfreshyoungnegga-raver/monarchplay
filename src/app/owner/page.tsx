export const dynamic = "force-dynamic";

const SECTIONS = [
  ["Dashboard", "Business at a glance."],
  ["Finance — P&L", "Revenue, commission, payouts."],
  ["Finance — cashier", "Gateway, deposits, withdrawals."],
  ["Finance — ledger", "Every money movement."],
  ["Games — RTP", "Per-game return, live."],
  ["Games — replays", "Round-by-round review."],
  ["People — players", "Search, limits, notes."],
  ["People — admins", "Agents, hierarchy, commission."],
  ["Reports — BI", "Analytics and exports."],
  ["Reports — risk", "Anomalies, blocks, rules."],
  ["Settings — brands", "Site name, support contact."],
  ["Settings — platform", "Kill switch, maintenance."],
];

/** Owner shell — same design system, restyled in place. Every section
 * present; data lands in the full rebuild. */
export default function OwnerPage() {
  return (
    <div style={{ maxWidth: 1100, margin: "0 auto", padding: "24px 20px 0" }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(30px, 5vw, 44px)", textTransform: "uppercase", margin: "0 0 4px" }}>Owner</h1>
      <p style={{ margin: "0 0 18px", color: "var(--color-muted)" }}>See the whole business. Owner-only.</p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2,1fr)", gap: 12 }}>
        {SECTIONS.map(([t, d]) => (
          <div key={t} className="card" style={{ padding: 16 }}>
            <div style={{ fontWeight: 800 }}>{t}</div>
            <div style={{ fontSize: 13, color: "var(--color-muted)", marginTop: 4 }}>{d}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
