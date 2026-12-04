import { requireAuth } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { prisma } from "@/lib/prisma";
import { round2 } from "@/lib/money";
import {
  loadBookingCode,
  pickToSelection,
  placeSportBet,
  systemTotalOdds,
  multipleTotalOdds,
  toUiBet,
  type BetType,
} from "@/lib/sports";

/**
 * GET /api/sports/bets — the signed-in user's sportsbook bets, UI shape
 * ({ bets: SportsBet[] }, selections carry pick "1"|"X"|"2").
 * ?code=XXXX loads a booking code as an unplaced slip instead:
 *   { bet: SportsBet } (id = the code; placing it is a normal POST here).
 * ?status=open|won|lost|void|cashed-out&limit=50 filters the list.
 */
export async function GET(req: Request) {
  try {
    const user = await requireAuth();
    const params = new URL(req.url).searchParams;
    const code = params.get("code");
    if (code) {
      const slip = await loadBookingCode(code);
      if (!slip) return fail("Booking code not found", 404);
      const odds = slip.legs.map((l) => l.odd);
      const totalOdds =
        slip.type === "single" ? odds[0] : slip.type === "multiple" ? multipleTotalOdds(odds) : systemTotalOdds(odds, slip.systemK ?? 2);
      const stake = slip.stake ?? 0;
      return ok({
        bet: {
          id: slip.code,
          code: slip.code,
          type: slip.type,
          selections: slip.legs.map((l) => ({
            matchId: l.matchId,
            league: l.league,
            home: l.homeTeam,
            away: l.awayTeam,
            kickoff: l.kickoffAt,
            pick: l.selection === "home" ? "1" : l.selection === "draw" ? "X" : "2",
            odd: l.odd,
          })),
          stake,
          totalOdds,
          potentialWin: round2(stake * totalOdds),
          status: "open",
          createdAt: slip.createdAt,
        },
      });
    }
    const status = params.get("status");
    const limit = Math.min(100, Math.max(1, parseInt(params.get("limit") ?? "", 10) || 50));
    const bets = await prisma.sportBet.findMany({
      where: { userId: user.id, ...(status ? { status } : {}) },
      include: { legs: { include: { match: true } } },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return ok({ bets: bets.map(toUiBet) });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    return toErrorResponse(err);
  }
}

/**
 * POST /api/sports/bets — place a sportsbook bet (UI body):
 *   { type: "single"|"multiple"|"system",
 *     selections: [{ matchId, pick: "1"|"X"|"2", ... }], stake,
 *     systemSize?: number (system bets: pick k of n),
 *     bookingCode?: string }
 * Odds are re-read from the live feed at placement (the slip's odds are
 * a quote, not a lock); the receipt carries the frozen placed odds.
 * Response 201: { bet: SportsBet }.
 */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await readJson<{
      type?: BetType;
      selections?: { matchId?: string; pick?: string }[];
      stake?: number;
      systemSize?: number;
      systemK?: number;
      bookingCode?: string;
    }>(req);
    if (!body) return fail("Invalid JSON body");
    if (!body.type || body.stake === undefined || !body.selections) {
      return fail("type, stake and selections are required");
    }
    let legs;
    try {
      legs = body.selections.map((s) => {
        if (!s.matchId || !s.pick) throw new Error("Each selection needs matchId and pick");
        return { matchId: s.matchId, selection: pickToSelection(s.pick) };
      });
    } catch (e) {
      if (e instanceof Error) return fail(e.message);
      return fail("Invalid selections");
    }
    const placed = await placeSportBet(user.id, {
      type: body.type,
      systemK: body.systemK ?? body.systemSize,
      stake: Number(body.stake),
      legs,
      bookingCode: body.bookingCode,
    });
    const full = await prisma.sportBet.findUnique({
      where: { id: placed.id },
      include: { legs: { include: { match: true } } },
    });
    if (!full) return fail("Bet placed but could not be read back", 500);
    return ok({ bet: toUiBet(full), cash: placed.cash }, 201);
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}
