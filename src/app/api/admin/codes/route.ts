import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { normalizeCode, randomCode } from "@/lib/serialize";

/** GET /api/admin/codes — my referral codes. */
export async function GET() {
  try {
    const user = await requireRole("admin", "owner");
    const codes = await prisma.referralCode.findMany({ where: { adminId: user.id }, orderBy: { createdAt: "desc" } });
    return ok({
      codes: codes.map((c) => ({ id: c.id, code: c.code, active: c.active, shareLink: `/register?ref=${c.code}`, createdAt: c.createdAt.toISOString() })),
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

/** POST /api/admin/codes — create a code (auto RG-XXXX when omitted;
 * custom must match RG-[A-Z0-9]{4,12}). */
export async function POST(req: Request) {
  try {
    const user = await requireRole("admin", "owner");
    const body = await readJson<{ code?: string }>(req);
    let code = body?.code ? normalizeCode(body.code) : randomCode();
    if (body?.code && !/^RG-[A-Z0-9]{4,12}$/.test(code)) return fail("Custom code must match RG-[A-Z0-9]{4,12}", 400);
    if (!body?.code) {
      // Avoid a (rare) collision on the auto code.
      for (let i = 0; i < 5; i++) {
        const taken = await prisma.referralCode.findUnique({ where: { code }, select: { id: true } });
        if (!taken) break;
        code = randomCode();
      }
    }
    const created = await prisma.referralCode.create({ data: { code, adminId: user.id, active: true } });
    return ok({ id: created.id, code: created.code, active: created.active, shareLink: `/register?ref=${created.code}`, createdAt: created.createdAt.toISOString() }, 201);
  } catch (err) {
    if (err instanceof Error && err.message.includes("Unique constraint")) return fail("That code already exists", 409);
    return toErrorResponse(err);
  }
}
