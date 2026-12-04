import { requireAuth } from "@/lib/auth";
import { ok, toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { publicBet } from "@/lib/sports";

/** GET /api/sports/my-bets — the signed-in user's sportsbook bets,
 * newest first, with legs + match snapshots. ?status=open|won|lost|void&limit=50 */
export async function GET(req: Request) {
  try {
    const user = await requireAuth();
    const params = new URL(req.url).searchParams;
    const status = params.get("status");
    const limit = Math.min(100, Math.max(1, parseInt(params.get("limit") ?? "", 10) || 50));
    const bets = await prisma.sportBet.findMany({
      where: { userId: user.id, ...(status ? { status } : {}) },
      include: { legs: { include: { match: true } } },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return ok({ bets: bets.map(publicBet) });
  } catch (err) {
    return toErrorResponse(err);
  }
}
