/** Coins card — separate from cash, never convertible. */
export default function CoinCard({ coins }: { coins: number }) {
  return (
    <section className="card apx-card" style={{ padding: 20 }}>
      <div className="micro-label">Coins</div>
      <div
        style={{
          fontSize: 34,
          fontWeight: 800,
          color: "var(--accent-text, var(--accent, #2563EB))",
          fontVariantNumeric: "tabular-nums",
          marginTop: 4,
          lineHeight: 1.1,
        }}
      >
        {coins.toLocaleString()}
      </div>
      <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--text-2, var(--color-muted))" }}>
        Play currency for coin games. Coins are never converted to cash.
      </p>
    </section>
  );
}
