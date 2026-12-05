"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { EmptyMatches, LeagueGroups } from "@/components/sports/MatchBits";
import { fetchMatches, type SportsMatch } from "@/components/sports/api";

/**
 * Live — matches in play right now, with live scores and minutes.
 * Auto-refreshes every 30 seconds. Real feed only.
 */
export default function LivePage() {
  const [matches, setMatches] = useState<SportsMatch[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetchMatches("live").then((m) => { if (!cancelled) { setMatches(m); setLoaded(true); } }).catch(() => { if (!cancelled) setLoaded(true); });
    load();
    const t = window.setInterval(load, 30000);
    return () => { cancelled = true; window.clearInterval(t); };
  }, []);

  return (
    <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <span className="rg-live-badge"><span className="live-dot" /> Live</span>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 5vw, 40px)", textTransform: "uppercase", margin: 0, lineHeight: 1 }}>
          Live <span style={{ color: "var(--color-gold)" }}>matches</span>
        </h1>
        <span style={{ marginLeft: "auto", padding: "6px 12px", borderRadius: 999, background: "var(--accent-soft)", color: "var(--accent-text)", fontSize: 13, fontWeight: 800 }}>
          {loaded ? `${matches.length} live` : "Loading…"}
        </span>
      </div>
      <p style={{ margin: "8px 0 18px", color: "var(--text-2)", fontSize: 14 }}>Scores refresh every 30 seconds. Tap an odd to add it to your slip.</p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        <Link href="/sports" className="btn-glass" style={{ textDecoration: "none" }}>Upcoming →</Link>
        <Link href="/scores" className="btn-glass" style={{ textDecoration: "none" }}>Scores →</Link>
      </div>

      {!loaded ? (
        <div aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="mp-skeleton" style={{ height: 118, marginBottom: 12 }} />
          ))}
        </div>
      ) : matches.length === 0 ? (
        <EmptyMatches title="No matches live right now" body="Nothing is in play at the moment. Upcoming fixtures are on the sports page." href="/sports" />
      ) : (
        <LeagueGroups matches={matches} />
      )}
    </main>
  );
}
