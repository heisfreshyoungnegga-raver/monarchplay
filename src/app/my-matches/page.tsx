"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchMyBets, type SportsBet } from "@/components/sports/api";

/**
 * My Matches — the matches you have bet on, with the outcome of each
 * of your bets on them. Real data only, from GET /api/sports/bets.
 * Sign-in gate when logged out.
 */
export default function MyMatchesPage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [bets, setBets] = useState<SportsBet[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setSignedIn(!!d.user)).catch(() => setSignedIn(false));
    fetchMyBets().then((b) => { setBets(b); setLoaded(true); }).catch(() => setLoaded(true));
  }, []);

  // Distinct matches, newest bet first, with every bet on that match.
  const byMatch = new Map<string, { home: string; away: string; league: string; bets: SportsBet[] }>();
  for (const b of bets) {
    for (const s of b.selections) {
      const entry = byMatch.get(s.matchId) ?? { home: s.home, away: s.away, league: s.league, bets: [] };
      entry.bets.push(b);
      byMatch.set(s.matchId, entry);
    }
  }
  const rows = [...byMatch.values()];

  if (signedIn === false) {
    return (
      <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 5vw, 40px)", textTransform: "uppercase", margin: 0 }}>My Matches</h1>
        <p style={{ color: "var(--text-2)" }}>Sign in to see the bets placed with your wallet.</p>
        <Link href="/sports" className="btn-gold" style={{ textDecoration: "none" }}>Browse matches</Link>
      </main>
    );
  }

  return (
    <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 5vw, 40px)", textTransform: "uppercase", margin: 0, lineHeight: 1 }}>
        My <span style={{ color: "var(--color-gold)" }}>Matches</span>
      </h1>
      <p style={{ margin: "8px 0 18px", color: "var(--text-2)", fontSize: 14 }}>Every match you have bet on, and how each bet stands.</p>

      {!loaded ? (
        <p style={{ color: "var(--text-2)" }}>Loading your matches…</p>
      ) : rows.length === 0 ? (
        <div className="card" style={{ padding: 24, textAlign: "center" }}>
          <p style={{ margin: "0 0 6px", fontWeight: 800 }}>No matches yet.</p>
          <p style={{ margin: "0 0 14px", color: "var(--text-2)", fontSize: 14 }}>Place a bet on any match and it shows up here.</p>
          <Link href="/sports" className="btn-gold" style={{ textDecoration: "none" }}>Browse matches</Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {rows.map((r) => (
            <article key={r.home + r.away + r.league} className="card" style={{ padding: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <div>
                  <strong style={{ fontSize: 16 }}>{r.home} vs {r.away}</strong>
                  <p style={{ margin: "2px 0 0", fontSize: 13, color: "var(--text-3)" }}>{r.league}</p>
                </div>
                <span style={{ fontSize: 13, color: "var(--text-2)", fontWeight: 700 }}>{r.bets.length} bet{r.bets.length === 1 ? "" : "s"}</span>
              </div>
              {r.bets.map((b) => {
                const sel = b.selections.find((s) => s.home === r.home && s.away === r.away);
                return (
                  <div key={b.id} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0 0", marginTop: 8, borderTop: "1px solid var(--border-soft)", fontSize: 14 }}>
                    <span>{b.type} · pick <strong style={{ color: "var(--color-gold-2)" }}>{sel?.pick} @ {sel?.odd.toFixed(2)}</strong></span>
                    <span className={`mp-pill mp-pill-${b.status === "won" ? "win" : b.status === "lost" ? "lose" : b.status === "open" ? "gold" : "ice"}`}>{b.status}</span>
                  </div>
                );
              })}
            </article>
          ))}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 20 }}>
        <Link href="/my-bets" className="btn-gold" style={{ textDecoration: "none" }}>Open full bet history</Link>
        <Link href="/sports" className="btn-glass" style={{ textDecoration: "none" }}>Browse matches</Link>
      </div>
    </main>
  );
}
