"use client";

import { useState } from "react";
import Link from "next/link";
import { useSlip } from "../BetSlip";
import {
  dateLabel,
  fmtOdd,
  groupByLeague,
  kickoffTime,
  type Pick,
  type SportsMatch,
} from "./api";

/** Match presentation — Royale Gold face, ApexBet's match-row shape:
 * league + kickoff, stacked team names, three 1X2 odds buttons under
 * 1 / X / 2 headings. Tapping an odd adds the selection to the slip.
 * Live rows show the score + minute. No fixture is ever invented —
 * every row comes from the feed. */

export function OddsButtons({ match, compact = false }: { match: SportsMatch; compact?: boolean }) {
  const { toggle, isPicked } = useSlip();
  const picks: { p: Pick; v: number }[] = [
    { p: "1", v: match.odds.home },
    { p: "X", v: match.odds.draw },
    { p: "2", v: match.odds.away },
  ];
  return (
    <>
      {picks.map(({ p, v }) => (
        <button
          key={p}
          type="button"
          className="rg-odd-btn"
          aria-pressed={isPicked(match.id, p)}
          aria-label={`${p === "1" ? match.home : p === "X" ? "Draw" : match.away} at ${fmtOdd(v)} — ${match.home} vs ${match.away}`}
          onClick={() => toggle(match, p)}
          style={compact ? { minHeight: 44 } : undefined}
        >
          <span className="rg-odd-label">{p}</span>
          <span className="rg-odd-value">{fmtOdd(v)}</span>
        </button>
      ))}
    </>
  );
}

export function MatchRow({ match }: { match: SportsMatch }) {
  const live = match.status === "live";
  const finished = match.status === "finished";
  return (
    <div className="rg-match-row">
      <div className="rg-match-teams">
        <div className="rg-match-kickoff">
          {live ? (
            <span className="rg-minute">{match.minute || "LIVE"}</span>
          ) : finished ? (
            "Full time"
          ) : (
            kickoffTime(match.kickoff)
          )}
          {live && match.homeScore !== null && match.homeScore !== undefined && (
            <span style={{ marginLeft: 8, color: "var(--color-gold-2)", fontWeight: 800 }}>
              {match.homeScore} – {match.awayScore ?? 0}
            </span>
          )}
          {finished && (
            <span style={{ marginLeft: 8, color: "var(--text-2)", fontWeight: 800 }}>
              {match.homeScore ?? 0} – {match.awayScore ?? 0}
            </span>
          )}
        </div>
        <div className="rg-match-team">{match.home}</div>
        <div className="rg-match-team">{match.away}</div>
      </div>
      {finished ? (
        <div style={{ gridColumn: "2 / 5", textAlign: "right", fontSize: 13, color: "var(--text-3)", fontWeight: 700 }}>
          FT {match.homeScore ?? 0}–{match.awayScore ?? 0}
        </div>
      ) : (
        <OddsButtons match={match} />
      )}
    </div>
  );
}

export function MatchCard({ match }: { match: SportsMatch }) {
  const live = match.status === "live";
  return (
    <article className="rg-match-card">
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <span className="rg-match-league">{match.league}</span>
        {live && <span className="rg-live-badge"><span className="live-dot" /> Live</span>}
      </div>
      <div className="rg-match-teams-big">
        {match.home}
        <br />
        <span style={{ color: "var(--text-3)", fontSize: 13 }}>vs</span> {match.away}
      </div>
      <div style={{ fontSize: 13, color: "var(--text-2)" }}>
        {live ? (
          <>
            <span className="rg-minute">{match.minute || "LIVE"}</span>
            {match.homeScore !== null && match.homeScore !== undefined && (
              <span style={{ marginLeft: 8, fontWeight: 800, color: "var(--color-gold-2)" }}>
                {match.homeScore} – {match.awayScore ?? 0}
              </span>
            )}
          </>
        ) : (
          <>{dateLabel(match.kickoff)} · {kickoffTime(match.kickoff)}</>
        )}
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 }}>
        <OddsButtons match={match} compact />
      </div>
    </article>
  );
}

export function LeagueGroups({ matches }: { matches: SportsMatch[] }) {
  const groups = groupByLeague(matches);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  return (
    <div>
      {groups.map((g) => {
        const collapsed = open[g.league] === false;
        let lastDate = "";
        return (
          <section key={g.league} className="rg-league">
            <button
              type="button"
              className="rg-league-head"
              aria-expanded={!collapsed}
              onClick={() => setOpen((o) => ({ ...o, [g.league]: collapsed ? true : false }))}
            >
              <span aria-hidden="true" style={{ color: "var(--color-gold-2)", fontSize: 12 }}>{collapsed ? "›" : "⌄"}</span>
              <h3>{g.league}</h3>
              <span className="rg-league-count">{g.matches.length} match{g.matches.length === 1 ? "" : "es"}</span>
            </button>
            {!collapsed && (
              <div className="rg-league-body">
                <div className="rg-odds-head" aria-hidden="true">
                  <span style={{ textAlign: "left" }}>Match</span>
                  <span>1</span><span>X</span><span>2</span>
                </div>
                {g.matches.map((m) => {
                  const d = dateLabel(m.kickoff);
                  const showDate = d !== lastDate;
                  lastDate = d;
                  return (
                    <div key={m.id}>
                      {showDate && <div className="rg-date-row">{d}</div>}
                      <MatchRow match={m} />
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}

export function EmptyMatches({ title, body, href }: { title: string; body: string; href?: string }) {
  return (
    <div className="card" style={{ padding: 28, textAlign: "center" }}>
      <p style={{ margin: "0 0 6px", fontWeight: 800, fontSize: 17 }}>{title}</p>
      <p style={{ margin: "0 0 14px", color: "var(--text-2)", fontSize: 14 }}>{body}</p>
      {href && (
        <Link href={href} className="btn-gold" style={{ textDecoration: "none" }}>
          Browse games
        </Link>
      )}
    </div>
  );
}
