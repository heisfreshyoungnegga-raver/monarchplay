import { Prisma } from "@prisma/client";
import { AuthError } from "./errors";
import { prisma } from "./prisma";
import { dec, round2, toDecimal } from "./money";
import { checkPlayLimits } from "./limits";
import { clampWinnings } from "./win-logic";
import { fetchMatches, resolveEspnDetail, type FeedItem } from "@/app/api/public/football/matches/_lib";

/**
 * Sportsbook — bets on MonarchPlay's own ESPN feed (Dec 2026).
 * Cash only, in the user's fiat. Coins never touch the sportsbook.
 * Odds are frozen per leg at placement; the stake is debited in the
 * same transaction that creates the bet. Winnings reach the balance
 * ONLY through the settle path (src/lib/sports-settle.ts).
 */

export type BetType = "single" | "multiple" | "system";
export type Selection = "home" | "draw" | "away";

export interface SlipLegInput {
  matchId: string;
  selection: Selection;
}

export interface PlacedBet {
  id: string;
  type: BetType;
  systemK: number | null;
  stake: number;
  totalOdds: number;
  potentialWin: number;
  status: string;
  bookingCode: string | null;
  cash: number;
  coins: number;
  legs: { matchId: string; selection: Selection; odd: number; league: string; homeTeam: string; awayTeam: string; kickoffAt: string }[];
}

const SELECTIONS: Selection[] = ["home", "draw", "away"];

/** All k-combinations of an array (for system-bet math). */
export function combinations<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  if (arr.length === k) return [arr];
  const [head, ...tail] = arr;
  return [
    ...combinations(tail, k - 1).map((c) => [head, ...c]),
    ...combinations(tail, k),
  ];
}

/** n choose k. */
export function binom(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  let r = 1;
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1);
  return r;
}

/**
 * System-bet total odds: the stake is split evenly across the C(n,k)
 * combinations, so the average combination pays this. A winning bet
 * pays stake x (sum of the WINNING combinations' products) / C(n,k) —
 * see sports-settle.ts. Void legs count as odd 1.00.
 */
export function systemTotalOdds(odds: number[], k: number): number {
  const combos = combinations(odds, k);
  if (combos.length === 0) return 0;
  const sum = combos.reduce((acc, c) => acc + c.reduce((p, o) => p * o, 1), 0);
  return round2(sum / combos.length);
}

export function multipleTotalOdds(odds: number[]): number {
  return round2(odds.reduce((p, o) => p * o, 1));
}

function effectiveOdds(row: { homeOdd: unknown; drawOdd: unknown; awayOdd: unknown; overrideHomeOdd: unknown; overrideDrawOdd: unknown; overrideAwayOdd: unknown }, selection: Selection): number {
  const pick = (feed: unknown, over: unknown): number => {
    const v = over ?? feed;
    return dec(v as Prisma.Decimal);
  };
  if (selection === "home") return pick(row.homeOdd, row.overrideHomeOdd);
  if (selection === "draw") return pick(row.drawOdd, row.overrideDrawOdd);
  return pick(row.awayOdd, row.overrideAwayOdd);
}

async function minStakeFor(fiat: string): Promise<number> {
  try {
    const cfg = await prisma.currencyConfig.findUnique({ where: { currency: fiat } });
    return cfg ? dec(cfg.minDeposit) : 1;
  } catch {
    return 1;
  }
}

/** A match that kicked off more than this long ago cannot still be
 * UPCOMING/LIVE — a pre/in index entry for it is stale (see
 * syncMatchFromFeed). 2h covers a full match + stoppage time. */
const MATCH_DURATION_MS = 2 * 60 * 60 * 1000;

/**
 * Sync one feed match into the SportMatch snapshot table (creates it
 * from the live ESPN feed, or refreshes score/status). Owner-managed
 * fields (featured/hidden/killed/override odds) are NEVER overwritten
 * by a sync. Returns the row, or null when the feed does not know it.
 *
 * STALE-INDEX GUARD (S2): resolveEspnDetail serves whatever the last
 * list fetch cached in espnIndex, which can be a pre-match or
 * in-progress entry for a match that has since finished. Such an entry
 * must NEVER upsert UPCOMING/LIVE (or a stale score) over a finished
 * match, and must never be used to settle:
 *   1. A finished snapshot stays finished — if the stored row is
 *      already COMPLETED/CANCELLED and the entry is not COMPLETED,
 *      the stored row is returned untouched.
 *   2. A pre/in entry for a match whose kickoff was 2h+ ago is stale:
 *      the kickoff day is re-fetched fresh (fetchMatches re-indexes
 *      the day, so the next stale leg for the same day resolves fresh
 *      without another fetch) and the fresh entry is used. If the
 *      fresh entry is still not COMPLETED, the stored row (or null)
 *      is returned WITHOUT upserting — the settler then sees the
 *      stored status and leaves the bet open (counted in stillOpen),
 *      instead of settling on stale data.
 * A COMPLETED entry is final and always upserts normally.
 */
export async function syncMatchFromFeed(matchId: string) {
  const espnId = matchId.replace(/^espn-/, "");
  if (!/^\d+$/.test(espnId)) return null;
  const found: FeedItem | null = await resolveEspnDetail(espnId);
  if (!found) return null;
  const stored = await prisma.sportMatch.findUnique({ where: { id: found.match.id } });
  // Rule 1: never regress a finished snapshot with a non-final entry.
  if (stored && (stored.status === "COMPLETED" || stored.status === "CANCELLED") && found.match.status !== "COMPLETED") {
    return stored;
  }
  let entry = found;
  // Rule 2: a pre/in entry past kickoff+2h is stale — re-fetch fresh.
  if (entry.match.status !== "COMPLETED" && Date.now() > new Date(entry.match.kickoffAt).getTime() + MATCH_DURATION_MS) {
    const day = new Date(entry.match.kickoffAt).toISOString().slice(0, 10).replace(/-/g, "");
    await fetchMatches({ dates: [day], states: new Set(["pre", "in", "post"]), market: "1x2" }).catch(() => null);
    entry = (await resolveEspnDetail(espnId)) ?? entry;
    if (entry.match.status !== "COMPLETED") {
      // Still not finished per a fresh fetch (postponed, abandoned, or
      // ESPN has not flipped it yet) — do not upsert the stale entry.
      return stored;
    }
  }
  const m = entry.match;
  const row = await prisma.sportMatch.upsert({
    where: { id: m.id },
    create: {
      id: m.id,
      league: m.league,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      kickoffAt: new Date(m.kickoffAt),
      status: m.status,
      scoreHome: m.scoreHome ?? null,
      scoreAway: m.scoreAway ?? null,
      homeOdd: toDecimal(Number(entry.odds.find((o) => o.selection === m.homeTeam)?.odd ?? 0)),
      drawOdd: toDecimal(Number(entry.odds.find((o) => o.selection === "Draw")?.odd ?? 0)),
      awayOdd: toDecimal(Number(entry.odds.find((o) => o.selection === m.awayTeam)?.odd ?? 0)),
      bookmaker: entry.odds[0]?.bookmaker ?? "ESPN",
    },
    update: {
      league: m.league,
      homeTeam: m.homeTeam,
      awayTeam: m.awayTeam,
      kickoffAt: new Date(m.kickoffAt),
      status: m.status,
      scoreHome: m.scoreHome ?? null,
      scoreAway: m.scoreAway ?? null,
      homeOdd: toDecimal(Number(entry.odds.find((o) => o.selection === m.homeTeam)?.odd ?? 0)),
      drawOdd: toDecimal(Number(entry.odds.find((o) => o.selection === "Draw")?.odd ?? 0)),
      awayOdd: toDecimal(Number(entry.odds.find((o) => o.selection === m.awayTeam)?.odd ?? 0)),
      bookmaker: entry.odds[0]?.bookmaker ?? "ESPN",
    },
  });
  return row;
}

const CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no I/L/O/0/1 look-alikes
function randomCode(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return "MP-" + Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join("");
}

/** Freeze a slip as a booking code. Returns the code. */
export async function generateBookingCode(
  userId: string | null,
  legs: { matchId: string; league: string; homeTeam: string; awayTeam: string; kickoffAt: string; selection: Selection; odd: number }[],
  opts?: { stake?: number; type?: BetType; systemK?: number },
): Promise<string> {
  if (!Array.isArray(legs) || legs.length === 0) throw new Error("A booking code needs at least one leg");
  if (legs.length > 20) throw new Error("A slip holds at most 20 legs");
  for (const leg of legs) {
    if (!leg.matchId || !SELECTIONS.includes(leg.selection) || !Number.isFinite(leg.odd) || leg.odd <= 1) {
      throw new Error("Invalid leg in slip");
    }
  }
  const type = opts?.type ?? (legs.length === 1 ? "single" : "multiple");
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomCode();
    try {
      await prisma.bookingCode.create({
        data: {
          code,
          userId,
          legs: legs as unknown as Prisma.InputJsonValue,
          stake: opts?.stake != null ? toDecimal(opts.stake) : null,
          type,
          systemK: opts?.systemK ?? null,
        },
      });
      return code;
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") continue;
      throw e;
    }
  }
  throw new Error("Could not generate a booking code — try again");
}

/** Load a booking code back into a slip (read-only; never moves money). */
export async function loadBookingCode(code: string) {
  const row = await prisma.bookingCode.findUnique({ where: { code: code.trim().toUpperCase() } });
  if (!row) return null;
  return {
    code: row.code,
    legs: row.legs as { matchId: string; league: string; homeTeam: string; awayTeam: string; kickoffAt: string; selection: Selection; odd: number }[],
    stake: row.stake ? dec(row.stake) : null,
    type: row.type as BetType,
    systemK: row.systemK,
    usedCount: row.usedCount,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function placeSportBet(
  userId: string,
  input: { type: BetType; systemK?: number; stake: number; legs: SlipLegInput[]; bookingCode?: string },
): Promise<PlacedBet> {
  const { type, stake } = input;
  if (!["single", "multiple", "system"].includes(type)) throw new Error("type must be single, multiple or system");
  if (!Array.isArray(input.legs) || input.legs.length === 0) throw new Error("A bet needs at least one leg");
  if (input.legs.length > 20) throw new Error("A slip holds at most 20 legs");
  if (type === "single" && input.legs.length !== 1) throw new Error("A single holds exactly one leg");
  if (type === "multiple" && input.legs.length < 2) throw new Error("A multiple holds at least two legs");
  let systemK: number | null = null;
  if (type === "system") {
    if (input.legs.length < 3) throw new Error("A system holds at least three legs");
    systemK = input.systemK ?? 2;
    if (!Number.isInteger(systemK) || systemK < 2 || systemK >= input.legs.length) {
      throw new Error(`systemK must be an integer from 2 to ${input.legs.length - 1}`);
    }
  }
  if (!Number.isFinite(stake) || stake <= 0) throw new Error("Stake must be > 0");
  const seen = new Set<string>();
  for (const leg of input.legs) {
    if (!SELECTIONS.includes(leg.selection)) throw new Error(`Invalid selection: ${String(leg.selection)}`);
    const key = `${leg.matchId}:${leg.selection}`;
    if (seen.has(leg.matchId)) throw new Error("The same match cannot appear twice on one slip");
    seen.add(key);
  }

  // Resolve + validate every leg against the live feed BEFORE touching money.
  const resolved: { matchId: string; selection: Selection; odd: number; league: string; homeTeam: string; awayTeam: string; kickoffAt: string }[] = [];
  for (const leg of input.legs) {
    const row = await syncMatchFromFeed(leg.matchId);
    if (!row) throw new Error(`Match not found: ${leg.matchId}`);
    if (row.killed) throw new Error(`${row.homeTeam} vs ${row.awayTeam} is not taking bets right now`);
    if (row.hidden) throw new Error(`${row.homeTeam} vs ${row.awayTeam} is not available right now`);
    if (row.status === "COMPLETED" || row.status === "CANCELLED") throw new Error(`${row.homeTeam} vs ${row.awayTeam} has already finished`);
    if (new Date(row.kickoffAt).getTime() <= Date.now()) throw new Error(`${row.homeTeam} vs ${row.awayTeam} has already kicked off`);
    const odd = effectiveOdds(row, leg.selection);
    if (!Number.isFinite(odd) || odd <= 1) throw new Error(`No valid odd for ${row.homeTeam} vs ${row.awayTeam}`);
    resolved.push({
      matchId: row.id,
      selection: leg.selection,
      odd: round2(odd),
      league: row.league,
      homeTeam: row.homeTeam,
      awayTeam: row.awayTeam,
      kickoffAt: new Date(row.kickoffAt).toISOString(),
    });
  }

  const odds = resolved.map((r) => r.odd);
  const totalOdds =
    type === "single" ? odds[0] : type === "multiple" ? multipleTotalOdds(odds) : systemTotalOdds(odds, systemK as number);
  const potentialWin = round2(stake * totalOdds);

  const placed = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: userId } });
    if (!user || !user.active) throw new AuthError(401, "Account not found or inactive");
    if (user.blockedAt) throw new AuthError(403, "This account is blocked");
    const fiat = user.currency ?? "GHS";
    const minStake = await minStakeFor(fiat);
    if (stake < minStake) throw new Error(`Minimum sportsbook stake is ${minStake}`);
    const limits = await checkPlayLimits(tx, userId, "cash", stake);
    if (!limits.ok) throw new Error(limits.reason ?? "Play limit reached");
    const cash = dec(user.cashBalance);
    if (cash < stake) throw new Error("Insufficient cash balance");
    const newCash = round2(cash - stake);
    const updated = await tx.user.update({
      where: { id: userId },
      data: { cashBalance: new Prisma.Decimal(newCash.toFixed(2)) },
    });
    await clampWinnings(tx, userId, newCash);
    const bet = await tx.sportBet.create({
      data: {
        userId,
        type,
        systemK,
        stake: toDecimal(stake),
        totalOdds: toDecimal(totalOdds),
        potentialWin: toDecimal(potentialWin),
        bookingCode: input.bookingCode ?? null,
        fiatCurrency: fiat,
        legs: { create: resolved.map((r) => ({ matchId: r.matchId, selection: r.selection, odd: toDecimal(r.odd) })) },
      },
      include: { legs: true },
    });
    if (input.bookingCode) {
      await tx.bookingCode.updateMany({ where: { code: input.bookingCode }, data: { usedCount: { increment: 1 } } });
    }
    return { updated, bet };
  });

  return {
    id: placed.bet.id,
    type: placed.bet.type as BetType,
    systemK: placed.bet.systemK,
    stake: dec(placed.bet.stake),
    totalOdds: dec(placed.bet.totalOdds),
    potentialWin: dec(placed.bet.potentialWin),
    status: placed.bet.status,
    bookingCode: placed.bet.bookingCode,
    cash: dec(placed.updated.cashBalance),
    coins: placed.updated.coins,
    legs: resolved,
  };
}

export function selectionToPick(selection: string): "1" | "X" | "2" {
  return selection === "home" ? "1" : selection === "draw" ? "X" : "2";
}

export function pickToSelection(pick: string): Selection {
  if (pick === "1") return "home";
  if (pick === "X") return "draw";
  if (pick === "2") return "away";
  throw new Error(`Invalid pick: ${pick} (want 1, X or 2)`);
}

/** The UI-facing bet shape (src/components/sports/api.ts SportsBet):
 * selections carry pick "1"|"X"|"2" + the frozen odd. */
export function toUiBet(bet: {
  id: string;
  type: string;
  systemK: number | null;
  stake: Prisma.Decimal;
  totalOdds: Prisma.Decimal;
  potentialWin: Prisma.Decimal;
  status: string;
  payout: Prisma.Decimal | null;
  bookingCode: string | null;
  createdAt: Date;
  legs: {
    matchId: string;
    selection: string;
    odd: Prisma.Decimal;
    match: { league: string; homeTeam: string; awayTeam: string; kickoffAt: Date };
  }[];
}) {
  return {
    id: bet.id,
    code: bet.bookingCode ?? undefined,
    type: (bet.type === "multiple" ? "multiple" : bet.type === "system" ? "system" : "single") as BetType,
    selections: bet.legs.map((l) => ({
      matchId: l.matchId,
      league: l.match.league,
      home: l.match.homeTeam,
      away: l.match.awayTeam,
      kickoff: l.match.kickoffAt.toISOString(),
      pick: selectionToPick(l.selection),
      odd: dec(l.odd),
    })),
    stake: dec(bet.stake),
    totalOdds: dec(bet.totalOdds),
    potentialWin: dec(bet.potentialWin),
    payout: bet.payout ? dec(bet.payout) : null,
    status: (["open", "won", "lost", "void", "cashed-out"].includes(bet.status) ? bet.status : "open") as
      | "open" | "won" | "lost" | "void" | "cashed-out",
    createdAt: bet.createdAt.toISOString(),
  };
}

export function publicBet(bet: {
  id: string;
  userId: string;
  type: string;
  systemK: number | null;
  stake: Prisma.Decimal;
  totalOdds: Prisma.Decimal;
  potentialWin: Prisma.Decimal;
  status: string;
  payout: Prisma.Decimal | null;
  bookingCode: string | null;
  fiatCurrency: string;
  settledAt: Date | null;
  createdAt: Date;
  legs: {
    id: string;
    matchId: string;
    selection: string;
    odd: Prisma.Decimal;
    status: string;
    scoreHome: number | null;
    scoreAway: number | null;
    match: { league: string; homeTeam: string; awayTeam: string; kickoffAt: Date; status: string };
  }[];
}) {
  return {
    id: bet.id,
    userId: bet.userId,
    type: bet.type,
    systemK: bet.systemK,
    stake: dec(bet.stake),
    totalOdds: dec(bet.totalOdds),
    potentialWin: dec(bet.potentialWin),
    status: bet.status,
    payout: bet.payout ? dec(bet.payout) : null,
    bookingCode: bet.bookingCode,
    currency: bet.fiatCurrency,
    settledAt: bet.settledAt?.toISOString() ?? null,
    createdAt: bet.createdAt.toISOString(),
    legs: bet.legs.map((l) => ({
      id: l.id,
      matchId: l.matchId,
      league: l.match.league,
      homeTeam: l.match.homeTeam,
      awayTeam: l.match.awayTeam,
      kickoffAt: l.match.kickoffAt.toISOString(),
      matchStatus: l.match.status,
      selection: l.selection,
      odd: dec(l.odd),
      status: l.status,
      scoreHome: l.scoreHome,
      scoreAway: l.scoreAway,
    })),
  };
}
