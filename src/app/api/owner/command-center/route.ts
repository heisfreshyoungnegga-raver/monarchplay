import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { ok, toErrorResponse } from "@/lib/http";
import { dec, round2 } from "@/lib/money";
import { getDashboardStats } from "@/lib/owner-stats";

/**
 * GET /api/owner/command-center?currency=GHS&from=&to= — everything
 * dashboard-stats returns for the range, PLUS the alert strip and
 * pending counts. Alerts are computed live from current state.
 */
export async function GET(req: Request) {
  try {
    await requireRole("owner");
    const params = new URL(req.url).searchParams;
    const fiatCurrency = params.get("currency") ?? "GHS";
    const today = new Date().toISOString().slice(0, 10);
    const weekAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const from = params.get("from") ?? weekAgo;
    const to = params.get("to") ?? today;
    const stats = await getDashboardStats(fiatCurrency, from, to);

    const [withdrawalsPending, withdrawalsAwaitingOwner, kycPending, ticketsOpen, fraudHigh] = await Promise.all([
      prisma.withdrawal.count({ where: { status: "pending", fiatCurrency } }),
      prisma.withdrawal.count({ where: { status: "admin_approved", fiatCurrency } }),
      prisma.kycSubmission.count({ where: { status: "pending" } }),
      prisma.ticket.count({ where: { status: "open" } }),
      prisma.withdrawal.count({ where: { status: "pending", fiatCurrency, amount: { gt: 500 } } }),
    ]);
    const payoutsDue = await prisma.depositEvent.aggregate({ where: { fiatCurrency }, _sum: { commission: true } });
    const payoutsPaid = await prisma.commissionPayout.aggregate({ where: { fiatCurrency }, _sum: { amount: true } });
    const payoutsDueAmount = round2(Math.max(0, dec(payoutsDue._sum.commission) - dec(payoutsPaid._sum.amount)));

    const alerts: { id: string; severity: "high" | "medium"; label: string; href: string }[] = [];
    let gateway = "demo";
    try {
      const settings = await prisma.gatewaySettings.findUnique({ where: { id: "global" } });
      if (settings) gateway = settings.ghMomoGateway;
    } catch { /* demo */ }
    if (gateway === "demo") {
      alerts.push({ id: "gateway-demo", severity: "medium", label: "Ghana MoMo is on the demo cashier — no live payments yet.", href: "/owner" });
    }
    if (withdrawalsAwaitingOwner > 0) {
      alerts.push({ id: "withdrawals-owner", severity: "high", label: `${withdrawalsAwaitingOwner} large withdrawal(s) await your second approval.`, href: "/owner" });
    }
    if (kycPending > 0) {
      alerts.push({ id: "kyc-pending", severity: "medium", label: `${kycPending} KYC submission(s) pending review.`, href: "/owner" });
    }
    return ok({
      ...stats,
      alerts,
      pending: {
        withdrawalsPending,
        withdrawalsAwaitingOwner,
        withdrawalsOverThreshold: fraudHigh,
        payoutsDueAdmins: 0,
        payoutsDueAmount,
        kycPending,
        ticketsOpen,
        fraudHigh: 0,
        fraudMedium: 0,
        anomaliesHigh: 0,
        anomaliesMedium: 0,
      },
    });
  } catch (err) {
    return toErrorResponse(err);
  }
}
