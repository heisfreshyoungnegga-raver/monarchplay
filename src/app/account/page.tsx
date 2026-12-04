export const dynamic = "force-dynamic";

/** Account shell — profile, numbers-first stats, transactions, settings.
 * No paragraphs; real data lands with the auth + wallet wiring. */
export default function AccountPage() {
  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 20px 0", display: "flex", flexDirection: "column", gap: 14 }}>
      <div className="card" style={{ padding: 20, display: "flex", gap: 16, alignItems: "center" }}>
        <div style={{ width: 56, height: 56, borderRadius: 999, background: "linear-gradient(180deg,#FFD964,#D9A41C)", display: "grid", placeItems: "center", fontWeight: 800, color: "#231600", fontSize: 22 }}>M</div>
        <div>
          <h1 style={{ margin: 0, fontSize: 22 }}>Your account</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--color-muted)" }}>Sign in to see your profile, balances and history.</p>
        </div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
        {[["Cash", "GH₵ 0.00"], ["Coins", "0"], ["Level", "1"]].map(([label, value]) => (
          <div key={label} className="card-flat" style={{ padding: 14 }}>
            <div className="micro-label">{label}</div>
            <div style={{ fontSize: 19, fontWeight: 800, marginTop: 4 }}>{value}</div>
          </div>
        ))}
      </div>
      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Transactions</h2>
        <p style={{ margin: 0, fontSize: 14, color: "var(--color-muted)" }}>No transactions yet.</p>
      </section>
      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Settings</h2>
        <p style={{ margin: "0 0 14px", fontSize: 14, color: "var(--color-muted)" }}>Password, 2FA and limits live here in the full rebuild.</p>
        <a href="/settings" style={{ color: "var(--color-gold)", fontWeight: 700, textDecoration: "none" }}>Open settings →</a>
      </section>
    </div>
  );
}
