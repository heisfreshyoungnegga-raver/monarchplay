import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { normalizeCode, randomCode } from "@/lib/serialize";

/**
 * POST /api/owner/admins/:id/codes — generate a referral code FOR an
 * admin. Owner only. Needed since the admin portal (Prince order
 * 2026-12-05) no longer has a Codes tab: an admin earns commission
 * only through their referral code, so the owner issues codes for
 * them. Body { code?: string } — auto RG-XXXX when omitted, custom
 * must match RG-[A-Z0-9]{4,12}.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("owner");
    const { id } = await ctx.params;
    const admin = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!admin || admin.role !== "admin") return fail("Admin not found", 404);
    const body = await readJson<{ code?: string }>(req);
    let code = body?.code ? normalizeCode(body.code) : randomCode();
    if (body?.code && !/^RG-[A-Z0-9]{4,12}$/.test(code)) return fail("Custom code must match RG-[A-Z0-9]{4,12}", 400);
    if (!body?.code) {
      for (let i = 0; i < 5; i++) {
        const taken = await prisma.referralCode.findUnique({ where: { code }, select: { id: true } });
        if (!taken) break;
        code = randomCode();
      }
    }
    const created = await prisma.referralCode.create({ data: { code, adminId: id, active: true } });
    return ok({ id: created.id, code: created.code, active: created.active, shareLink: `/register?ref=${created.code}`, createdAt: created.createdAt.toISOString() }, 201);
  } catch (err) {
    if (err instanceof Error && err.message.includes("Unique constraint")) return fail("That code already exists", 409);
    return toErrorResponse(err);
  }
}
