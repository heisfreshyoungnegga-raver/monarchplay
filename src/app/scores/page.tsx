"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyMatches } from "@/components/sports/MatchBits";
import { fetchMatches, groupByLeague, kickoffTime, type SportsMatch } from "@/components/sports/api";

/**
 * Scores — finished matches with final scores, grouped by league.
 * Real feed only; auto-refreshes every 60 seconds.
 */
export default function ScoresPage() {
  const [matches, setMatches] = useState<SportsMatch[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetchMatches("results").then((m) => { if (!cancelled) { setMatches(m); setLoaded(true); } }).catch(() => { if (!cancelled) setLoaded(true); });
    load();
    const t = window.setInterval(load, 60000);
    return () => { cancelled = true; window.clearInterval(t); };
  }, []);

  const groups = groupByLeague(matches);

  return (
    <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 5vw, 40px)", textTransform: "uppercase", margin: 0, lineHeight: 1 }}>
          Scores
        </h1>
        <span style={{ marginLeft: "auto", padding: "6px 12px", borderRadius: 999, background: "var(--accent-soft)", color: "var(--accent-text)", fontSize: 13, fontWeight: 800 }}>
          {loaded ? `${matches.length} results` : "Loading…"}
        </span>
      </div>
      <p style={{ margin: "8px 0 18px", color: "var(--text-2)", fontSize: 14 }}>Final scores from finished matches.</p>

      {!loaded ? (
        <div aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="mp-skeleton" style={{ height: 118, marginBottom: 12 }} />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <EmptyMatches title="No results yet" body="No matches have finished in this window. Live matches are on the live page." href="/live" />
      ) : (
        groups.map((g) => (
          <section key={g.league} className="rg-league" style={{ marginBottom: 12 }}>
            <div className="rg-league-head" style={{ cursor: "default" }}>
              <h3>{g.league}</h3>
              <span className="rg-league-count">{g.matches.length} result{g.matches.length === 1 ? "" : "s"}</span>
            </div>
            <div className="rg-league-body">
              {g.matches.map((m) => (
                <div key={m.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: "1px solid var(--border-soft)" }}>
                  <span style={{ fontSize: 12, color: "var(--text-3)", fontWeight: 700, flex: "none", width: 44 }}>{kickoffTime(m.kickoff)}</span>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>{m.home}</span>
                    <span style={{ display: "block", fontWeight: 700, fontSize: 14 }}>{m.away}</span>
                  </span>
                  <span style={{ flex: "none", fontWeight: 800, fontSize: 16, color: "var(--color-gold-2)", fontVariantNumeric: "tabular-nums" }}>
                    {m.homeScore ?? 0} – {m.awayScore ?? 0}
                  </span>
                  <span style={{ flex: "none", fontSize: 12, color: "var(--text-3)", fontWeight: 700 }}>FT</span>
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
        <Link href="/sports" className="btn-glass" style={{ textDecoration: "none" }}>Upcoming matches →</Link>
        <Link href="/live" className="btn-glass" style={{ textDecoration: "none" }}>Live now →</Link>
      </div>
    </main>
  );
}
