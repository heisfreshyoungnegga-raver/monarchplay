import { prisma } from "./prisma";

/**
 * An admin's downline: players they referred, plus (one level) the
 * downlines of their child admins (P1 Batch 4 O24 hierarchy). The owner
 * sees everyone — pass null adminId for the global scope.
 */
export async function downlineUserIds(adminId: string | null): Promise<string[] | null> {
  if (adminId === null) return null; // global scope
  const direct = await prisma.user.findMany({ where: { referredByAdminId: adminId }, select: { id: true } });
  const children = await prisma.user.findMany({ where: { parentAdminId: adminId }, select: { id: true } });
  const ids = new Set(direct.map((u) => u.id));
  for (const child of children) {
    const sub = await prisma.user.findMany({ where: { referredByAdminId: child.id }, select: { id: true } });
    for (const u of sub) ids.add(u.id);
  }
  return [...ids];
}

/** Start/end of a UTC day as Dates, for createdAt ranges. */
export function dayRange(dateStr: string): { start: Date; end: Date } {
  const start = new Date(`${dateStr}T00:00:00.000Z`);
  const end = new Date(`${dateStr}T23:59:59.999Z`);
  return { start, end };
}
