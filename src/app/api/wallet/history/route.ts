import { requireAuth } from "@/lib/auth";
import { ok, toErrorResponse } from "@/lib/http";
import { getLedger } from "@/lib/ledger";

/**
 * My transaction ledger — real rows only, newest first.
 * Returns BOTH shapes the UI reads (the wallet page reads `rows`, the
 * account page reads `items` — same rows, account shape):
 *   rows:  [{ id, type, userId, userName, amount, currency, detail, createdAt, wallet, direction }]
 *   items: [{ id, kind, amount (abs), wallet, direction, method, createdAt }]
 */
export async function GET() {
  try {
    const user = await requireAuth();
    const rows = await getLedger({ userId: user.id, limit: 50 });
    const items = rows.map((r) => ({
      id: r.id,
      kind: r.type,
      amount: Math.abs(r.amount),
      wallet: r.wallet,
      direction: r.direction,
      method: r.detail,
      createdAt: r.createdAt,
    }));
    return ok({ rows, items });
  } catch (err) {
    return toErrorResponse(err);
  }
}
