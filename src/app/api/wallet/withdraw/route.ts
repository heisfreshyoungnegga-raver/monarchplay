import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";
import { rateLimit } from "@/lib/rate-limit";

/** Request a withdrawal — request only. No money moves here: the debit
 * happens on admin approval, never at request time. */
export async function POST(req: Request) {
  try {
    const user = await requireAuth();
    if (!rateLimit(`withdraw:${user.id}`, 5, 60_000)) return fail("Too many attempts — try again in a minute", 429);
    const body = await readJson<{ amount?: number; method?: string }>(req);
    if (!body) return fail("Invalid JSON body");
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) return fail("Amount must be > 0");
    const me = await prisma.user.findUnique({ where: { id: user.id } });
    if (!me) return fail("Account not found", 404);
    if (dec(me.cashBalance) < amount) return fail("Insufficient cash balance", 400);
    const row = await prisma.withdrawal.create({
      data: { userId: user.id, adminId: me.referredByAdminId ?? null, amount: round2(amount), method: body.method ?? "MTN", fiatCurrency: me.currency ?? "GHS", status: "pending" },
    });
    return ok({ withdrawal: { id: row.id, amount: dec(row.amount), method: row.method, status: row.status, createdAt: row.createdAt.toISOString() } }, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
}
