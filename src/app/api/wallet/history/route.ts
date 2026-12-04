import { requireAuth } from "@/lib/auth";
import { ok, toErrorResponse } from "@/lib/http";
import { getLedger } from "@/lib/ledger";

/** My transaction ledger — real rows only, newest first. */
export async function GET() {
  try {
    const user = await requireAuth();
    const rows = await getLedger({ userId: user.id, limit: 50 });
    return ok({ rows });
  } catch (err) {
    return toErrorResponse(err);
  }
}
