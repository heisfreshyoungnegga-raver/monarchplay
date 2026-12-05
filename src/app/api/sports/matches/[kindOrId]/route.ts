import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { dec } from "@/lib/money";
import {
  cached,
  dayRange,
  fetchMatches,
  resolveEspnDetail,
  type FeedItem,
} from "@/app/api/public/football/matches/_lib";

export const dynamic = "force-dynamic";

/**
 * GET /api/sports/matches/:kindOrId — the UI-facing sportsbook lists.
 * The sports pages + homepage featured rail read ONLY these routes.
 *
 *   featured | upcoming | live | results  -> { matches: SportsMatch[] }
 *   <espn-id>                              -> { match: SportsMatch }
 *
 * SportsMatch: { id, league, kickoff (ISO), status: upcoming|live|finished,
 *   home, away, homeScore?, awayScore?, minute?, odds: { home, draw, away },
 *   featured? } — real ESPN events only, never invented.
 * Owner-managed rows (SportMatch) are applied on top: hidden/killed
 * matches are dropped, override odds replace the feed odds, and an
 * owner-featured match is flagged featured.
 */

type UiStatus = "upcoming" | "live" | "finished";

interface UiMatch {
  id: string;
  league: string;
  kickoff: string;
  status: UiStatus;
  home: string;
  away: string;
  homeScore: number | null;
  awayScore: number | null;
  minute: string | null;
  odds: { home: number; draw: number; away: number };
  featured: boolean;
}

function toUi(item: FeedItem): UiMatch | null {
  const m = item.match;
  const home = Number(item.odds.find((o) => o.selection === m.homeTeam)?.odd ?? 0);
  const draw = Number(item.odds.find((o) => o.selection === "Draw")?.odd ?? 0);
  const away = Number(item.odds.find((o) => o.selection === m.awayTeam)?.odd ?? 0);
  if (!(home > 1 && draw > 1 && away > 1)) return null;
  return {
    id: m.id,
    league: m.league,
    kickoff: m.kickoffAt,
    status: m.status === "LIVE" ? "live" : m.status === "COMPLETED" ? "finished" : "upcoming",
    home: m.homeTeam,
    away: m.awayTeam,
    homeScore: m.scoreHome ?? null,
    awayScore: m.scoreAway ?? null,
    minute: m.clock ?? null,
    odds: { home, draw, away },
    featured: m.featured,
  };
}

async function applyOverrides(items: UiMatch[]): Promise<UiMatch[]> {
  if (items.length === 0) return items;
  let rows: { id: string; hidden: boolean; killed: boolean; featured: boolean; overrideHomeOdd: unknown; overrideDrawOdd: unknown; overrideAwayOdd: unknown }[] = [];
  try {
    rows = await prisma.sportMatch.findMany({
      where: { id: { in: items.map((m) => m.id) } },
      select: { id: true, hidden: true, killed: true, featured: true, overrideHomeOdd: true, overrideDrawOdd: true, overrideAwayOdd: true },
    });
  } catch {
    rows = [];
  }
  const byId = new Map(rows.map((r) => [r.id, r]));
  const out: UiMatch[] = [];
  for (const m of items) {
    const row = byId.get(m.id);
    if (!row) { out.push(m); continue; }
    if (row.hidden || row.killed) continue;
    const odds = { ...m.odds };
    if (row.overrideHomeOdd != null) odds.home = dec(row.overrideHomeOdd as never);
    if (row.overrideDrawOdd != null) odds.draw = dec(row.overrideDrawOdd as never);
    if (row.overrideAwayOdd != null) odds.away = dec(row.overrideAwayOdd as never);
    out.push({ ...m, odds, featured: m.featured || row.featured });
  }
  return out;
}

async function list(kind: string): Promise<UiMatch[]> {
  if (kind === "featured") {
    const items = await cached("sports-featured", 300000, async () => {
      const raw = await fetchMatches({ dates: dayRange(0, 7), states: new Set(["pre"]), market: "1x2" });
      raw.sort((a, b) => new Date(a.match.kickoffAt).getTime() - new Date(b.match.kickoffAt).getTime());
      return raw;
    });
    const ui = items.map(toUi).filter((m): m is UiMatch => m !== null);
    const withOverrides = await applyOverrides(ui);
    return withOverrides.filter((m) => m.featured);
  }
  if (kind === "upcoming") {
    const items = await cached("sports-upcoming", 300000, async () => {
      const raw = await fetchMatches({ dates: dayRange(0, 7), states: new Set(["pre"]), market: "1x2" });
      raw.sort((a, b) => new Date(a.match.kickoffAt).getTime() - new Date(b.match.kickoffAt).getTime());
      return raw;
    });
    return applyOverrides(items.map(toUi).filter((m): m is UiMatch => m !== null));
  }
  if (kind === "live") {
    const items = await cached("sports-live", 30000, async () => {
      const raw = await fetchMatches({ dates: dayRange(-1, 0), states: new Set(["in"]), market: "match_result" });
      raw.sort((a, b) => new Date(a.match.kickoffAt).getTime() - new Date(b.match.kickoffAt).getTime());
      return raw;
    });
    return applyOverrides(items.map(toUi).filter((m): m is UiMatch => m !== null));
  }
  if (kind === "results") {
    const items = await cached("sports-results", 600000, async () => {
      const raw = await fetchMatches({ dates: dayRange(-7, 0), states: new Set(["post"]), market: "1x2" });
      raw.sort((a, b) => new Date(b.match.kickoffAt).getTime() - new Date(a.match.kickoffAt).getTime());
      return raw;
    });
    return applyOverrides(items.map(toUi).filter((m): m is UiMatch => m !== null));
  }
  return [];
}

export async function GET(_req: Request, ctx: { params: Promise<{ kindOrId: string }> }) {
  try {
    const { kindOrId } = await ctx.params;
    const kind = kindOrId.toLowerCase();
    if (["featured", "upcoming", "live", "results"].includes(kind)) {
      const matches = await list(kind);
      return NextResponse.json({ matches });
    }
    // Single match by espn-<id>.
    const espnId = kindOrId.replace(/^espn-/, "");
    if (!/^\d+$/.test(espnId)) {
      return NextResponse.json({ error: "Match not found" }, { status: 404 });
    }
    const found = await resolveEspnDetail(espnId);
    if (!found) return NextResponse.json({ error: "Match not found" }, { status: 404 });
    const ui = toUi(found);
    if (!ui) return NextResponse.json({ error: "Match not found" }, { status: 404 });
    const [match] = await applyOverrides([ui]);
    if (!match) return NextResponse.json({ error: "Match not available" }, { status: 404 });
    return NextResponse.json({ match });
  } catch (e) {
    return NextResponse.json({ error: String((e as Error)?.message ?? e) }, { status: 500 });
  }
}
