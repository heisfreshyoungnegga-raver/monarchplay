/**
 * Sportsbook data client — Royale Gold UI, real API only.
 *
 * EXPECTED CONTRACT (for the backend agent wiring the ESPN feed +
 * bets endpoints). Every fetch below tolerates the obvious shape
 * variants and returns [] / null on any failure — the UI then shows
 * an honest empty state and NEVER invents a fixture, team, kickoff
 * time, or odd.
 *
 *   GET /api/sports/matches/featured  -> { matches: SportsMatch[] }
 *   GET /api/sports/matches/upcoming  -> { matches: SportsMatch[] }
 *   GET /api/sports/matches/live      -> { matches: SportsMatch[] }
 *   GET /api/sports/matches/results   -> { matches: SportsMatch[] }
 *   GET /api/sports/matches/:id       -> { match: SportsMatch }
 *   GET /api/sports/my-bets            -> { bets: SportsBet[] } (legs carry
 *     live scoreHome/scoreAway + matchStatus from the SportMatch row)
 *   GET /api/sports/my-matches         -> { matches: MyMatch[] } (one row
 *     per distinct match, with the user's legs on it + live/final score)
 *   GET /api/sports/bets              -> { bets: SportsBet[] } (place/load
 *     booking code; legs carry no live score — prefer /api/sports/my-bets
 *     for the history view)
 *   GET /api/sports/bets?code=XXXX    -> { bet: SportsBet } (booking-code load)
 *   POST /api/sports/bets             -> { bet: SportsBet } (body below)
 *   POST /api/sports/bets/:id/cashout -> { bet: SportsBet }
 *
 * SportsMatch.odds accepts { home, draw, away } | { "1","X","2" } |
 * { homeWin, draw, awayWin }. A match with no odd > 1 is dropped.
 */
export type Pick = "1" | "X" | "2";

export interface SportsMatch {
  id: string;
  league: string;
  country?: string;
  kickoff: string; // ISO date-time
  status: "upcoming" | "live" | "finished";
  home: string;
  away: string;
  homeScore?: number | null;
  awayScore?: number | null;
  minute?: string | null;
  odds: { home: number; draw: number; away: number };
  featured?: boolean;
}

export interface BetSelection {
  matchId: string;
  league: string;
  home: string;
  away: string;
  kickoff: string;
  pick: Pick;
  odd: number;
  // Live/final data from /api/sports/my-bets (publicBet legs). Absent
  // when the source carries none — never invented.
  scoreHome?: number | null;
  scoreAway?: number | null;
  matchStatus?: string | null;
}

export type BetType = "single" | "multiple" | "system";

export interface SportsBet {
  id: string;
  code?: string;
  type: BetType;
  selections: BetSelection[];
  stake: number;
  totalOdds: number;
  potentialWin: number;
  status: "open" | "won" | "lost" | "cashed-out" | "void";
  createdAt: string;
}

const num = (v: unknown): number | null => {
  const n = typeof v === "string" ? Number(v) : typeof v === "number" ? v : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};

function normOdds(o: unknown): { home: number; draw: number; away: number } | null {
  if (!o || typeof o !== "object") return null;
  const r = o as Record<string, unknown>;
  const home = num(r.home ?? r["1"] ?? r.homeWin);
  const draw = num(r.draw ?? r.X ?? r.x);
  const away = num(r.away ?? r["2"] ?? r.awayWin);
  if (home === null || draw === null || away === null) return null;
  return { home, draw, away };
}

export function normMatch(m: unknown): SportsMatch | null {
  if (!m || typeof m !== "object") return null;
  const r = m as Record<string, unknown>;
  const id = String(r.id ?? r.matchId ?? "");
  const home = String(r.home ?? r.homeTeam ?? "");
  const away = String(r.away ?? r.awayTeam ?? "");
  const league = String(r.league ?? r.competition ?? r.leagueName ?? "");
  const kickoff = String(r.kickoff ?? r.startTime ?? r.date ?? r.start ?? "");
  const odds = normOdds(r.odds);
  if (!id || !home || !away || !league || !kickoff || !odds) return null;
  const statusRaw = String(r.status ?? "upcoming").toLowerCase();
  const status: SportsMatch["status"] =
    statusRaw.includes("live") || statusRaw === "in-play" || statusRaw === "inplay"
      ? "live"
      : statusRaw.includes("finish") || statusRaw === "ft" || statusRaw === "ended"
        ? "finished"
        : "upcoming";
  return {
    id,
    league,
    country: typeof r.country === "string" ? r.country : undefined,
    kickoff,
    status,
    home,
    away,
    homeScore: typeof r.homeScore === "number" ? r.homeScore : typeof r.homeGoals === "number" ? r.homeGoals : null,
    awayScore: typeof r.awayScore === "number" ? r.awayScore : typeof r.awayGoals === "number" ? r.awayGoals : null,
    minute: typeof r.minute === "string" || typeof r.minute === "number" ? String(r.minute) : null,
    odds,
    featured: r.featured === true,
  };
}

function extractList(j: unknown): unknown[] {
  if (Array.isArray(j)) return j;
  if (j && typeof j === "object") {
    const r = j as Record<string, unknown>;
    for (const k of ["matches", "bets", "data", "upcoming", "live", "results", "fixtures"]) {
      if (Array.isArray(r[k])) return r[k] as unknown[];
    }
  }
  return [];
}

async function getJson(path: string): Promise<unknown | null> {
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    return (await res.json()) as unknown;
  } catch {
    return null;
  }
}

export async function fetchMatches(kind: "featured" | "upcoming" | "live" | "results"): Promise<SportsMatch[]> {
  const j = await getJson(`/api/sports/matches/${kind}`);
  if (j === null) return [];
  const list = extractList(j)
    .map(normMatch)
    .filter((m): m is SportsMatch => m !== null);
  // A match with no usable 1X2 line never renders as bettable.
  return list.filter((m) => m.odds.home > 1 && m.odds.draw > 1 && m.odds.away > 1);
}

export async function fetchMatch(id: string): Promise<SportsMatch | null> {
  const j = await getJson(`/api/sports/matches/${encodeURIComponent(id)}`);
  if (j === null) return null;
  const raw = (j as Record<string, unknown>).match ?? j;
  return normMatch(raw);
}

export function normBet(b: unknown): SportsBet | null {
  if (!b || typeof b !== "object") return null;
  const r = b as Record<string, unknown>;
  const sels = Array.isArray(r.selections) ? r.selections : [];
  const selections: BetSelection[] = sels
    .map((s): BetSelection | null => {
      if (!s || typeof s !== "object") return null;
      const x = s as Record<string, unknown>;
      const odd = num(x.odd ?? x.price);
      const pick = String(x.pick ?? x.selection ?? "");
      if (!x.matchId || !odd || (pick !== "1" && pick !== "X" && pick !== "2")) return null;
      return {
        matchId: String(x.matchId),
        league: String(x.league ?? ""),
        home: String(x.home ?? x.homeTeam ?? ""),
        away: String(x.away ?? x.awayTeam ?? ""),
        kickoff: String(x.kickoff ?? x.kickoffAt ?? ""),
        pick: pick as Pick,
        odd,
        scoreHome: typeof x.scoreHome === "number" ? x.scoreHome : null,
        scoreAway: typeof x.scoreAway === "number" ? x.scoreAway : null,
        matchStatus: typeof x.matchStatus === "string" ? x.matchStatus : null,
      };
    })
    .filter((s): s is BetSelection => s !== null);
  if (selections.length === 0) return null;
  const stake = num(r.stake) ?? 0;
  return {
    id: String(r.id ?? r.betId ?? ""),
    code: typeof r.code === "string" ? r.code : undefined,
    type: r.type === "multiple" ? "multiple" : r.type === "system" ? "system" : "single",
    selections,
    stake,
    totalOdds: num(r.totalOdds) ?? selections.reduce((a, s) => a * s.odd, 1),
    potentialWin: num(r.potentialWin) ?? 0,
    status: (["open", "won", "lost", "cashed-out", "void"] as const).includes(r.status as SportsBet["status"])
      ? (r.status as SportsBet["status"])
      : "open",
    createdAt: String(r.createdAt ?? ""),
  };
}

export async function fetchMyBets(): Promise<SportsBet[]> {
  // /api/sports/my-bets (publicBet legs) carries the live/final score +
  // match status per leg; /api/sports/bets (toUiBet) carries neither.
  const j = await getJson("/api/sports/my-bets");
  if (j === null) return [];
  return extractList(j)
    .map(normBet)
    .filter((b): b is SportsBet => b !== null);
}

/** One distinct match the user has bet on — GET /api/sports/my-matches.
 * matchStatus is the SportMatch status (UPCOMING | LIVE | COMPLETED |
 * CANCELLED); scores are null until the match has a score. */
export interface MyMatchLeg {
  betId: string;
  betType: string;
  betStatus: string;
  selection: string;
  odd: number;
  status: string;
}

export interface MyMatch {
  matchId: string;
  league: string;
  home: string;
  away: string;
  kickoff: string;
  matchStatus: string;
  scoreHome: number | null;
  scoreAway: number | null;
  legs: MyMatchLeg[];
}

export function normMyMatch(m: unknown): MyMatch | null {
  if (!m || typeof m !== "object") return null;
  const r = m as Record<string, unknown>;
  const matchId = String(r.matchId ?? r.id ?? "");
  const home = String(r.home ?? r.homeTeam ?? "");
  const away = String(r.away ?? r.awayTeam ?? "");
  if (!matchId || !home || !away) return null;
  const legs: MyMatchLeg[] = (Array.isArray(r.legs) ? r.legs : [])
    .map((l) => {
      if (!l || typeof l !== "object") return null;
      const x = l as Record<string, unknown>;
      const odd = num(x.odd);
      if (!odd) return null;
      return {
        betId: String(x.betId ?? ""),
        betType: String(x.betType ?? ""),
        betStatus: String(x.betStatus ?? ""),
        selection: String(x.selection ?? ""),
        odd,
        status: String(x.status ?? ""),
      };
    })
    .filter((l): l is MyMatchLeg => l !== null);
  return {
    matchId,
    league: String(r.league ?? ""),
    home,
    away,
    kickoff: String(r.kickoff ?? r.kickoffAt ?? ""),
    matchStatus: typeof r.matchStatus === "string" ? r.matchStatus : "UPCOMING",
    scoreHome: typeof r.scoreHome === "number" ? r.scoreHome : null,
    scoreAway: typeof r.scoreAway === "number" ? r.scoreAway : null,
    legs,
  };
}

export async function fetchMyMatches(): Promise<MyMatch[]> {
  const j = await getJson("/api/sports/my-matches");
  if (j === null) return [];
  return extractList(j)
    .map(normMyMatch)
    .filter((m): m is MyMatch => m !== null);
}

export async function loadBookingCode(code: string): Promise<{ bet: SportsBet | null; error: string | null }> {
  const j = await getJson(`/api/sports/bets?code=${encodeURIComponent(code.trim().toUpperCase())}`);
  if (j === null) return { bet: null, error: "Booking-code lookup is not live yet." };
  const raw = (j as Record<string, unknown>).bet ?? (Array.isArray((j as Record<string, unknown>).bets) ? ((j as Record<string, unknown>).bets as unknown[])[0] : j);
  const bet = normBet(raw);
  return bet ? { bet, error: null } : { bet: null, error: "No bet matches that code." };
}

export async function placeBet(body: {
  type: BetType;
  selections: BetSelection[];
  stake: number;
  systemSize?: number;
}): Promise<{ bet: SportsBet | null; error: string | null }> {
  try {
    const res = await fetch("/api/sports/bets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const data = (await res.json()) as unknown;
    if (!res.ok) {
      const err = (data as Record<string, unknown>)?.error;
      return { bet: null, error: typeof err === "string" ? err : "Bet could not be placed." };
    }
    const bet = normBet((data as Record<string, unknown>).bet ?? data);
    return bet ? { bet, error: null } : { bet: null, error: "Bet placed, but the receipt could not be read." };
  } catch {
    return { bet: null, error: "Could not reach the server. Try again." };
  }
}

export async function cashOutBet(id: string): Promise<boolean> {
  try {
    const res = await fetch(`/api/sports/bets/${encodeURIComponent(id)}/cashout`, { method: "POST" });
    return res.ok;
  } catch {
    return false;
  }
}

/* ---------- grouping helpers (pure, UI-side) ---------- */

export interface LeagueGroup {
  league: string;
  matches: SportsMatch[];
}

export function groupByLeague(matches: SportsMatch[]): LeagueGroup[] {
  const map = new Map<string, SportsMatch[]>();
  for (const m of matches) {
    const list = map.get(m.league) ?? [];
    list.push(m);
    map.set(m.league, list);
  }
  return [...map.entries()]
    .map(([league, list]) => ({
      league,
      matches: [...list].sort((a, b) => a.kickoff.localeCompare(b.kickoff)),
    }))
    .sort((a, b) => a.matches[0].kickoff.localeCompare(b.matches[0].kickoff));
}

export function dateLabel(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(d) - day(now)) / 86400000);
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return d.toLocaleDateString("en-GH", { weekday: "short", day: "numeric", month: "short" });
}

export function kickoffTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleTimeString("en-GH", { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function fmtOdd(n: number): string {
  return n.toFixed(2);
}
