import { requireRole } from "@/lib/auth";
import { ok, toErrorResponse } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { publicBet } from "@/lib/sports";

/** GET /api/owner/sports/bets — bet oversight: every sportsbook bet with
 * user + legs. ?status=open|won|lost|void&userId=&limit= (default 50, max 200). */
export async function GET(req: Request) {
  try {
    await requireRole("owner");
    const params = new URL(req.url).searchParams;
    const status = params.get("status");
    const userId = params.get("userId");
    const limit = Math.min(200, Math.max(1, parseInt(params.get("limit") ?? "", 10) || 50));
    const bets = await prisma.sportBet.findMany({
      where: { ...(status ? { status } : {}), ...(userId ? { userId } : {}) },
      include: { legs: { include: { match: true } }, user: { select: { id: true, name: true, email: true, phone: true } } },
      orderBy: { createdAt: "desc" },
      take: limit,
    });
    return ok({
      bets: bets.map((b) => ({
        ...publicBet(b),
        user: b.user,
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
