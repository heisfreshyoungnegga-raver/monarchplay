"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchMyMatches, type MyMatch } from "@/components/sports/api";

/**
 * My Matches — the matches you have bet on, with the outcome of each
 * of your bets on them. Real data only, from GET /api/sports/my-matches
 * (one row per distinct match, with live/final score + match status).
 * Refetches every 30 seconds so live scores and statuses stay fresh.
 * Sign-in gate when logged out.
 */
export default function MyMatchesPage() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [matches, setMatches] = useState<MyMatch[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setSignedIn(!!d.user)).catch(() => setSignedIn(false));
    const load = () =>
      fetchMyMatches().then((m) => { setMatches(m); setLoaded(true); }).catch(() => setLoaded(true));
    load();
    const t = window.setInterval(load, 30000);
    return () => window.clearInterval(t);
  }, []);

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
      <p style={{ margin: "8px 0 18px", color: "var(--text-2)", fontSize: 14 }}>Every match you have bet on, and how each bet stands. Scores refresh every 30 seconds.</p>

      {!loaded ? (
        <p style={{ color: "var(--text-2)" }}>Loading your matches…</p>
      ) : matches.length === 0 ? (
        <div className="card" style={{ padding: 24, textAlign: "center" }}>
          <p style={{ margin: "0 0 6px", fontWeight: 800 }}>No matches yet.</p>
          <p style={{ margin: "0 0 14px", color: "var(--text-2)", fontSize: 14 }}>Place a bet on any match and it shows up here.</p>
          <Link href="/sports" className="btn-gold" style={{ textDecoration: "none" }}>Browse matches</Link>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {matches.map((r) => {
            const hasScore = r.scoreHome !== null && r.scoreAway !== null;
            const live = r.matchStatus === "LIVE";
            const finished = r.matchStatus === "COMPLETED";
            return (
              <article key={r.matchId} className="card" style={{ padding: 16 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                  <div>
                    <strong style={{ fontSize: 16 }}>{r.home} vs {r.away}</strong>
                    <p style={{ margin: "2px 0 0", fontSize: 13, color: "var(--text-3)" }}>{r.league}</p>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    {hasScore && (
                      <strong style={{ fontSize: 16, color: "var(--color-gold-2)", fontVariantNumeric: "tabular-nums" }}>
                        {r.scoreHome} – {r.scoreAway}
                      </strong>
                    )}
                    <p style={{ margin: "2px 0 0", fontSize: 13, color: live ? "var(--color-gold-2)" : "var(--text-2)", fontWeight: 700 }}>
                      {live ? "LIVE" : finished ? "Full time" : r.matchStatus === "CANCELLED" ? "Cancelled" : "Upcoming"}
                      {` · ${r.legs.length} bet${r.legs.length === 1 ? "" : "s"}`}
                    </p>
                  </div>
                </div>
                {r.legs.map((leg) => {
                  const pick = leg.selection === "home" ? "1" : leg.selection === "draw" ? "X" : leg.selection === "away" ? "2" : leg.selection;
                  return (
                    <div key={leg.betId + leg.selection} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0 0", marginTop: 8, borderTop: "1px solid var(--border-soft)", fontSize: 14 }}>
                      <span>{leg.betType} · pick <strong style={{ color: "var(--color-gold-2)" }}>{pick} @ {leg.odd.toFixed(2)}</strong></span>
                      <span className={`mp-pill mp-pill-${leg.betStatus === "won" ? "win" : leg.betStatus === "lost" ? "lose" : leg.betStatus === "open" ? "gold" : "ice"}`}>{leg.betStatus}</span>
                    </div>
                  );
                })}
              </article>
            );
          })}
        </div>
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 20 }}>
        <Link href="/my-bets" className="btn-gold" style={{ textDecoration: "none" }}>Open full bet history</Link>
        <Link href="/sports" className="btn-glass" style={{ textDecoration: "none" }}>Browse matches</Link>
      </div>
    </main>
  );
}
