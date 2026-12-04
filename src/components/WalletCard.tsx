/** Cash wallet card — balance, currency, one-line status. Cash and coins
 * are separate cards and are never mixed. */
export default function WalletCard({ cash, currency }: { cash: number; currency: string }) {
  return (
    <section className="card" style={{ padding: 20 }}>
      <div className="micro-label">Cash balance</div>
      <div style={{ fontSize: 34, fontWeight: 800, color: "var(--color-gold)", fontVariantNumeric: "tabular-nums", marginTop: 4 }}>
        {currency === "NGN" ? "₦" : "GH₵"} {cash.toFixed(2)}
      </div>
      <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--color-muted)" }}>Real money. Deposit with Mobile Money, withdraw to MoMo.</p>
    </section>
  );
}
