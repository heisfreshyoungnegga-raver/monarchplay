import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/http";

/** Recent game results — the homepage live-wins feed reads this.
 * Real data only: an empty DB returns an empty list, never invented wins. */
export async function GET() {
  try {
    const rows = await prisma.gameResult.findMany({ orderBy: { createdAt: "desc" }, take: 20, include: { user: { select: { name: true } } } });
    return ok({ wins: rows.filter((r) => Number(r.payout) > Number(r.stake)).map((r) => ({ name: r.user.name.split(" ")[0], amount: Number(r.payout), game: r.game })) });
  } catch {
    return ok({ wins: [] });
  }
}
