import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2, toDecimal } from "@/lib/money";
import { clampWinnings } from "@/lib/win-logic";
import { AuthError } from "@/lib/errors";

const OWNER_THRESHOLD = 500; // GH₵ — above this, the owner must approve second

/**
 * GET /api/admin/withdrawals — my downline's withdrawal queue.
 * POST — decide: approve / reject. Small amounts end at approved;
 * large amounts (>= threshold) go to admin_approved and wait for the
 * owner. DEBIT-ON-APPROVAL (Prince order 2026-12-05): the final
 * approval debits User.cashBalance by the amount in the SAME
 * transaction as the status flip — approval moves the money, the
 * owner/admin then pays it out by hand. admin_approved is NOT final
 * and debits nothing; the owner debits on finalize (see
 * /api/owner/withdrawals). Rejection needs a reason. Every decision
 * writes an AuditLog row.
 */
export async function GET() {
  try {
    const user = await requireRole("admin", "owner");
    const where = user.role === "admin" ? { adminId: user.id } : {};
    const rows = await prisma.withdrawal.findMany({
      where, orderBy: { createdAt: "desc" }, take: 100,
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
    const user = await requireRole("admin", "owner");
    const body = await readJson<{ id?: string; action?: string; reason?: string }>(req);
    if (!body?.id || !body?.action) return fail("id and action are required", 400);
    if (!["approve", "reject"].includes(body.action)) return fail('action must be "approve" or "reject"', 400);
    const w = await prisma.withdrawal.findUnique({ where: { id: body.id } });
    if (!w) return fail("Withdrawal not found", 404);
    if (user.role === "admin" && w.adminId !== user.id) throw new AuthError(403, "That withdrawal is not in your downline");
    if (w.status !== "pending" && w.status !== "admin_approved") return fail(`Withdrawal is already ${w.status}`, 409);
    if (body.action === "reject") {
      const reason = (body.reason ?? "").trim();
      if (!reason) return fail("A reason is required to reject", 400);
      await prisma.$transaction([
        prisma.withdrawal.update({ where: { id: w.id }, data: { status: "rejected", decidedBy: user.id, reason, decidedAt: new Date() } }),
        prisma.auditLog.create({ data: { actorId: user.id, action: "withdrawal.reject", targetId: w.id, detail: reason.slice(0, 200) } }),
      ]);
      return ok({ ok: true, status: "rejected" });
    }
    // Approve: small amounts finish here; large ones need the owner.
    // DEBIT-ON-APPROVAL semantics (W1): cashBalance is debited EXACTLY
    // ONCE, only on the transition into "approved", in the same
    // transaction as the status flip. admin_approved debits nothing.
    // Exactly-once is enforced two ways: the status guard above 409s
    // unless the row is pending/admin_approved, so this branch can only
    // run once per withdrawal; and the debit + flip are one transaction,
    // so a failure rolls both back together. The ledger (src/lib/ledger.ts)
    // already shows -amount only for approved rows and 0 for
    // pending/admin_approved, and the request route debits nothing — so
    // no ledger row is written here; debit and ledger display agree by
    // construction. The balance guard is atomic (updateMany with a
    // cashBalance >= amount condition), so concurrent approvals of
    // OTHER withdrawals for the same player cannot push the balance
    // negative; a failed guard 400s and leaves the status unchanged.
    const large = dec(w.amount) >= OWNER_THRESHOLD;
    const next = large ? "admin_approved" : "approved";
    if (next === "approved") {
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
        // Keep the WinWallet invariant (0 <= winnings <= cashBalance)
        // after the debit, like every other cash debit path.
        await clampWinnings(tx, w.userId, dec(u.cashBalance));
        await tx.withdrawal.update({
          where: { id: w.id },
          data: { status: "approved", adminApprovedAt: new Date(), decidedBy: user.id, decidedAt: new Date() },
        });
        await tx.auditLog.create({ data: { actorId: user.id, action: "withdrawal.approve", targetId: w.id, detail: `approved — ${round2(amount).toFixed(2)} debited from balance` } });
      });
      return ok({ ok: true, status: next, needsOwner: false });
    }
    await prisma.$transaction([
      prisma.withdrawal.update({
        where: { id: w.id },
        data: { status: "admin_approved", adminApprovedAt: new Date(), decidedBy: user.id },
      }),
      prisma.auditLog.create({ data: { actorId: user.id, action: "withdrawal.approve", targetId: w.id, detail: "admin approval — awaiting owner" } }),
    ]);
    return ok({ ok: true, status: next, needsOwner: large });
  } catch (err) {
    return toErrorResponse(err);
  }
}
