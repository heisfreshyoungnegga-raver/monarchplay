import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { normalizeCode } from "@/lib/serialize";

/** GET /api/referral/validate?code=MP-DEMO1 (public) — the deposit
 * modal shows the commission sentence, or hides it when null. */
export async function GET(req: Request) {
  try {
    const code = normalizeCode(new URL(req.url).searchParams.get("code") ?? "");
    if (!code) return ok({ valid: false, code: "" });
    const row = await prisma.referralCode.findUnique({
      where: { code },
      select: { code: true, active: true, admin: { select: { name: true, commissionPct: true } } },
    });
    if (!row || !row.active) return ok({ valid: false, code });
    return ok({
      valid: true,
      code: row.code,
      adminName: row.admin.name,
      commissionPct: row.admin.commissionPct != null ? Number(row.admin.commissionPct) : null,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
