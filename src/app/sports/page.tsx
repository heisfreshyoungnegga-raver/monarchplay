"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { EmptyMatches, LeagueGroups } from "@/components/sports/MatchBits";
import { fetchMatches, type SportsMatch } from "@/components/sports/api";

/**
 * Sports — upcoming matches. Collapsible league groups, date rows,
 * match rows with kickoff + stacked teams + 1X2 odds buttons.
 * Real feed only: an empty feed shows an honest empty state.
 */
export default function SportsPage() {
  const [matches, setMatches] = useState<SportsMatch[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [q, setQ] = useState("");
  const [leagueFilter, setLeagueFilter] = useState("all");

  useEffect(() => {
    const load = () =>
      fetchMatches("upcoming").then((m) => { setMatches(m); setLoaded(true); }).catch(() => setLoaded(true));
    load();
    // A match that kicked off while the tab sat open must stop showing
    // as "upcoming" without a manual refresh.
    const refetch = () => { if (document.visibilityState === "visible") load(); };
    document.addEventListener("visibilitychange", refetch);
    window.addEventListener("focus", refetch);
    return () => {
      document.removeEventListener("visibilitychange", refetch);
      window.removeEventListener("focus", refetch);
    };
  }, []);

  const leagues = useMemo(() => [...new Set(matches.map((m) => m.league))].sort(), [matches]);
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return matches.filter(
      (m) =>
        (leagueFilter === "all" || m.league === leagueFilter) &&
        (!needle || m.home.toLowerCase().includes(needle) || m.away.toLowerCase().includes(needle) || m.league.toLowerCase().includes(needle)),
    );
  }, [matches, q, leagueFilter]);

  return (
    <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(28px, 5vw, 40px)", textTransform: "uppercase", margin: 0, lineHeight: 1 }}>
          Upcoming <span style={{ color: "var(--color-gold)" }}>matches</span>
        </h1>
        <span style={{ marginLeft: "auto", padding: "6px 12px", borderRadius: 999, background: "var(--accent-soft)", color: "var(--accent-text)", fontSize: 13, fontWeight: 800 }}>
          {loaded ? `${shown.length} matches` : "Loading…"}
        </span>
      </div>
      <p style={{ margin: "8px 0 18px", color: "var(--text-2)", fontSize: 14 }}>Tap an odd to add it to your bet slip. 1 = home win, X = draw, 2 = away win.</p>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
        <input className="field" style={{ flex: "1 1 220px" }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search teams or leagues…" aria-label="Search matches" />
        <select className="field" style={{ flex: "0 1 220px" }} value={leagueFilter} onChange={(e) => setLeagueFilter(e.target.value)} aria-label="Filter by league">
          <option value="all">All leagues</option>
          {leagues.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      </div>

      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 16 }}>
        <Link href="/live" className="btn-glass" style={{ textDecoration: "none" }}>Live now →</Link>
        <Link href="/scores" className="btn-glass" style={{ textDecoration: "none" }}>Scores →</Link>
        <Link href="/my-bets" className="btn-glass" style={{ textDecoration: "none" }}>My Bets →</Link>
      </div>

      {!loaded ? (
        <div aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="mp-skeleton" style={{ height: 118, marginBottom: 12 }} />
          ))}
        </div>
      ) : shown.length === 0 ? (
        <EmptyMatches
          title="No matches to show"
          body={matches.length === 0 ? "The feed has no upcoming matches right now. Check back soon — new fixtures land as leagues publish them." : "Nothing matches that search or league. Try clearing the filters."}
          href="/games"
        />
      ) : (
        <LeagueGroups matches={shown} />
      )}
    </main>
  );
}
