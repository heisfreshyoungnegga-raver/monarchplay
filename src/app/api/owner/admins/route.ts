import bcrypt from "bcryptjs";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { round2 } from "@/lib/money";
import { normalizeEmail, publicUser } from "@/lib/serialize";
import { legacyCommissionAllTime } from "@/lib/commission";

/** GET /api/owner/admins — every admin with codes, referral count,
 * coins given and all-time commission. POST — create an admin
 * (commissionPct 0–100, optional). */
export async function GET() {
  try {
    await requireRole("owner");
    const admins = await prisma.user.findMany({ where: { role: "admin" }, orderBy: { createdAt: "desc" } });
    const out = await Promise.all(admins.map(async (a) => {
      const [codes, referralCount, redemptions, commissionAllTime] = await Promise.all([
        prisma.referralCode.findMany({ where: { adminId: a.id }, select: { id: true, code: true, active: true } }),
        prisma.user.count({ where: { referredByAdminId: a.id } }),
        prisma.redemption.count({ where: { code: { adminId: a.id } } }),
        legacyCommissionAllTime(a.id),
      ]);
      return {
        ...publicUser(a),
        codes,
        referralCount,
        coinsGiven: redemptions * 5,
        commissionAllTime,
      };
    }));
    return ok({ admins: out });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireRole("owner");
    const body = await readJson<{ name?: string; email?: string; password?: string; commissionPct?: number | null }>(req);
    if (!body) return fail("Invalid JSON body");
    const name = (body.name ?? "").trim();
    const email = normalizeEmail(body.email ?? "");
    const password = body.password ?? "";
    if (!name) return fail("Name is required", 400);
    if (!email) return fail("Enter a valid email address", 400);
    if (password.length < 6) return fail("Password must be at least 6 characters", 400);
    let pct: number | null = null;
    if (body.commissionPct !== undefined && body.commissionPct !== null) {
      pct = Number(body.commissionPct);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) return fail("commissionPct must be 0–100", 400);
    }
    const existing = await prisma.user.findUnique({ where: { email }, select: { id: true } });
    if (existing) return fail("An account with this email already exists", 409);
    const created = await prisma.user.create({
      data: {
        name, email, passwordHash: await bcrypt.hash(password, 10), role: "admin",
        country: "GH", currency: "GHS", cashBalance: 0, simBalance: 1000, coins: 5,
        commissionPct: pct != null ? round2(pct) : null,
      },
    });
    return ok({ admin: publicUser(created) }, 201);
  } catch (err) {
    return toErrorResponse(err);
  }
}
