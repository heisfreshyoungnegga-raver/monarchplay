"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useToast } from "./Toasts";
import {
  placeBet,
  loadBookingCode,
  type BetSelection,
  type BetType,
  type Pick,
  type SportsBet,
  type SportsMatch,
} from "./sports/api";

/** Bet slip state — shared by every match row/card on the site.
 * Selections live only in memory; placing a bet POSTs to the real
 * /api/sports/bets endpoint. Nothing here invents odds or fixtures. */

interface SlipCtx {
  selections: BetSelection[];
  toggle: (m: SportsMatch, pick: Pick) => void;
  loadSelections: (sels: BetSelection[]) => void;
  remove: (matchId: string) => void;
  clear: () => void;
  isPicked: (matchId: string, pick: Pick) => boolean;
  openSlip: () => void;
  sheetOpen: boolean;
}

const Ctx = createContext<SlipCtx | null>(null);
export const useSlip = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useSlip must be used inside <SlipProvider>");
  return c;
};

function pickLabel(p: Pick): string {
  return p === "1" ? "Home" : p === "X" ? "Draw" : "Away";
}

/** All index combinations of size k from n items (system bets). */
function combinations(n: number, k: number): number[][] {
  const out: number[][] = [];
  const walk = (start: number, cur: number[]) => {
    if (cur.length === k) { out.push([...cur]); return; }
    for (let i = start; i < n; i++) { cur.push(i); walk(i + 1, cur); cur.pop(); }
  };
  walk(0, []);
  return out;
}

export function SlipProvider({ children }: { children: ReactNode }) {
  const [selections, setSelections] = useState<BetSelection[]>([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [slipType, setSlipType] = useState<BetType>("single");
  const [stake, setStake] = useState("10");
  const [systemSize, setSystemSize] = useState(2);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [placed, setPlaced] = useState<SportsBet | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const toast = useToast();

  const toggle = useCallback((m: SportsMatch, pick: Pick) => {
    setPlaced(null);
    setSelections((prev) => {
      const existing = prev.find((s) => s.matchId === m.id);
      if (existing?.pick === pick) return prev.filter((s) => s.matchId !== m.id);
      const sel: BetSelection = {
        matchId: m.id, league: m.league, home: m.home, away: m.away,
        kickoff: m.kickoff, pick, odd: pick === "1" ? m.odds.home : pick === "X" ? m.odds.draw : m.odds.away,
      };
      return existing ? prev.map((s) => (s.matchId === m.id ? sel : s)) : [...prev, sel];
    });
  }, []);
  const remove = useCallback((matchId: string) => setSelections((p) => p.filter((s) => s.matchId !== matchId)), []);
  const loadSelections = useCallback((sels: BetSelection[]) => { setPlaced(null); setSelections(sels); setSheetOpen(true); }, []);
  const clear = useCallback(() => { setSelections([]); setPlaced(null); setNote(""); }, []);
  const isPicked = useCallback(
    (matchId: string, pick: Pick) => selections.some((s) => s.matchId === matchId && s.pick === pick),
    [selections],
  );
  const openSlip = useCallback(() => setSheetOpen(true), []);

  const ctx = useMemo<SlipCtx>(
    () => ({ selections, toggle, loadSelections, remove, clear, isPicked, openSlip, sheetOpen }),
    [selections, toggle, loadSelections, remove, clear, isPicked, openSlip, sheetOpen],
  );

  /* Mobile slip bar lives in the fixed bottom dock (see Dock.tsx):
   * while it is shown the page needs clearance for the whole chrome
   * stack (dock ~58px + bar 52px + safe-area) or the last content
   * would sit under it at the end of the page. Toggle a body class
   * so the CSS can raise .mp-main's bottom padding only while the
   * bar exists — no-selection pages keep their 100px exactly. */
  useEffect(() => {
    const on = selections.length > 0 && !sheetOpen;
    document.body.classList.toggle("mp-has-slip", on);
    return () => { document.body.classList.remove("mp-has-slip"); };
  }, [selections.length, sheetOpen]);

  const n = selections.length;
  const stakeNum = Number(stake) || 0;
  const totalOdds = slipType === "multiple" || slipType === "system"
    ? selections.reduce((a, s) => a * s.odd, 1)
    : 0;
  const combos = slipType === "system" && n >= 2 ? combinations(n, Math.min(systemSize, n)) : [];
  const systemWin =
    slipType === "system"
      ? combos.reduce((sum, c) => sum + c.reduce((a, i) => a * selections[i].odd, 1) * stakeNum, 0)
      : 0;
  const totalStake = slipType === "single" ? stakeNum * n : slipType === "system" ? stakeNum * combos.length : stakeNum;
  const potentialWin =
    slipType === "single"
      ? selections.reduce((a, s) => a + s.odd * stakeNum, 0)
      : slipType === "system"
        ? systemWin
        : totalOdds * stakeNum;

  async function confirm() {
    if (n === 0 || stakeNum <= 0) return;
    setNote(""); setBusy(true);
    const { bet, error } = await placeBet({
      type: slipType,
      selections,
      stake: slipType === "single" ? stakeNum : totalStake,
      systemSize: slipType === "system" ? systemSize : undefined,
    });
    setBusy(false);
    if (error || !bet) { setNote(error ?? "Bet could not be placed."); return; }
    setPlaced(bet);
    setSelections([]);
    toast(`Bet placed — code ${bet.code ?? bet.id}`, "win");
  }

  async function loadCode() {
    const code = codeInput.trim();
    if (!code) return;
    setCodeBusy(true); setNote("");
    const { bet, error } = await loadBookingCode(code);
    setCodeBusy(false);
    if (error || !bet) { setNote(error ?? "No bet matches that code."); return; }
    setSelections(bet.selections);
    setSlipType(bet.type);
    setStake(String(bet.stake));
    setPlaced(null);
    setNote(`Loaded booking code ${bet.code ?? code} — ${bet.selections.length} selection${bet.selections.length === 1 ? "" : "s"}.`);
  }

  return (
    <Ctx.Provider value={ctx}>
      {children}
      {/* Bet-slip button — DESKTOP ONLY (floating pill, bottom 24px).
          On mobile the button lives in the fixed bottom dock as a
          full-width bar (Dock.tsx), not floating over the content.
          WHY (390px re-check, 2026-12-05): the mobile pill floated
          84px up, right where match rows enter the viewport while
          scrolling, so the last rows' X and 2 buttons sat under it.
          The earlier 72px end-of-page spacer could not fix that: it
          renders AFTER the ~700px footer, so it only cleared the
          document end — the only clearance directly below the last
          row was the sports page's own 96px padding, less than the
          pill band's 136px top edge. A fixed pill over a scrolling
          list will always cover rows at some scroll position; the
          only robust place for it on a phone is the reserved bottom
          chrome band, which content already slides under (the dock)
          and which the page bottom padding already clears at the
          end of the page. The pill stays for desktop (dock hidden). */}
      {selections.length > 0 && !sheetOpen && (
        <button type="button" className="rg-slip-fab" onClick={() => setSheetOpen(true)} aria-label={`Open bet slip, ${selections.length} selections`}>
          Bet slip <span className="rg-slip-count">{selections.length}</span>
        </button>
      )}
      {sheetOpen && (
        <div role="dialog" aria-modal="true" aria-label="Bet slip" className="rg-slip-sheet">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <h2 style={{ margin: 0, fontFamily: "var(--font-display)", fontSize: 22, textTransform: "uppercase" }}>Bet slip</h2>
            <button type="button" className="btn-ghost" style={{ minHeight: 44, minWidth: 44 }} onClick={() => setSheetOpen(false)} aria-label="Close bet slip">Close</button>
          </div>

          {placed ? (
            <div style={{ marginTop: 14 }}>
              <p style={{ margin: "0 0 6px", fontWeight: 800, color: "var(--color-win)" }}>Bet placed.</p>
              <p style={{ margin: "0 0 4px", fontSize: 14, color: "var(--text-2)" }}>
                Booking code: <strong style={{ color: "var(--color-gold-2)", fontSize: 18, letterSpacing: "0.04em" }}>{placed.code ?? placed.id}</strong>
              </p>
              <p style={{ margin: "0 0 14px", fontSize: 14, color: "var(--text-2)" }}>
                Stake GH₵ {placed.stake.toFixed(2)} · Potential win GH₵ {placed.potentialWin.toFixed(2)}
              </p>
              <div style={{ display: "flex", gap: 8 }}>
                <Link href="/my-bets" className="btn-gold" style={{ textDecoration: "none", flex: 1 }} onClick={() => setSheetOpen(false)}>View My Bets</Link>
                <button type="button" className="btn-glass" onClick={() => { setPlaced(null); setSheetOpen(false); }}>Done</button>
              </div>
            </div>
          ) : selections.length === 0 ? (
            <div style={{ marginTop: 14 }}>
              <p style={{ margin: "0 0 14px", color: "var(--text-2)", fontSize: 14 }}>No selections yet. Tap an odd on any match to add it.</p>
              <div style={{ borderTop: "1px solid var(--border-soft)", paddingTop: 14 }}>
                <div className="micro-label" style={{ marginBottom: 8 }}>Load a booking code</div>
                <div style={{ display: "flex", gap: 8 }}>
                  <input className="field" value={codeInput} onChange={(e) => setCodeInput(e.target.value.toUpperCase())} placeholder="e.g. MP-4F8K2A" aria-label="Booking code" style={{ textTransform: "uppercase" }} />
                  <button type="button" className="btn-gold" disabled={codeBusy || !codeInput.trim()} onClick={() => void loadCode()}>{codeBusy ? "…" : "Load"}</button>
                </div>
                {note && <p style={{ margin: "10px 0 0", fontSize: 13, color: "var(--color-lose)" }}>{note}</p>}
              </div>
              <Link href="/sports" className="btn-gold" style={{ textDecoration: "none", width: "100%", marginTop: 16 }} onClick={() => setSheetOpen(false)}>Browse matches</Link>
            </div>
          ) : (
            <div style={{ marginTop: 8 }}>
              <div className="mp-tabs" role="tablist" aria-label="Bet type" style={{ marginTop: 8 }}>
                {(["single", "multiple", "system"] as const).map((t) => (
                  <button key={t} type="button" role="tab" aria-selected={slipType === t} className="mp-tab"
                    disabled={t !== "single" && n < 2} onClick={() => setSlipType(t)}>
                    {t === "single" ? "Single" : t === "multiple" ? "Multiple" : "System"}
                  </button>
                ))}
              </div>

              <div style={{ marginTop: 8 }}>
                {selections.map((s) => (
                  <div key={s.matchId} className="rg-slip-sel">
                    <span className="rg-slip-pick">{s.pick} · {s.odd.toFixed(2)}</span>
                    <span style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>{s.home} vs {s.away}</span>
                      <span style={{ display: "block", fontSize: 12, color: "var(--text-3)" }}>{s.league} · {pickLabel(s.pick)}</span>
                    </span>
                    <button type="button" className="btn-ghost" aria-label={`Remove ${s.home} vs ${s.away}`} onClick={() => remove(s.matchId)} style={{ minHeight: 44, minWidth: 44 }}>×</button>
                  </div>
                ))}
              </div>

              {slipType === "system" && (
                <label style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 12 }}>
                  <span className="micro-label">System size — correct picks needed</span>
                  <select className="field" value={systemSize} onChange={(e) => setSystemSize(Number(e.target.value))} aria-label="System size">
                    {Array.from({ length: n - 1 }, (_, i) => i + 2).map((k) => (
                      <option key={k} value={k}>System {k}/{n} — {combinations(n, k).length} combinations</option>
                    ))}
                  </select>
                </label>
              )}

              <label style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: 12 }}>
                <span className="micro-label">{slipType === "single" ? "Stake per selection (GH₵)" : slipType === "system" ? "Stake per combination (GH₵)" : "Stake (GH₵)"}</span>
                <input className="field" inputMode="decimal" value={stake} onChange={(e) => setStake(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="0.00" aria-label="Stake" />
              </label>

              <div style={{ borderTop: "1px solid var(--border-soft)", marginTop: 14, paddingTop: 10 }}>
                {(slipType === "multiple" || slipType === "system") && (
                  <div className="rg-slip-total"><span>Total odds</span><strong>{totalOdds.toFixed(2)}</strong></div>
                )}
                {slipType === "system" && (
                  <div className="rg-slip-total"><span>Combinations</span><strong>{combos.length} × GH₵ {stakeNum.toFixed(2)}</strong></div>
                )}
                <div className="rg-slip-total"><span>Total stake</span><strong>GH₵ {totalStake.toFixed(2)}</strong></div>
                <div className="rg-slip-total"><span>Potential win</span><strong className="rg-win">GH₵ {potentialWin.toFixed(2)}</strong></div>
              </div>

              {note && <p role="alert" style={{ margin: "10px 0 0", fontSize: 13, color: "var(--color-lose)" }}>{note}</p>}
              <button type="button" className="btn-gold" style={{ width: "100%", marginTop: 12 }} disabled={busy || totalStake <= 0} onClick={() => void confirm()}>
                {busy ? "Placing…" : `Place bet — GH₵ ${totalStake.toFixed(2)}`}
              </button>
              <button type="button" className="btn-ghost" style={{ minHeight: 44, marginTop: 4 }} onClick={clear}>Clear slip</button>
            </div>
          )}
        </div>
      )}
    </Ctx.Provider>
  );
}
