"use client";

import { useState } from "react";
import { useToast } from "./Toasts";

const NETWORKS = ["MTN", "Telecel", "AirtelTigo"] as const;
const CHIPS = [10, 20, 50, 100, 200, 500];

/**
 * Deposit shell — amount chips, MoMo network picker, number field,
 * fee + EXACT total shown before confirm. The live MoMo gateway is not
 * wired in the scaffold phase, so confirm honestly says so instead of
 * pretending a prompt was sent.
 */
export default function DepositModal({ open, onClose, signedIn, onNeedAuth }: {
  open: boolean; onClose: () => void; signedIn: boolean; onNeedAuth: () => void;
}) {
  const [amount, setAmount] = useState(50);
  const [custom, setCustom] = useState("");
  const [network, setNetwork] = useState<(typeof NETWORKS)[number]>("MTN");
  const [number, setNumber] = useState("");
  const [note, setNote] = useState("");
  const toast = useToast();
  if (!open) return null;
  const total = custom ? Number(custom) || 0 : amount;

  return (
    <div role="dialog" aria-modal="true" aria-label="Deposit"
      style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(4,7,14,.72)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card" style={{ width: "100%", maxWidth: 440, borderRadius: "18px 18px 0 0", padding: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 22 }}>Deposit</h2>
          <button type="button" className="btn-ghost" onClick={onClose}>Close</button>
        </div>
        {!signedIn ? (
          <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
            <p style={{ margin: 0, color: "var(--color-muted)" }}>Sign in to deposit with Mobile Money.</p>
            <button type="button" className="btn-gold" onClick={onNeedAuth}>Sign in</button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 14, marginTop: 16 }}>
            <div>
              <div className="micro-label" style={{ marginBottom: 8 }}>Amount (GH₵)</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
                {CHIPS.map((c) => (
                  <button key={c} type="button" onClick={() => { setAmount(c); setCustom(""); }}
                    style={{ minHeight: 44, borderRadius: 12, border: "1px solid var(--color-line-gold)", background: !custom && amount === c ? "linear-gradient(180deg,#FFD964,#D9A41C)" : "transparent", color: !custom && amount === c ? "#231600" : "var(--color-ice)", fontWeight: 800, cursor: "pointer" }}>
                    {c}
                  </button>
                ))}
              </div>
              <input className="field" style={{ marginTop: 8 }} inputMode="decimal" value={custom} onChange={(e) => setCustom(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="Or type an amount" aria-label="Custom amount" />
            </div>
            <div>
              <div className="micro-label" style={{ marginBottom: 8 }}>Network</div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 8 }}>
                {NETWORKS.map((n) => (
                  <button key={n} type="button" onClick={() => setNetwork(n)}
                    style={{ minHeight: 44, borderRadius: 12, border: "1px solid var(--color-line-gold)", background: network === n ? "rgba(59,130,246,.18)" : "transparent", color: network === n ? "var(--color-ice)" : "var(--color-muted)", fontWeight: 700, cursor: "pointer" }}>
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">MoMo number</span>
              <input className="field" inputMode="tel" value={number} onChange={(e) => setNumber(e.target.value.replace(/[^0-9+]/g, ""))} placeholder="0XX XXX XXXX" />
            </label>
            <div className="card-flat" style={{ padding: 12, display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--color-muted)" }}>Deposit</span><span>GH₵ {total.toFixed(2)}</span></div>
              <div style={{ display: "flex", justifyContent: "space-between" }}><span style={{ color: "var(--color-muted)" }}>Fee</span><span>GH₵ 0.00</span></div>
              <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800 }}><span>Total charged</span><span style={{ color: "var(--color-gold)" }}>GH₵ {total.toFixed(2)}</span></div>
            </div>
            {note && <p style={{ margin: 0, fontSize: 13, color: "var(--color-muted)" }}>{note}</p>}
            <button type="button" className="btn-gold" disabled={total <= 0 || !number}
              onClick={() => { setNote("Gateway not connected yet — the live MoMo prompt will be wired when the gateway is configured. Your deposit was not charged."); toast("Deposit wiring in progress", "info"); }}>
              Confirm GH₵ {total.toFixed(2)}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
