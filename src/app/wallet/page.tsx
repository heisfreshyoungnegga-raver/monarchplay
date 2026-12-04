import WalletCard from "@/components/WalletCard";
import CoinCard from "@/components/CoinCard";

/** One cashier — cash vs coins in separate cards, never mixed.
 * Deposit/withdraw forms are shells in the scaffold phase; the live
 * MoMo gateway is wired in the full rebuild. */
export const dynamic = "force-dynamic";

export default function WalletPage() {
  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 20px 0", display: "flex", flexDirection: "column", gap: 14 }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(30px, 5vw, 44px)", textTransform: "uppercase", margin: 0 }}>Wallet</h1>
      <WalletCard cash={0} currency="GHS" />
      <CoinCard coins={0} />
      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Deposit</h2>
        <p style={{ margin: "0 0 14px", fontSize: 14, color: "var(--color-muted)" }}>Mobile Money — MTN, Telecel, AirtelTigo. The exact total is always shown before you confirm.</p>
        <p style={{ margin: 0, fontSize: 14, color: "var(--color-muted)" }}>Use the gold Deposit button to open the cashier. The live MoMo gateway is wired in the full rebuild — nothing is charged from this shell.</p>
      </section>
      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>Withdraw</h2>
        <p style={{ margin: "0 0 14px", fontSize: 14, color: "var(--color-muted)" }}>Withdrawals are requested here and reviewed by an admin. The money moves only on approval — never at request time.</p>
        <button type="button" className="btn-glass" disabled style={{ opacity: 0.5 }}>Request withdrawal — coming in the full rebuild</button>
      </section>
      <section className="card" style={{ padding: 20 }}>
        <h2 style={{ margin: "0 0 6px", fontSize: 18 }}>History</h2>
        <p style={{ margin: 0, fontSize: 14, color: "var(--color-muted)" }}>No transactions yet.</p>
      </section>
    </div>
  );
}
