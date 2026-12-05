"use client";

import { useEffect, useState } from "react";
import { useToast } from "./Toasts";

const NETWORKS = ["MTN", "Telecel", "AirtelTigo"] as const;
const CHIPS = [10, 20, 50, 100, 200, 500];

/**
 * Deposit — Royale Gold look: 16px card, big bold title, amount chips as
 * odds-style buttons, MoMo network pills, `.apx-field` number field,
 * fee + EXACT total shown before confirm, full-width primary pill.
 * Bottom sheet on phones (existing behaviour kept). While the live MoMo
 * gateway is off (demo cashier), confirm credits the cash wallet through
 * POST /api/wallet/deposit and says so plainly. When the owner sets a
 * fixed deposit amount, the modal locks to it.
 */
export default function DepositModal({ open, onClose, signedIn, onNeedAuth, onDeposited }: {
  open: boolean; onClose: () => void; signedIn: boolean; onNeedAuth: () => void; onDeposited?: () => void;
}) {
  const [amount, setAmount] = useState(50);
  const [custom, setCustom] = useState("");
  const [network, setNetwork] = useState<(typeof NETWORKS)[number]>("MTN");
  const [number, setNumber] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [fixed, setFixed] = useState<number | null>(null);
  const toast = useToast();

  useEffect(() => {
    if (!open) return;
    fetch("/api/games/config").then((r) => r.json()).then((d) => {
      const v = d?.fixedDepositAmount?.GHS;
      setFixed(typeof v === "number" ? v : null);
      if (typeof v === "number") { setAmount(v); setCustom(""); }
    }).catch(() => {});
  }, [open ]);

  if (!open) return null;
  const total = fixed ?? (custom ? Number(custom) || 0 : amount);

  async function confirm() {
    setNote(""); setBusy(true);
    try {
      const res = await fetch("/api/wallet/deposit", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount: total, method: network }),
      });
      const data = await res.json();
      if (!res.ok) { setNote(data.error ?? "Deposit failed. Try again."); return; }
      toast(`Deposited GH₵ ${total.toFixed(2)} via ${network}`, "win");
      /* Broadcast so every balance surface (header chip, wallet card,
       * account balances) refetches — the modal cannot reach their
       * state directly. Success only: the error paths above return
       * before this line. */
      window.dispatchEvent(new Event("monarchplay:deposited"));
      onDeposited?.();
      onClose();
    } catch {
      setNote("Could not reach the server. Try again.");
    } finally { setBusy(false); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Deposit" className="mp-modal-backdrop"
      style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(4,7,14,.72)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card apx-card mp-modal-card" style={{ width: "100%", maxWidth: 440, borderRadius: "16px 16px 0 0", padding: 22, maxHeight: "92dvh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800 }}>Deposit</h2>
          <button type="button" className="btn-ghost" style={{ minHeight: 44, minWidth: 44 }} onClick={onClose}>Close</button>
        </div>
        {!signedIn ? (
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <p style={{ margin: 0, color: "var(--text-2, var(--color-muted))" }}>Sign in to deposit with Mobile Money.</p>
            <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%" }} onClick={onNeedAuth}>Sign in</button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 16 }}>
            <div>
              <div className="micro-label" style={{ marginBottom: 8 }}>Amount (GH₵)</div>
              {fixed !== null ? (
                <p style={{ margin: 0, padding: "12px 14px", borderRadius: 12, background: "var(--bg-card-2, var(--color-steel-2))", border: "1px solid var(--border, var(--color-line-gold))", fontWeight: 800 }}>
                  Deposits are fixed at GH₵ {fixed.toFixed(2)} for now.
                </p>
              ) : (
                <>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
                    {CHIPS.map((c) => {
                      const active = !custom && amount === c;
                      return (
                        <button
                          key={c}
                          type="button"
                          className="apx-odds-btn"
                          onClick={() => { setAmount(c); setCustom(""); }}
                          aria-pressed={active}
                          style={{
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
                          <span style={{ fontSize: 10, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".06em", color: "var(--text-3, var(--color-muted-2))" }}>Deposit</span>
                          <span style={{ fontSize: 15, fontWeight: 800, color: "var(--amber, var(--gold, #F2C230))", fontVariantNumeric: "tabular-nums" }}>GH₵ {c}</span>
                        </button>
                      );
                    })}
                  </div>
                  <input className="field apx-field" style={{ marginTop: 8 }} inputMode="decimal" value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="Or type an amount" aria-label="Custom amount" />
                </>
              )}
            </div>
            <div>
              <div className="micro-label" style={{ marginBottom: 8 }}>Network</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
                {NETWORKS.map((n) => {
                  const active = network === n;
                  return (
                    <button
                      key={n}
                      type="button"
                      className="apx-pill"
                      onClick={() => setNetwork(n)}
                      aria-pressed={active}
                      style={{
                        minHeight: 44,
                        borderRadius: 999,
                        border: "1px solid var(--border, var(--color-line-gold))",
                        background: active ? "var(--accent, #F2C230)" : "transparent",
                        color: active ? "#231600" : "var(--text-2, var(--color-muted))",
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      {n}
                    </button>
                  );
                })}
              </div>
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">MoMo number</span>
              <input className="field apx-field" inputMode="tel" value={number} onChange={(e) => setNumber(e.target.value.replace(/[^0-9+]/g, ""))} placeholder="0XX XXX XXXX" aria-label="MoMo number" />
            </label>
            <div className="card-flat apx-card" style={{ padding: 12, display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-2, var(--color-muted))" }}>Deposit</span><span style={{ fontVariantNumeric: "tabular-nums" }}>GH₵ {total.toFixed(2)}</span></div>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--text-2, var(--color-muted))" }}>Fee</span><span style={{ fontVariantNumeric: "tabular-nums" }}>GH₵ 0.00</span></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, borderTop: "1px solid var(--border-soft, var(--color-line-soft))", paddingTop: 8, marginTop: 4 }}><span>Total charged</span><span style={{ color: "var(--gold-text, var(--gold-2, var(--color-gold-2)))", fontVariantNumeric: "tabular-nums" }}>GH₵ {total.toFixed(2)}</span></div>
            </div>
            {note && <p role="alert" style={{ margin: 0, fontSize: 13, color: "var(--lose, var(--color-lose))" }}>{note}</p>}
            <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%" }} disabled={busy || total <= 0 || !number} onClick={() => void confirm()}>
              {busy ? "Processing…" : `Confirm GH₵ ${total.toFixed(2)}`}
            </button>
            <p style={{ margin: 0, fontSize: 12, color: "var(--text-3, var(--color-muted-2))" }}>Demo cashier — credits your cash wallet now. When the live MoMo gateway is switched on, this becomes a real MoMo prompt.</p>
          </div>
        )}
      </div>
    </div>
  );
}
