import { Prisma } from "@prisma/client";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { fail, ok, readJson, toErrorResponse } from "@/lib/http";
import { dec } from "@/lib/money";

/**
 * GET /api/owner/platform-settings — the single settings row.
 * POST — update site name, support contact, global kill switch,
 * maintenance mode, min deposit/stake, conversion rate. Every write
 * is audit-logged.
 */
export async function GET() {
  try {
    await requireRole("owner");
    const s = await prisma.platformSettings.findUnique({ where: { id: "global" } });
    if (!s) return ok({ globalKill: false, cashMinDeposit: 1, cashMinStake: 1, coinMinStake: 1, conversionRate: 5, coinsWithdrawable: false, siteName: "MonarchPlay", supportContact: "", maintenanceMode: false });
    return ok({
      globalKill: s.globalKill, cashMinDeposit: dec(s.cashMinDeposit), cashMinStake: dec(s.cashMinStake),
      coinMinStake: s.coinMinStake, conversionRate: dec(s.conversionRate), coinsWithdrawable: s.coinsWithdrawable,
      siteName: s.siteName, supportContact: s.supportContact, maintenanceMode: s.maintenanceMode,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireRole("owner");
    const body = await readJson<{
      globalKill?: boolean; cashMinDeposit?: number; cashMinStake?: number; coinMinStake?: number;
      conversionRate?: number; coinsWithdrawable?: boolean; siteName?: string; supportContact?: string; maintenanceMode?: boolean;
    }>(req);
    if (!body) return fail("Invalid JSON body");
    const data: Record<string, unknown> = {};
    for (const key of ["globalKill", "coinsWithdrawable", "maintenanceMode"] as const) if (body[key] !== undefined) data[key] = !!body[key];
    for (const key of ["cashMinDeposit", "cashMinStake", "conversionRate"] as const) {
      if (body[key] !== undefined) {
        const v = Number(body[key]);
        if (!Number.isFinite(v) || v < 0) return fail(`${key} must be >= 0`, 400);
        data[key] = v;
      }
    }
    if (body.coinMinStake !== undefined) {
      const v = Number(body.coinMinStake);
      if (!Number.isInteger(v) || v < 1) return fail("coinMinStake must be an integer >= 1", 400);
      data.coinMinStake = v;
    }
    if (body.siteName !== undefined) data.siteName = body.siteName.trim() || "MonarchPlay";
    if (body.supportContact !== undefined) data.supportContact = body.supportContact.trim();
    if (Object.keys(data).length === 0) return fail("Nothing to update", 400);
    const updated = await prisma.platformSettings.upsert({ where: { id: "global" }, create: { id: "global", ...data } as Prisma.PlatformSettingsCreateInput, update: data as Prisma.PlatformSettingsUpdateInput });
    await prisma.auditLog.create({ data: { actorId: user.id, action: "platform.settings", detail: JSON.stringify(Object.keys(data)).slice(0, 300) } });
    return ok({
      globalKill: updated.globalKill, cashMinDeposit: dec(updated.cashMinDeposit), cashMinStake: dec(updated.cashMinStake),
      coinMinStake: updated.coinMinStake, conversionRate: dec(updated.conversionRate), coinsWithdrawable: updated.coinsWithdrawable,
      siteName: updated.siteName, supportContact: updated.supportContact, maintenanceMode: updated.maintenanceMode,
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
