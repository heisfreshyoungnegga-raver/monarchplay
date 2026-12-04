/** Cash wallet card — balance, currency, one-line status. Cash and coins
 * are separate cards and are never mixed. Optional stake/winnings split
 * bar (wallet page) — the split is cash-only, never coins. */
export default function WalletCard({
  cash,
  currency,
  stake,
  winnings,
}: {
  cash: number;
  currency: string;
  stake?: number;
  winnings?: number;
}) {
  return (
    <section className="card apx-card" style={{ padding: 20 }}>
      <div className="micro-label">Cash balance</div>
      <div
        style={{
          fontSize: 34,
          fontWeight: 800,
          color: "var(--gold-text, var(--gold-2, var(--color-gold-2)))",
          fontVariantNumeric: "tabular-nums",
          marginTop: 4,
          lineHeight: 1.1,
        }}
      >
        {currency === "NGN" ? "₦" : "GH₵"} {cash.toFixed(2)}
      </div>
      <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--text-2, var(--color-muted))" }}>
        Real money. Deposit with Mobile Money, withdraw to MoMo.
      </p>
      {stake !== undefined && winnings !== undefined && (
        <div style={{ marginTop: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, color: "var(--text-2, var(--color-muted))" }}>
            <span>Stake: GH₵ {stake.toFixed(2)}</span>
            <span>Winnings: GH₵ {winnings.toFixed(2)}</span>
          </div>
          <div className="mp-progress" style={{ marginTop: 6 }}>
            <span style={{ width: `${cash > 0 ? Math.min(100, (stake / cash) * 100) : 0}%` }} />
          </div>
        </div>
      )}
    </section>
  );
}
