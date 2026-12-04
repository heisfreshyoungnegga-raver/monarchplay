import { requireRole } from "@/lib/auth";
import { ok, toErrorResponse } from "@/lib/http";
import { getDashboardStats } from "@/lib/owner-stats";

/** GET /api/owner/dashboard-stats?currency=GHS&from=&to= — KPIs +
 * deltas vs the previous period + charts + activity + topAdmins. */
export async function GET(req: Request) {
  try {
    await requireRole("owner");
    const params = new URL(req.url).searchParams;
    const fiatCurrency = params.get("currency") ?? "GHS";
    const today = new Date().toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const from = params.get("from") ?? weekAgo;
    const to = params.get("to") ?? today;
    return ok(await getDashboardStats(fiatCurrency, from, to));
  } catch (err) {
    return toErrorResponse(err);
  }
}
