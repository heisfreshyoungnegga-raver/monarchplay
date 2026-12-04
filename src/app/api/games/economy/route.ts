import { requireAuth } from "@/lib/auth";
import { ok, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { getEconomyForUser } from "@/lib/economy";

/** GET /api/games/economy — the signed-in user's SIM-vs-LIVE economy snapshot. */
export async function GET() {
  try {
    const user = await requireAuth();
    const economy = await getEconomyForUser(user.id, user.currency ?? "GHS");
    return ok(economy);
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    return toErrorResponse(err);
  }
}
