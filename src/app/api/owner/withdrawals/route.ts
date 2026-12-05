import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2, toDecimal } from "@/lib/money";
import { clampWinnings } from "@/lib/win-logic";
import { AuthError } from "@/lib/errors";

/**
 * GET /api/owner/withdrawals — player withdrawals awaiting the owner's
 * second approval (status admin_approved, newest first). Owner only.
 * These are PLAYER cash withdrawals (>= GH₵ 500, first approved by an
 * admin) — not commission payout requests (see /api/owner/payout-requests).
 *
 * POST — finalize / reject. Owner only.
 *   finalize: admin_approved -> approved AND debits User.cashBalance by
 *     the amount in the same transaction (same debit-on-approval
 *     semantics as the admin route's small-amount path — the admin step
 *     debited nothing, so the debit happens here, exactly once).
 *   reject:   admin_approved -> rejected (reason required). Nothing was
 *     ever debited for this withdrawal, so there is no ledger reversal
 *     to make — the ledger shows 0 for non-approved rows.
 * Every decision writes an AuditLog row.
 */
export async function GET() {
  try {
    await requireRole("owner");
    const rows = await prisma.withdrawal.findMany({
      where: { status: "admin_approved" },
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { user: { select: { id: true, name: true, email: true, phone: true } } },
    });
    return ok({
      withdrawals: rows.map((w) => ({
        id: w.id, amount: dec(w.amount), method: w.method, status: w.status,
        fiatCurrency: w.fiatCurrency, reason: w.reason,
        account: { type: w.accountType, name: w.accountName, detail: w.accountDetail },
        user: w.user, createdAt: w.createdAt.toISOString(), decidedAt: w.decidedAt?.toISOString() ?? null,
      })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireRole("owner");
    const body = await readJson<{ id?: string; action?: string; reason?: string }>(req);
    if (!body?.id || !body?.action) return fail("id and action are required", 400);
    if (!["finalize", "reject"].includes(body.action)) return fail('action must be "finalize" or "reject"', 400);
    const w = await prisma.withdrawal.findUnique({ where: { id: body.id } });
    if (!w) return fail("Withdrawal not found", 404);
    if (w.status !== "admin_approved") return fail(`Only an admin_approved withdrawal can be finalized or rejected (now ${w.status})`, 409);
    if (body.action === "reject") {
      const reason = (body.reason ?? "").trim();
      if (!reason) return fail("A reason is required to reject", 400);
      await prisma.$transaction([
        prisma.withdrawal.update({ where: { id: w.id }, data: { status: "rejected", decidedBy: user.id, reason, decidedAt: new Date() } }),
        prisma.auditLog.create({ data: { actorId: user.id, action: "withdrawal.reject", targetId: w.id, detail: reason.slice(0, 200) } }),
      ]);
      return ok({ ok: true, status: "rejected" });
    }
    // Finalize: admin_approved -> approved + debit, one transaction.
    // Exactly-once: the status guard above 409s unless admin_approved,
    // so this branch can only run once per withdrawal; the debit is
    // inside the same transaction as the flip. The balance guard is
    // atomic (updateMany with a cashBalance >= amount condition) — a
    // failed guard 400s and leaves the status unchanged.
    const amount = dec(w.amount);
    await prisma.$transaction(async (tx) => {
      const debited = await tx.user.updateMany({
        where: { id: w.userId, cashBalance: { gte: toDecimal(amount) } },
        data: { cashBalance: { decrement: toDecimal(amount) } },
      });
      if (debited.count === 0) {
        throw new AuthError(400, "Insufficient cash balance — the player's balance no longer covers this withdrawal");
      }
      const u = await tx.user.findUnique({ where: { id: w.userId }, select: { cashBalance: true } });
      if (!u) throw new AuthError(404, "Player not found");
      await clampWinnings(tx, w.userId, dec(u.cashBalance));
      await tx.withdrawal.update({
        where: { id: w.id },
        data: { status: "approved", decidedBy: user.id, decidedAt: new Date() },
      });
      await tx.auditLog.create({ data: { actorId: user.id, action: "withdrawal.approve", targetId: w.id, detail: `owner final approval — ${round2(amount).toFixed(2)} debited from balance` } });
    });
    return ok({ ok: true, status: "approved" });
  } catch (err) {
    return toErrorResponse(err);
  }
}
