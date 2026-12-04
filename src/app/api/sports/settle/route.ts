import { requireRole } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { settleOpenBets } from "@/lib/sports-settle";

/**
 * POST /api/sports/settle — settle open sportsbook bets from real ESPN
 * results (owner/admin). Body: {} settles every open bet (max 200 per
 * call); { betId } settles one. Winnings are credited to cash ONLY
 * inside this path. Response: the settle summary.
 */
export async function POST(req: Request) {
  try {
    await requireRole("owner", "admin");
    const body = await readJson<{ betId?: string }>(req);
    const summary = await settleOpenBets(body?.betId ? { betId: body.betId } : {});
    return ok({ ...summary });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}
