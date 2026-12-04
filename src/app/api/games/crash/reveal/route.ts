import { requireAuth } from "@/lib/auth";
import { fail, ok, toErrorResponse } from "@/lib/http";
import { getCrashRound, isCrashRoundFinished } from "@/lib/crash";

/** Reveal a FINISHED round's server seed so the crash point can be
 * verified. Live rounds get 403 — the point stays hidden until the end. */
export async function GET(req: Request) {
  try {
    await requireAuth();
    const roundId = new URL(req.url).searchParams.get("roundId");
    if (!roundId) return fail("roundId is required");
    const round = getCrashRound(roundId);
    if (!round) return fail("Unknown round", 404);
    if (!isCrashRoundFinished(round)) return fail("Round is still live", 403);
    return ok({ roundId: round.roundId, serverSeed: round.serverSeed, clientSeed: round.clientSeed, nonce: round.nonce, crashPoint: round.crashPoint });
  } catch (err) {
    return toErrorResponse(err);
  }
}
