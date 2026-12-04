import { requireAuth } from "@/lib/auth";
import { ok, toErrorResponse } from "@/lib/http";
import { issueCrashRound } from "@/lib/crash";

/** Issue a provably-fair crash round. Only the hash commitment is
 * returned — never the server seed or the crash point. */
export async function POST() {
  try {
    await requireAuth();
    const round = issueCrashRound();
    return ok({ roundId: round.roundId, hash: round.hash, startsAt: round.startsAt, clientSeed: round.clientSeed, nonce: round.nonce });
  } catch (err) {
    return toErrorResponse(err);
  }
}
