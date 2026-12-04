import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { publicUser } from "@/lib/serialize";
import { round2 } from "@/lib/money";

/**
 * PATCH /api/owner/admins/:id — set commissionPct (0–100, or null)
 * and/or active. Changing commissionPct affects FUTURE deposits only
 * (frozen pctInForce). Deactivating also kills the admin's sessions.
 */
export async function PATCH(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await requireRole("owner");
    const { id } = await ctx.params;
    const body = await readJson<{ commissionPct?: number | null; active?: boolean }>(_req);
    if (!body) return fail("Invalid JSON body");
    const admin = await prisma.user.findUnique({ where: { id }, select: { id: true, role: true } });
    if (!admin || admin.role !== "admin") return fail("Admin not found", 404);
    const data: { commissionPct?: number | null; active?: boolean; sessionVersion?: { increment: number } } = {};
    if (body.commissionPct !== undefined) {
      if (body.commissionPct === null) data.commissionPct = null;
      else {
        const pct = Number(body.commissionPct);
        if (!Number.isFinite(pct) || pct < 0 || pct > 100) return fail("commissionPct must be 0–100", 400);
        data.commissionPct = round2(pct);
      }
    }
    if (body.active !== undefined) {
      data.active = !!body.active;
      if (!body.active) data.sessionVersion = { increment: 1 };
    }
    if (Object.keys(data).length === 0) return fail("Nothing to update", 400);
    const updated = await prisma.user.update({ where: { id }, data });
    return ok({ admin: publicUser(updated) });
  } catch (err) {
    return toErrorResponse(err);
  }
}
