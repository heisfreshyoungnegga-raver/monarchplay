import { requireAuth } from "@/lib/auth";
import { ok, toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { dec } from "@/lib/money";

/**
 * GET /api/sports/my-matches — the matches the signed-in user has bet
 * on (ApexBet's My Matches): one row per distinct match, with the
 * user's legs on it, the live/final score and the match status.
 * Newest kickoff first.
 */
export async function GET() {
  try {
    const user = await requireAuth();
    const legs = await prisma.sportBetLeg.findMany({
      where: { bet: { userId: user.id } },
      include: { match: true, bet: { select: { id: true, type: true, status: true, createdAt: true } } },
      orderBy: { match: { kickoffAt: "desc" } },
      take: 200,
    });
    const byMatch = new Map<string, {
      matchId: string; league: string; homeTeam: string; awayTeam: string;
      kickoffAt: string; matchStatus: string; scoreHome: number | null; scoreAway: number | null;
      legs: { betId: string; betType: string; betStatus: string; selection: string; odd: number; status: string }[];
    }>();
    for (const leg of legs) {
      const m = leg.match;
      let row = byMatch.get(m.id);
      if (!row) {
        row = {
          matchId: m.id,
          league: m.league,
          homeTeam: m.homeTeam,
          awayTeam: m.awayTeam,
          kickoffAt: m.kickoffAt.toISOString(),
          matchStatus: m.status,
          scoreHome: m.scoreHome,
          scoreAway: m.scoreAway,
          legs: [],
        };
        byMatch.set(m.id, row);
      }
      row.legs.push({
        betId: leg.bet.id,
        betType: leg.bet.type,
        betStatus: leg.bet.status,
        selection: leg.selection,
        odd: dec(leg.odd),
        status: leg.status,
      });
    }
    return ok({ matches: [...byMatch.values()] });
  } catch (err) {
    return toErrorResponse(err);
  }
}
