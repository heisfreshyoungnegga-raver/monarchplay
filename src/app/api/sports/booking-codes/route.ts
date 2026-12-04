import { requireAuth } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { generateBookingCode, type BetType, type Selection } from "@/lib/sports";

/**
 * POST /api/sports/booking-codes — freeze a slip as a shareable booking
 * code. Request: { legs: [{ matchId, league, homeTeam, awayTeam,
 * kickoffAt, selection, odd }], stake?, type?, systemK? }.
 * Response 201: { code, legs, stake, type, systemK }.
 * Loading never moves money — placing from a loaded slip is a normal
 * POST /api/sports/bets with { bookingCode }.
 */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    const body = await readJson<{
      legs?: { matchId: string; league: string; homeTeam: string; awayTeam: string; kickoffAt: string; selection: Selection; odd: number }[];
      stake?: number;
      type?: BetType;
      systemK?: number;
    }>(req);
    if (!body) return fail("Invalid JSON body");
    if (!body.legs || body.legs.length === 0) return fail("legs are required");
    const code = await generateBookingCode(user.id, body.legs, {
      stake: body.stake != null ? Number(body.stake) : undefined,
      type: body.type,
      systemK: body.systemK,
    });
    return ok({ code, legs: body.legs, stake: body.stake ?? null, type: body.type ?? (body.legs.length === 1 ? "single" : "multiple"), systemK: body.systemK ?? null }, 201);
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}
