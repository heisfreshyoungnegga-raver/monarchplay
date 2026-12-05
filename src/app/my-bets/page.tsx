"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSlip } from "@/components/BetSlip";
import {
  cashOutBet,
  fetchMyBets,
  loadBookingCode,
  type SportsBet,
} from "@/components/sports/api";

interface GameStat { game: string; played: number; wins: number; losses: number; streak: number; best: number }

type Tab = "all" | "open" | "won" | "lost";

/**
 * My Bets — bets and results. Two real sources, nothing invented:
 * sports bets from GET /api/sports/my-bets (with cash-out for open bets;
 * legs carry the live/final score + match status) and casino per-game
 * stats from GET /api/games/stats. Booking-code entry loads a shared
 * slip by code. Sign-in gate when logged out.
 */
export default function MyBetsPage() {
  const { loadSelections } = useSlip();
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [bets, setBets] = useState<SportsBet[]>([]);
  const [betsLoaded, setBetsLoaded] = useState(false);
  const [stats, setStats] = useState<GameStat[]>([]);
  const [tab, setTab] = useState<Tab>("all");
  const [code, setCode] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeNote, setCodeNote] = useState("");
  const [codeBet, setCodeBet] = useState<SportsBet | null>(null);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setSignedIn(!!d.user)).catch(() => setSignedIn(false));
    // Bets refetch every 30s (same pattern as /live) so live scores and
    // settled statuses land without a manual refresh.
    const loadBets = () =>
      fetchMyBets().then((b) => { setBets(b); setBetsLoaded(true); }).catch(() => setBetsLoaded(true));
    loadBets();
    const t = window.setInterval(loadBets, 30000);
    fetch("/api/games/stats").then((r) => (r.ok ? r.json() : null)).then((j) => {
      if (Array.isArray(j?.stats)) setStats(j.stats);
    }).catch(() => {});
    return () => window.clearInterval(t);
  }, []);

  const filtered = bets.filter((b) => {
    if (tab === "all") return true;
    if (tab === "open") return b.status === "open";
    if (tab === "won") return b.status === "won";
    return b.status === "lost";
  });
  const openCount = bets.filter((b) => b.status === "open").length;
  const wonCount = bets.filter((b) => b.status === "won").length;
  const lostCount = bets.filter((b) => b.status === "lost").length;
  const played = stats.reduce((a, s) => a + s.played, 0);
  const cWins = stats.reduce((a, s) => a + s.wins, 0);
  const cLosses = stats.reduce((a, s) => a + s.losses, 0);

  async function loadCode() {
    const c = code.trim();
    if (!c) return;
    setCodeBusy(true); setCodeNote(""); setCodeBet(null);
    const { bet, error } = await loadBookingCode(c);
    setCodeBusy(false);
    if (error || !bet) { setCodeNote(error ?? "No bet matches that code."); return; }
    setCodeBet(bet);
    setCodeNote(`Loaded ${bet.code ?? c} — ${bet.selections.length} selection${bet.selections.length === 1 ? "" : "s"}.`);
  }

  async function cashOut(id: string) {
    const ok = await cashOutBet(id);
    setMsg(ok ? "Cash-out requested." : "Cash-out failed. Try again.");
    if (ok) setBets((b) => b.map((x) => (x.id === id ? { ...x, status: "cashed-out" } : x)));
  }

  if (signedIn === false) {
    return (
      <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 5vw, 40px)", textTransform: "uppercase", margin: 0 }}>My Bets</h1>
        <p style={{ color: "var(--text-2)" }}>Sign in to see the bets placed with your wallet.</p>
        <Link href="/sports" className="btn-gold" style={{ textDecoration: "none" }}>Browse matches</Link>
      </main>
    );
  }

  return (
    <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 5vw, 40px)", textTransform: "uppercase", margin: 0, lineHeight: 1 }}>
          My <span style={{ color: "var(--color-gold)" }}>Bets</span>
        </h1>
        <span style={{ marginLeft: "auto", padding: "6px 12px", borderRadius: 999, background: "var(--accent-soft)", color: "var(--accent-text)", fontSize: 13, fontWeight: 800 }}>
          {openCount} open · {wonCount} won
        </span>
      </div>

      {/* Summary strip — real totals only */}
      <section className="card" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))", marginTop: 18 }}>
        {[
          { label: "Sports bets", value: String(bets.length) },
          { label: "Open", value: String(openCount) },
          { label: "Casino rounds", value: String(played) },
          { label: "Casino W–L", value: `${cWins}–${cLosses}` },
        ].map((c, i) => (
          <div key={c.label} style={{ padding: 14, borderLeft: i === 0 ? "none" : "1px solid var(--border-soft)", minWidth: 0 }}>
            <div className="micro-label">{c.label}</div>
            <strong style={{ fontSize: 20, fontVariantNumeric: "tabular-nums", display: "block", marginTop: 4 }}>{c.value}</strong>
          </div>
        ))}
      </section>

      {/* Booking code */}
      <section className="card" style={{ padding: 18, marginTop: 14 }} id="booking-code">
        <div className="micro-label" style={{ marginBottom: 8 }}>Booking code</div>
        <p style={{ margin: "0 0 12px", fontSize: 14, color: "var(--text-2)" }}>Load a bet someone shared with you — the slip opens with their selections.</p>
        <div style={{ display: "flex", gap: 8 }}>
          <input className="field" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="e.g. MP-4F8K2A" aria-label="Booking code" style={{ textTransform: "uppercase" }} />
          <button type="button" className="btn-gold" disabled={codeBusy || !code.trim()} onClick={() => void loadCode()}>{codeBusy ? "…" : "Load"}</button>
        </div>
        {codeNote && <p style={{ margin: "10px 0 0", fontSize: 13, color: codeBet ? "var(--color-win)" : "var(--color-lose)" }}>{codeNote}</p>}
        {codeBet && (
          <div style={{ marginTop: 12 }}>
            {codeBet.selections.map((s) => (
              <div key={s.matchId} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderTop: "1px solid var(--border-soft)", fontSize: 14 }}>
                <span>{s.home} vs {s.away} <span style={{ color: "var(--text-3)" }}>· {s.league}</span></span>
                <strong style={{ color: "var(--color-gold-2)", whiteSpace: "nowrap" }}>{s.pick} @ {s.odd.toFixed(2)}</strong>
              </div>
            ))}
            <button type="button" className="btn-gold" style={{ marginTop: 10 }} onClick={() => loadSelections(codeBet.selections)}>Add to my slip</button>
          </div>
        )}
      </section>

      {/* Sports bets */}
      <div className="apx-tabs" role="tablist" aria-label="Bet filter" style={{ display: "flex", gap: 4, marginTop: 24, borderBottom: "1px solid var(--border-soft)", overflowX: "auto" }}>
        {(["all", "open", "won", "lost"] as const).map((t) => {
          const active = tab === t;
          const count = t === "all" ? bets.length : t === "open" ? openCount : t === "won" ? wonCount : lostCount;
          return (
            <button key={t} type="button" role="tab" aria-selected={active} onClick={() => setTab(t)}
              style={{ flex: "none", minHeight: 44, padding: "10px 14px", border: 0, borderBottom: `2px solid ${active ? "var(--color-gold)" : "transparent"}`, background: "transparent", color: active ? "var(--color-gold-2)" : "var(--text-2)", font: "inherit", fontWeight: 800, fontSize: 14, cursor: "pointer" }}>
              {t === "all" ? "All" : t === "open" ? "Open" : t === "won" ? "Won" : "Lost"} ({count})
            </button>
          );
        })}
      </div>
      {msg && <p role="status" style={{ color: "var(--color-gold-2)", fontSize: 14, marginTop: 12 }}>{msg}</p>}

      {!betsLoaded ? (
        <p style={{ color: "var(--text-2)", marginTop: 16 }}>Loading your bets…</p>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ padding: 24, textAlign: "center", marginTop: 16 }}>
          <p style={{ margin: "0 0 6px", fontWeight: 800 }}>No bets here yet.</p>
          <p style={{ margin: "0 0 14px", color: "var(--text-2)", fontSize: 14 }}>
            {bets.length === 0 ? "You have not placed a sports bet yet. Pick an odd on any match to start." : "No bets match this filter."}
          </p>
          <Link href="/sports" className="btn-gold" style={{ textDecoration: "none" }}>Browse matches</Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
          {filtered.map((b) => (
            <article key={b.id} className="card" style={{ padding: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <strong>{b.type === "single" ? "Single" : b.type === "multiple" ? "Multiple" : "System"} · {b.code ?? b.id.slice(0, 8)}</strong>
                <span className={`mp-pill mp-pill-${b.status === "won" ? "win" : b.status === "lost" ? "lose" : b.status === "open" ? "gold" : "ice"}`}>{b.status}</span>
              </div>
              {b.selections.map((s) => (
                <div key={s.matchId} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderTop: "1px solid var(--border-soft)", fontSize: 14 }}>
                  <span>{s.home} vs {s.away} <span style={{ color: "var(--text-3)" }}>· {s.league}</span>
                    {s.scoreHome !== null && s.scoreHome !== undefined && s.scoreAway !== null && s.scoreAway !== undefined && (
                      <span style={{ color: "var(--color-gold-2)", fontWeight: 800 }}> · {s.scoreHome}–{s.scoreAway}</span>
                    )}
                    {s.matchStatus && (
                      <span style={{ color: "var(--text-3)" }}> · {s.matchStatus === "LIVE" ? "LIVE" : s.matchStatus === "COMPLETED" ? "FT" : s.matchStatus === "CANCELLED" ? "Cancelled" : "Upcoming"}</span>
                    )}
                  </span>
                  <strong style={{ color: "var(--color-gold-2)", whiteSpace: "nowrap" }}>{s.pick} @ {s.odd.toFixed(2)}</strong>
                </div>
              ))}
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap", marginTop: 10, fontSize: 14 }}>
                <span style={{ color: "var(--text-2)" }}>Stake GH₵ {b.stake.toFixed(2)} · Odds {b.totalOdds.toFixed(2)}</span>
                <strong style={{ color: "var(--color-gold-2)", fontVariantNumeric: "tabular-nums" }}>Potential win GH₵ {b.potentialWin.toFixed(2)}</strong>
              </div>
              {b.status === "open" && (
                <button type="button" className="btn-glass" style={{ marginTop: 12, minHeight: 44 }} onClick={() => void cashOut(b.id)}>Cash out</button>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Casino bets — per-game stats */}
      <section style={{ marginTop: 28 }}>
        <div className="sec-head">
          <span className="sec-tag">Casino</span>
          <h2 style={{ fontSize: "clamp(22px, 3.5vw, 30px)" }}>Casino <em>bets</em></h2>
        </div>
        {stats.length === 0 ? (
          <p style={{ color: "var(--text-2)", fontSize: 14 }}>No casino rounds yet. Play a game and your record shows here.</p>
        ) : (
          <div className="card" style={{ padding: 4 }}>
            <div className="mp-table-wrap">
              <table className="mp-table">
                <thead><tr><th>Game</th><th>Played</th><th>Wins</th><th>Losses</th><th>Streak</th><th>Best win</th></tr></thead>
                <tbody>
                  {stats.map((s) => (
                    <tr key={s.game}>
                      <td><strong>{s.game}</strong></td>
                      <td>{s.played}</td><td>{s.wins}</td><td>{s.losses}</td><td>{s.streak > 0 ? `${s.streak}W` : "—"}</td>
                      <td style={{ color: "var(--color-win)", fontWeight: 800 }}>GH₵ {s.best.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
