import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec, round2, todayStr } from "@/lib/money";

/**
 * GET /api/owner/payouts?day=&currency=&adminId= — owed per admin per
 * day (RECOMPUTED from the ledger, never stored), paid = sum of
 * CommissionPayout rows covering the day, PAID when paid >= owed.
 * REJECTED is a zero-amount marker row. POST records a payout
 * (action "paid") or a rejection marker (action "rejected", optional
 * reason ≤ 200 chars).
 */
export async function GET(req: Request) {
  try {
    await requireRole("owner");
    const params = new URL(req.url).searchParams;
    const day = params.get("day") ?? todayStr();
    const fiatCurrency = params.get("currency") ?? "GHS";
    const adminId = params.get("adminId") ?? undefined;
    const from = params.get("from") ?? `${day.slice(0, 7)}-01`;
    const to = params.get("to") ?? day;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return fail("day must be YYYY-MM-DD", 400);
    const start = new Date(`${day}T00:00:00.000Z`);
    const end = new Date(`${day}T23:59:59.999Z`);
    const deposits = await prisma.depositEvent.findMany({
      where: { fiatCurrency, createdAt: { gte: start, lte: end }, adminId: adminId ?? { not: null } },
      include: { admin: { select: { id: true, name: true, email: true } } },
    });
    const byAdmin = new Map<string, { admin: { id: string; name: string; email: string | null }; owed: number; deposits: number }>();
    for (const d of deposits) {
      if (!d.admin) continue;
      const e = byAdmin.get(d.admin.id) ?? { admin: d.admin, owed: 0, deposits: 0 };
      e.owed = round2(e.owed + dec(d.commission));
      e.deposits++;
      byAdmin.set(d.admin.id, e);
    }
    const paidRows = await prisma.commissionPayout.findMany({
      where: { fiatCurrency, periodFrom: { lte: day }, periodTo: { gte: day }, ...(adminId ? { adminId } : {}) },
    });
    const paidByAdmin = new Map<string, number>();
    for (const p of paidRows) paidByAdmin.set(p.adminId, round2((paidByAdmin.get(p.adminId) ?? 0) + dec(p.amount)));
    const people = [...byAdmin.values()].map((e) => {
      const paid = paidByAdmin.get(e.admin.id) ?? 0;
      return { admin: e.admin, owed: e.owed, paid, balance: round2(e.owed - paid), status: paid >= e.owed && e.owed > 0 ? "PAID" : e.owed > 0 ? "OWED" : "NONE", deposits: e.deposits };
    });
    // 14-day strip + calendar window.
    const days: { date: string; owed: number; paid: number; people: number; allPaid: boolean; hasOwed: boolean }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const s = new Date(`${d}T00:00:00.000Z`);
      const e2 = new Date(`${d}T23:59:59.999Z`);
      const owedAgg = await prisma.depositEvent.aggregate({ where: { fiatCurrency, createdAt: { gte: s, lte: e2 }, adminId: { not: null } }, _sum: { commission: true }, _count: { _all: true } });
      const paidAgg = await prisma.commissionPayout.aggregate({ where: { fiatCurrency, periodFrom: { lte: d }, periodTo: { gte: d } }, _sum: { amount: true } });
      const owed = dec(owedAgg._sum.commission);
      const paid = dec(paidAgg._sum.amount);
      days.push({ date: d, owed: round2(owed), paid: round2(paid), people: owedAgg._count._all, allPaid: owed > 0 && paid >= owed, hasOwed: owed > 0 });
    }
    const history = adminId
      ? (await prisma.commissionPayout.findMany({ where: { adminId, fiatCurrency }, orderBy: { createdAt: "desc" }, take: 30 })).map((p) => ({
          id: p.id, amount: dec(p.amount), method: p.method, reference: p.reference,
          periodFrom: p.periodFrom, periodTo: p.periodTo, createdAt: p.createdAt.toISOString(),
        }))
      : undefined;
    return ok({
      day, currency: fiatCurrency, from, to, people,
      totals: {
        owed: round2(people.reduce((s, p) => s + p.owed, 0)),
        paid: round2(people.reduce((s, p) => s + p.paid, 0)),
        people: people.length,
      },
      days,
      calendar: { from, to, days },
      ...(history ? { history } : {}),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireRole("owner");
    const body = await readJson<{ day?: string; adminId?: string; action?: string; currency?: string; amount?: number; method?: string; reference?: string; reason?: string }>(req);
    if (!body) return fail("Invalid JSON body");
    const day = body.day ?? todayStr();
    const adminId = body.adminId;
    const action = body.action;
    const fiatCurrency = body.currency ?? "GHS";
    if (!adminId || !action) return fail("adminId and action are required", 400);
    if (!["paid", "rejected"].includes(action)) return fail('action must be "paid" or "rejected"', 400);
    const admin = await prisma.user.findUnique({ where: { id: adminId }, select: { id: true, role: true } });
    if (!admin || admin.role !== "admin") return fail("Admin not found", 404);
    if (action === "rejected") {
      const reason = (body.reason ?? "").trim().slice(0, 200);
      await prisma.$transaction([
        prisma.commissionPayout.create({ data: { adminId, amount: 0, method: "rejected", fiatCurrency, reference: reason || "rejected", periodFrom: day, periodTo: day, createdBy: user.id } }),
        prisma.auditLog.create({ data: { actorId: user.id, action: "commission.payout-rejected", targetId: adminId, detail: reason || `payout for ${day} rejected` } }),
      ]);
      return ok({ ok: true, action: "rejected", day, adminId });
    }
    const amount = Number(body.amount);
    if (!Number.isFinite(amount) || amount <= 0) return fail("amount must be > 0", 400);
    const method = (body.method ?? "").trim() || "MTN";
    const created = await prisma.$transaction(async (tx) => {
      const row = await tx.commissionPayout.create({
        data: { adminId, amount: round2(amount), method, fiatCurrency, reference: (body.reference ?? "").trim() || null, periodFrom: day, periodTo: day, createdBy: user.id },
      });
      await tx.auditLog.create({ data: { actorId: user.id, action: "commission.payout", targetId: adminId, detail: `GH₵ ${round2(amount).toFixed(2)} for ${day} via ${method}` } });
      return row;
    });
    return ok({ ok: true, action: "paid", payout: { id: created.id, amount: dec(created.amount), method: created.method, reference: created.reference, day } }, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
}
