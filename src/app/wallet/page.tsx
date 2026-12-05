"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import WalletCard from "@/components/WalletCard";
import CoinCard from "@/components/CoinCard";

interface WalletState { cash: number; coins: number; sim: number; stake: number; winnings: number; currency: string }
interface LedgerRow { id: string; type: string; detail: string; amount: number; currency: string; createdAt: string }

const MOMO = ["MTN", "Telecel", "AirtelTigo"] as const;
const AMOUNTS = [10, 20, 50, 100];

/**
 * Wallet — Royale Gold look: section cards. Cash card (big gold balance,
 * tabular-nums, Stake/Winnings split bar), Coins card, one cashier card
 * with segmented Deposit/Withdraw tabs (MoMo network pills, amount chips
 * as four equal odds-style buttons, exact total before confirm), and the
 * ledger as hairline list rows. Cash and coins never mix. Demo cashier
 * behaviour is unchanged.
 */
export default function WalletPage() {
  const [wallet, setWallet] = useState<WalletState | null>(null);
  const [rows, setRows] = useState<LedgerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<"deposit" | "withdraw">("deposit");
  const [method, setMethod] = useState<(typeof MOMO)[number]>("MTN");
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [signedIn, setSignedIn] = useState(true);

  // Fetch only — no setState in here, so the mount effect may call it
  // and the submit handler may await it. State is set in the callers'
  // promise callbacks (allowed) or event handlers, never synchronously
  // inside an effect.
  const fetchWalletData = useCallback(async () => {
    const [w, h] = await Promise.all([fetch("/api/wallet"), fetch("/api/wallet/history")]);
    if (w.status === 401) return { signedOut: true } as const;
    const wd = await w.json();
    if (!w.ok) throw new Error(wd.error ?? "Could not load wallet");
    const hd = await h.json();
    return { signedOut: false, wallet: wd as WalletState, rows: (h.ok ? (hd.rows ?? []) : []) as LedgerRow[] } as const;
  }, []);

  useEffect(() => {
    let cancelled = false;
    fetchWalletData()
      .then((d) => {
        if (cancelled) return;
        if (d.signedOut) { setSignedIn(false); return; }
        setWallet(d.wallet);
        setRows(d.rows);
        setError("");
      })
      .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load wallet"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [fetchWalletData]);

  /* A deposit made through the header modal credits server-side but
   * this page never refetches — listen for its broadcast and reload
   * the wallet + ledger the same way the mount effect does. */
  useEffect(() => {
    let cancelled = false;
    const onDeposited = () => {
      fetchWalletData()
        .then((d) => {
          if (cancelled) return;
          if (d.signedOut) { setSignedIn(false); return; }
          setWallet(d.wallet);
          setRows(d.rows);
          setError("");
        })
        .catch((e) => { if (!cancelled) setError(e instanceof Error ? e.message : "Could not load wallet"); });
    };
    window.addEventListener("monarchplay:deposited", onDeposited);
    return () => { cancelled = true; window.removeEventListener("monarchplay:deposited", onDeposited); };
  }, [fetchWalletData]);

  async function submit() {
    setMsg(""); setBusy(true);
    try {
      const amt = Number(amount);
      if (!Number.isFinite(amt) || amt <= 0) { setMsg("Enter an amount greater than 0."); return; }
      const url = tab === "deposit" ? "/api/wallet/deposit" : "/api/wallet/withdraw";
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ amount: amt, method }) });
      const data = await res.json();
      if (!res.ok) { setMsg(data.error ?? "Something went wrong"); return; }
      setMsg(tab === "deposit" ? `Deposit of GH₵ ${amt.toFixed(2)} credited.` : "Withdrawal requested — an admin will review it.");
      setAmount("");
      setLoading(true);
      const d = await fetchWalletData();
      if (d.signedOut) setSignedIn(false);
      else { setWallet(d.wallet); setRows(d.rows); setError(""); }
      setLoading(false);
    } catch { setMsg("Could not reach the server. Try again."); } finally { setBusy(false); }
  }

  if (!signedIn) {
    return (
      <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 20px 96px" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(30px, 5vw, 44px)", fontWeight: 800, textTransform: "uppercase", margin: 0 }}>Wallet</h1>
        <p style={{ color: "var(--text-2, var(--color-muted))" }}>Sign in to see your wallet.</p>
      </div>
    );
  }

  const amt = Number(amount);
  const total = Number.isFinite(amt) && amt > 0 ? amt : 0;

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: "24px 20px 96px", display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <span
          aria-hidden="true"
          style={{ flex: "none", width: 40, height: 40, borderRadius: 8, background: "var(--accent-soft, rgba(242,194,48,.14))", color: "var(--accent-text, var(--accent, #F2C230))", display: "grid", placeItems: "center" }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M21 7H3a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h18a1 1 0 0 0 1-1V8a1 1 0 0 0-1-1zm-4 7H7v-2h10v2z" />
          </svg>
        </span>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(24px, 5vw, 32px)", fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em", margin: 0 }}>
          Wallet
        </h1>
      </div>
      {loading && (
        <div aria-hidden="true">
          <div className="mp-skeleton" style={{ height: 120, marginBottom: 12 }} />
          <div className="mp-skeleton" style={{ height: 84 }} />
        </div>
      )}
      {error && <p className="field-error">{error}</p>}

      {/* Cash + coins */}
      <WalletCard cash={wallet?.cash ?? 0} currency={wallet?.currency ?? "GHS"} stake={wallet?.stake ?? 0} winnings={wallet?.winnings ?? 0} />
      <CoinCard coins={wallet?.coins ?? 0} />

      {/* Cashier — segmented tabs */}
      <section className="card apx-card" style={{ padding: 20 }}>
        <div className="mp-tabs" role="tablist" aria-label="Cashier">
          {(["deposit", "withdraw"] as const).map((t) => (
            <button key={t} type="button" role="tab" aria-selected={tab === t} className="mp-tab" style={{ minHeight: 44 }} onClick={() => { setTab(t); setMsg(""); }}>
              {t === "deposit" ? "Deposit" : "Withdraw"}
            </button>
          ))}
        </div>

        {tab === "deposit" ? (
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 14 }}>
            <div>
              <div className="micro-label" style={{ marginBottom: 8 }}>Mobile Money network</div>
              <div style={{ display: "flex", gap: 8 }}>
                {MOMO.map((m) => {
                  const active = method === m;
                  return (
                    <button
                      key={m}
                      type="button"
                      className="apx-pill"
                      onClick={() => setMethod(m)}
                      aria-pressed={active}
                      style={{
                        flex: 1,
                        minHeight: 44,
                        borderRadius: 999,
                        border: "1px solid var(--border, var(--color-line-gold))",
                        background: active ? "var(--accent, #F2C230)" : "transparent",
                        color: active ? "#231600" : "var(--text-2, var(--color-muted))",
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      {m}
                    </button>
                  );
                })}
              </div>
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Amount (GH₵)</span>
              <input className="field apx-field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" aria-label="Deposit amount" />
            </label>
            <div style={{ display: "flex", gap: 8 }}>
              {AMOUNTS.map((a) => {
                const active = Number(amount) === a;
                return (
                  <button
                    key={a}
                    type="button"
                    className="apx-odds-btn"
                    onClick={() => setAmount(String(a))}
                    aria-pressed={active}
                    style={{
                      flex: 1,
                      minHeight: 48,
                      borderRadius: 8,
                      background: "var(--bg-odds, var(--color-steel-2))",
                      border: `1px solid ${active ? "var(--accent, #F2C230)" : "var(--border-soft, var(--color-line-soft))"}`,
                      cursor: "pointer",
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 1,
                      padding: "6px 4px",
                    }}
                  >
                    <span style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".06em", color: "var(--text-3, var(--color-muted-2))" }}>
                      Deposit
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 800, color: "var(--amber, var(--gold, #F2C230))", fontVariantNumeric: "tabular-nums" }}>
                      GH₵ {a}
                    </span>
                  </button>
                );
              })}
            </div>
            <div style={{ borderTop: "1px solid var(--border-soft, var(--color-line-soft))", paddingTop: 12, display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-2, var(--color-muted))" }}>Deposit</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>GH₵ {total.toFixed(2)}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "var(--text-2, var(--color-muted))" }}>Fee</span>
                <span style={{ fontVariantNumeric: "tabular-nums" }}>GH₵ 0.00</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, borderTop: "1px solid var(--border-soft, var(--color-line-soft))", paddingTop: 8, marginTop: 4 }}>
                <span>Total charged</span>
                <span style={{ color: "var(--gold-text, var(--gold-2, var(--color-gold-2)))", fontVariantNumeric: "tabular-nums" }}>GH₵ {total.toFixed(2)}</span>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: 13, color: "var(--text-3, var(--color-muted-2))" }}>No fee. The exact total is always shown before you confirm.</p>
            {msg && <p style={{ margin: 0, fontSize: 14, color: msg.startsWith("Deposit") ? "var(--win, var(--color-win))" : "var(--lose, var(--color-lose))" }}>{msg}</p>}
            <button type="button" className="btn-gold apx-btn-primary" disabled={busy || total <= 0} onClick={() => void submit()}>
              {busy ? "Processing…" : `Deposit GH₵ ${total.toFixed(2)} via ${method}`}
            </button>
          </div>
        ) : (
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 14 }}>
            <p style={{ margin: 0, fontSize: 14, color: "var(--text-2, var(--color-muted))" }}>
              Withdrawals are requested here and reviewed by an admin. The money moves only on approval — never at request time.
            </p>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Amount (GH₵)</span>
              <input className="field apx-field" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" aria-label="Withdrawal amount" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Payout method</span>
              <select className="field apx-field" value={method} onChange={(e) => setMethod(e.target.value as (typeof MOMO)[number])}>
                {MOMO.map((m) => <option key={m} value={m}>{m} Mobile Money</option>)}
              </select>
            </label>
            <div style={{ borderTop: "1px solid var(--border-soft, var(--color-line-soft))", paddingTop: 12, display: "flex", justifyContent: "space-between", fontWeight: 800, fontSize: 14 }}>
              <span>Total requested</span>
              <span style={{ color: "var(--gold-text, var(--gold-2, var(--color-gold-2)))", fontVariantNumeric: "tabular-nums" }}>GH₵ {total.toFixed(2)}</span>
            </div>
            {msg && <p style={{ margin: 0, fontSize: 14, color: msg.startsWith("Withdrawal requested") ? "var(--win, var(--color-win))" : "var(--lose, var(--color-lose))" }}>{msg}</p>}
            <button type="button" className="btn-gold apx-btn-primary" disabled={busy || total <= 0} onClick={() => void submit()}>
              {busy ? "Requesting…" : `Request GH₵ ${total.toFixed(2)} withdrawal`}
            </button>
          </div>
        )}
      </section>

      {/* Ledger — hairline list rows */}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <Link href="/my-bets" className="btn-glass" style={{ textDecoration: "none" }}>My Bets →</Link>
        <Link href="/my-matches" className="btn-glass" style={{ textDecoration: "none" }}>My Matches →</Link>
      </div>
      <section className="card apx-card" style={{ padding: 20 }} id="history">
        <div className="apx-section-head" style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
          <span
            aria-hidden="true"
            style={{ flex: "none", width: 32, height: 32, borderRadius: 8, background: "var(--accent-soft, rgba(242,194,48,.14))", color: "var(--accent-text, var(--accent, #F2C230))", display: "grid", placeItems: "center" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M4 6h16v2H4V6zm0 5h16v2H4v-2zm0 5h10v2H4v-2z" />
            </svg>
          </span>
          <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em" }}>History</h2>
        </div>
        {rows.length === 0 ? (
          <p style={{ margin: "8px 0 0", fontSize: 14, color: "var(--text-2, var(--color-muted))" }}>No transactions yet.</p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {rows.map((r) => (
              <li
                key={r.id}
                className="apx-list-row"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                  padding: "12px 0",
                  borderBottom: "1px solid var(--border-soft, var(--color-line-soft))",
                  fontSize: 14,
                }}
              >
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontWeight: 700 }}>{r.detail}</span>
                  <span style={{ display: "block", fontSize: 12, color: "var(--text-3, var(--color-muted-2))" }}>{new Date(r.createdAt).toLocaleDateString()}</span>
                </span>
                <span style={{ flex: "none", color: r.amount >= 0 ? "var(--win, var(--color-win))" : "var(--lose, var(--color-lose))", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                  {r.amount >= 0 ? "+" : ""}{r.amount.toFixed(2)} {r.currency}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
