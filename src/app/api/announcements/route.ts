import { prisma } from "@/lib/prisma";
import { ok } from "@/lib/http";

/** Active announcements, newest first. Empty DB → empty list. */
export async function GET() {
  try {
    const rows = await prisma.announcement.findMany({ where: { active: true }, orderBy: { createdAt: "desc" }, take: 10 });
    return ok({ announcements: rows.map((r) => ({ id: r.id, title: r.title, body: r.body, audience: r.audience })) });
  } catch {
    return ok({ announcements: [] });
  }
}
