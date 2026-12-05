import { timingSafeEqual } from "crypto";
import { requireRole } from "@/lib/auth";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { AuthError } from "@/lib/errors";
import { settleOpenBets } from "@/lib/sports-settle";

export const dynamic = "force-dynamic";

/**
 * POST /api/sports/settle — settle open sportsbook bets from real ESPN
 * results (owner/admin). Body: {} settles every open bet (max 200 per
 * call); { betId } settles one. Winnings are credited to cash ONLY
 * inside this path. Response: the settle summary.
 *
 * GET — the Vercel cron entry point (Vercel crons issue GET, see
 * vercel.json). Cron-only: it accepts ONLY the CRON_SECRET bearer, no
 * session, and settles every open bet.
 *
 * CRON AUTH: Vercel sends `Authorization: Bearer <CRON_SECRET>` on
 * cron calls when the CRON_SECRET env var is set on the project — the
 * coordinator must set it. Session auth for human callers is unchanged;
 * the bearer is an ADDITIONAL path, never a replacement.
 */

/** True when the request carries the Vercel cron bearer. Timing-safe
 * compare; false when CRON_SECRET is unset (cron auth then never passes). */
function isCronCall(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = req.headers.get("authorization") ?? "";
  if (!header.startsWith("Bearer ")) return false;
  const a = Buffer.from(header.slice("Bearer ".length));
  const b = Buffer.from(secret);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  try {
    // A cron caller carries no user session — the bearer is its auth.
    if (!isCronCall(req)) await requireRole("owner", "admin");
    const body = await readJson<{ betId?: string }>(req);
    const summary = await settleOpenBets(body?.betId ? { betId: body.betId } : {});
    return ok({ ...summary });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}

export async function GET(req: Request) {
  try {
    if (!isCronCall(req)) throw new AuthError(401, "Cron only — a valid CRON_SECRET bearer is required");
    const summary = await settleOpenBets({});
    return ok({ ...summary });
  } catch (err) {
    if (err instanceof AuthError) return toErrorResponse(err);
    if (err instanceof Error) return fail(err.message, 400);
    return toErrorResponse(err);
  }
}
