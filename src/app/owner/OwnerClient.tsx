"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { fetchMatches, type SportsMatch } from "@/components/sports/api";

interface Stats { deposits: number; paidOut: number; gamePayouts: number; ggrCash: number; netPosition: number; users: number; activeUsers: number; deltas?: { deposits: number; paidOut: number } }
interface AdminRow { id: string; name: string; email: string; commissionPct: number | null; active: boolean; referralCount?: number; downlineCount?: number; commissionAllTime?: number; codes?: { id: string; code: string; active: boolean }[] }
interface GameRow { slug: string; name: string; maxMultiplier: number; visible: boolean; killed: boolean; winChancePct: number | null; playGated: boolean }
interface PayoutRequest { id: string; admin: { id: string; name: string; email: string | null }; amount: number; method: string; network: string | null; phoneNumber: string | null; accountName: string | null; accountNumber: string | null; status: string; reason: string | null; reference: string | null; createdAt: string; decidedAt: string | null; paidAt: string | null }
interface PerAdminPayout { admin: { id: string; name: string; email: string | null; commissionPct: number | null; active: boolean }; earned: number; paid: number; requested: number; available: number; pendingCount: number; pendingAmount: number }
interface OwnerWithdrawal { id: string; amount: number; method: string; status: string; fiatCurrency: string; createdAt: string; user: { id: string; name: string; email: string | null; phone: string | null }; account: { type: string | null; name: string | null; detail: string | null } }

type Tab = "dashboard" | "games" | "admins" | "dials" | "analytics" | "sports" | "payouts";

const TAB_LABELS: Record<Tab, string> = {
  dashboard: "Dashboard",
  games: "Games",
  admins: "Admins",
  dials: "Dials",
  analytics: "Analytics",
  sports: "Sports",
  payouts: "Payouts",
};

/**
 * Owner — Royale Gold look: stat strip as equal cells with hairline dividers
 * (featured-card style), underline tabs, tables keep `.mp-table` with
 * 11px caps header labels. All logic unchanged.
 */
export default function OwnerClient() {
  const [tab, setTab] = useState<Tab>("dashboard");
  const [stats, setStats] = useState<Stats | null>(null);
  const [games, setGames] = useState<GameRow[]>([]);
  const [admins, setAdmins] = useState<AdminRow[]>([]);
  const [msg, setMsg] = useState("");
  const [newAdmin, setNewAdmin] = useState({ name: "", email: "", password: "", commissionPct: "" });
  const [winRate, setWinRate] = useState("");
  const [fixedDep, setFixedDep] = useState("");
  const [kill, setKill] = useState(false);
  const [maintenance, setMaintenance] = useState(false);
  const [liveMatches, setLiveMatches] = useState<SportsMatch[]>([]);
  const [upcomingMatches, setUpcomingMatches] = useState<SportsMatch[]>([]);
  const [sportsLoaded, setSportsLoaded] = useState(false);
  const [payoutRequests, setPayoutRequests] = useState<PayoutRequest[]>([]);
  const [perAdminPayouts, setPerAdminPayouts] = useState<PerAdminPayout[]>([]);
  const [payoutTotals, setPayoutTotals] = useState<{ pending: { count: number; amount: number }; approved: { count: number; amount: number }; paid: { count: number; amount: number } } | null>(null);
  const [ownerWithdrawals, setOwnerWithdrawals] = useState<OwnerWithdrawal[]>([]);
  const [settleMsg, setSettleMsg] = useState("");
  const [settling, setSettling] = useState(false);

  useEffect(() => {
    fetch("/api/owner/dashboard-stats").then((r) => r.json()).then(setStats).catch(() => {});
    fetch("/api/owner/platform-settings").then((r) => r.json()).then((d) => { setKill(!!d.globalKill); setMaintenance(!!d.maintenance); }).catch(() => {});
  }, []);

  useEffect(() => {
    if (tab === "games") fetch("/api/owner/games").then((r) => r.json()).then((d) => setGames(d.games ?? []));
    if (tab === "admins") fetch("/api/owner/admins").then((r) => r.json()).then((d) => setAdmins(d.admins ?? []));
    if (tab === "payouts") { fetch("/api/owner/payout-requests").then((r) => r.json()).then((d) => { setPayoutRequests(d.requests ?? []); setPerAdminPayouts(d.perAdmin ?? []); setPayoutTotals(d.totals ?? null); }).catch(() => {}); fetch("/api/owner/withdrawals").then((r) => r.json()).then((d) => setOwnerWithdrawals(d.withdrawals ?? [])).catch(() => {}); }
    if (tab === "sports") {
      Promise.all([fetchMatches("live"), fetchMatches("upcoming")]).then(([l, u]) => {
        setLiveMatches(l);
        setUpcomingMatches(u);
        setSportsLoaded(true);
      }).catch(() => setSportsLoaded(true));
    }
  }, [tab]);

  async function createAdmin() {
    const res = await fetch("/api/owner/admins", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...newAdmin, commissionPct: newAdmin.commissionPct ? Number(newAdmin.commissionPct) : undefined }) });
    const d = await res.json();
    if (res.ok) { setAdmins((a) => [d.admin, ...a]); setNewAdmin({ name: "", email: "", password: "", commissionPct: "" }); setMsg(`Admin ${d.admin.name} created.`); }
    else setMsg(d.error ?? "Could not create admin.");
  }

  /** Generate a referral code FOR an admin (admins no longer have a
   * Codes tab — the owner issues codes for them). */
  async function createCodeForAdmin(adminId: string, adminName: string) {
    const res = await fetch(`/api/owner/admins/${adminId}/codes`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
    const d = await res.json();
    if (res.ok) {
      setAdmins((a) => a.map((x) => (x.id === adminId ? { ...x, codes: [...(x.codes ?? []), { id: d.id, code: d.code, active: d.active }] } : x)));
      setMsg(`New referral code for ${adminName}: ${d.code}`);
    } else setMsg(d.error ?? "Could not create a code.");
  }

  async function toggleGame(slug: string, patch: Partial<GameRow>) {
    const res = await fetch(`/api/owner/games/${slug}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(patch) });
    const d = await res.json();
    if (res.ok) { setGames((g) => g.map((x) => x.slug === slug ? { ...x, ...patch } : x)); setMsg(`${slug} updated.`); }
    else setMsg(d.error ?? "Could not update the game.");
  }

  async function saveDial(kind: "win-rate" | "fixed-deposit") {
    const url = kind === "win-rate" ? "/api/owner/win-rate" : "/api/owner/fixed-deposit";
    const body = kind === "win-rate" ? { currency: "GHS", ratePct: Number(winRate) } : { currency: "GHS", amount: fixedDep ? Number(fixedDep) : null };
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const d = await res.json();
    setMsg(res.ok ? "Dial saved." : (d.error ?? "Could not save."));
  }

  async function savePlatform() {
    const res = await fetch("/api/owner/platform-settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ globalKill: kill, maintenance }) });
    const d = await res.json();
    setMsg(res.ok ? "Platform settings saved." : (d.error ?? "Could not save."));
  }

  /** Decide an admin payout request. Approve moves NO money — the owner
   * pays by hand (manual MoMo) and then marks it paid. */
  async function decidePayout(id: string, action: "approve" | "reject" | "paid") {
    let reason: string | undefined;
    let reference: string | undefined;
    if (action === "reject") {
      reason = prompt("Rejection reason (shown to the admin):") ?? "";
      if (!reason.trim()) return;
    }
    if (action === "paid") {
      reference = prompt("MoMo reference for this payment (optional — leave blank if none):") ?? "";
    }
    const res = await fetch("/api/owner/payout-requests", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action, reason, reference }) });
    const d = await res.json();
    if (!res.ok) { setMsg(d.error ?? "Action failed."); return; }
    setMsg(action === "approve" ? "Payout request approved — pay by hand, then mark it paid." : action === "reject" ? "Payout request rejected." : "Payout marked paid.");
    const fresh = await fetch("/api/owner/payout-requests").then((r) => r.json()).catch(() => null);
    if (fresh) { setPayoutRequests(fresh.requests ?? []); setPerAdminPayouts(fresh.perAdmin ?? []); setPayoutTotals(fresh.totals ?? null); }
  }

  /** Decide a large player withdrawal (admin_approved). Finalize debits
   * the player's balance and marks it approved — pay the money out by
   * hand after that. Reject needs a reason; nothing was debited, so
   * there is nothing to reverse. */
  async function decideOwnerWithdrawal(id: string, action: "finalize" | "reject") {
    let reason: string | undefined;
    if (action === "reject") {
      reason = prompt("Rejection reason (shown to the player):") ?? "";
      if (!reason.trim()) return;
    }
    const res = await fetch("/api/owner/withdrawals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action, reason }) });
    const d = await res.json();
    if (!res.ok) { setMsg(d.error ?? "Action failed."); return; }
    setMsg(action === "finalize" ? "Withdrawal finalized — balance debited. Pay it out by hand." : "Withdrawal rejected.");
    setOwnerWithdrawals((w) => w.filter((x) => x.id !== id));
  }

  /** Settle open sportsbook bets now (same endpoint the 5-minute cron calls). */
  async function settleNow() {
    setSettling(true);
    setSettleMsg("");
    try {
      const res = await fetch("/api/sports/settle", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setSettleMsg(d.error ?? "Settle failed."); return; }
      setSettleMsg(`Settled ${d.settled ?? 0} of ${d.checked ?? 0} open bets — ${d.won ?? 0} won, ${d.lost ?? 0} lost, ${d.void ?? 0} void, ${d.stillOpen ?? 0} still open.`);
    } catch {
      setSettleMsg("Could not reach the server. Try again.");
    } finally {
      setSettling(false);
    }
  }

  const statCells: { label: string; value: string; sub?: string; tone?: "win" | "lose" }[] = stats
    ? [
        { label: "Deposits (30d)", value: `GH₵ ${stats.deposits.toFixed(2)}` },
        { label: "Paid out (30d)", value: `GH₵ ${stats.paidOut.toFixed(2)}` },
        { label: "GGR cash", value: `GH₵ ${stats.ggrCash.toFixed(2)}`, tone: stats.ggrCash >= 0 ? "win" : "lose" },
        { label: "Net position", value: `GH₵ ${stats.netPosition.toFixed(2)}` },
        { label: "Players", value: String(stats.users), sub: `${stats.activeUsers} active (30d)` },
      ]
    : [];

  return (
    <main style={{ padding: "24px 16px 96px", maxWidth: 1100, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 4 }}>
        <span
          aria-hidden="true"
          style={{ flex: "none", width: 40, height: 40, borderRadius: 8, background: "var(--accent-soft, rgba(242,194,48,.14))", color: "var(--accent-text, var(--accent, #F2C230))", display: "grid", placeItems: "center" }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-1.8 10.2a1 1 0 0 1-1 .8H5.8a1 1 0 0 1-1-.8L3 8zm3.2 9h11.6l.5-3.2-3.4-2.6L12 15l-2.9-3.8-3.4 2.6.5 3.2z" />
          </svg>
        </span>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em", margin: 0 }}>Owner</h1>
      </div>
      <p style={{ margin: "0 0 18px", color: "var(--text-2, var(--color-muted))" }}>See the whole business. Owner-only.</p>

      {stats && (
        <section className="card apx-card" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", marginBottom: 20 }}>
          {statCells.map((c, i) => (
            <div
              key={c.label}
              style={{
                padding: 14,
                minWidth: 0,
                borderLeft: i === 0 ? "none" : "1px solid var(--border-soft, var(--color-line-soft))",
              }}
            >
              <div className="micro-label">{c.label}</div>
              <strong
                style={{
                  fontSize: 20,
                  fontVariantNumeric: "tabular-nums",
                  display: "block",
                  marginTop: 4,
                  overflowWrap: "anywhere",
                  color: c.tone === "win" ? "var(--win, var(--color-win))" : c.tone === "lose" ? "var(--lose, var(--color-lose))" : "inherit",
                }}
              >
                {c.value}
              </strong>
              {c.sub && <div style={{ fontSize: 12, color: "var(--text-2, var(--color-muted))" }}>{c.sub}</div>}
            </div>
          ))}
        </section>
      )}
      {msg && <p role="status" style={{ color: "var(--gold-text, var(--gold-2, var(--color-gold-2)))", fontSize: 14 }}>{msg}</p>}

      <div className="apx-tabs" role="tablist" aria-label="Owner sections" style={{ display: "flex", gap: 4, marginBottom: 16, borderBottom: "1px solid var(--border-soft, var(--color-line-soft))", overflowX: "auto" }}>
        {(Object.keys(TAB_LABELS) as Tab[]).map((t) => {
          const active = tab === t;
          return (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t)}
              style={{
                flex: "none",
                minHeight: 44,
                padding: "10px 14px",
                border: 0,
                borderBottom: `2px solid ${active ? "var(--accent, #F2C230)" : "transparent"}`,
                background: "transparent",
                color: active ? "var(--accent-text, var(--accent, #F2C230))" : "var(--text-2, var(--color-muted))",
                font: "inherit",
                fontWeight: 800,
                fontSize: 14,
                cursor: "pointer",
              }}
            >
              {TAB_LABELS[t]}
            </button>
          );
        })}
      </div>

      {tab === "dashboard" && (
        <div className="card apx-card" style={{ padding: 18 }}>
          <strong>Command centre</strong>
          <p style={{ margin: "8px 0 0", color: "var(--text-2, var(--color-muted))" }}>The numbers above are the last 30 days, cash only. Games and admins are in their own tabs; the dials tab holds the win-rate and fixed-deposit controls.</p>
        </div>
      )}

      {tab === "games" && (
        <div className="card apx-card" style={{ padding: 4 }}>
          <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Game</th><th>Max ×</th><th>Server draw</th><th>Visible</th><th>Kill</th></tr></thead>
            <tbody>{games.map((g) => (
              <tr key={g.slug}><td><strong>{g.name}</strong><br /><span style={{ color: "var(--text-2, var(--color-muted))", fontSize: 12 }}>{g.slug}{g.winChancePct != null ? ` · win chance ${g.winChancePct}%` : ""}</span></td>
                <td>×{g.maxMultiplier}</td><td>{g.playGated ? "Yes" : "No"}</td>
                <td><button className="btn-ghost" style={{ padding: "6px 12px", minHeight: 44 }} onClick={() => void toggleGame(g.slug, { visible: !g.visible })}>{g.visible ? "Hide" : "Show"}</button></td>
                <td><button className="btn-ghost" style={{ padding: "6px 12px", minHeight: 44, color: g.killed ? "var(--lose, var(--color-lose))" : undefined }} onClick={() => void toggleGame(g.slug, { killed: !g.killed })}>{g.killed ? "Killed" : "Kill"}</button></td></tr>
            ))}</tbody></table>
            {games.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No games loaded.</p>}
          </div>
        </div>
      )}

      {tab === "admins" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <form className="card apx-card" style={{ padding: 16, display: "flex", flexDirection: "column", gap: 10 }} onSubmit={(e) => { e.preventDefault(); void createAdmin(); }}>
            <strong>Create admin</strong>
            <input className="field apx-field" value={newAdmin.name} onChange={(e) => setNewAdmin({ ...newAdmin, name: e.target.value })} placeholder="Name" required aria-label="Admin name" />
            <input className="field apx-field" type="email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} placeholder="Email" required aria-label="Admin email" />
            <input className="field apx-field" type="password" value={newAdmin.password} onChange={(e) => setNewAdmin({ ...newAdmin, password: e.target.value })} placeholder="Password (8+ characters)" required aria-label="Admin password" />
            <input className="field apx-field" inputMode="decimal" value={newAdmin.commissionPct} onChange={(e) => setNewAdmin({ ...newAdmin, commissionPct: e.target.value.replace(/[^0-9.]/g, "") })} placeholder="Commission % (optional — blank = site default)" aria-label="Commission percent" />
            <button className="btn-gold apx-btn-primary" type="submit" style={{ alignSelf: "flex-start" }}>Create admin</button>
          </form>
          <div className="card apx-card" style={{ padding: 4 }}>
            <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Admin</th><th>Commission</th><th>Earned</th><th>Downline</th><th>Referral codes</th><th>Status</th></tr></thead>
              <tbody>{admins.map((a) => (
                <tr key={a.id}><td>{a.name}<br /><span style={{ color: "var(--text-2, var(--color-muted))", fontSize: 12 }}>{a.email}</span></td><td>{a.commissionPct != null ? `${a.commissionPct}%` : "Site default"}</td><td>{a.commissionAllTime != null ? `GH₵ ${a.commissionAllTime.toFixed(2)}` : "—"}</td><td>{a.referralCount ?? a.downlineCount ?? "—"}</td>
                  <td style={{ fontSize: 13 }}>{(a.codes ?? []).map((c) => c.code).join(", ") || "—"} <button className="btn-ghost" style={{ padding: "4px 10px", minHeight: 36, marginLeft: 6 }} onClick={() => void createCodeForAdmin(a.id, a.name)}>New code</button></td>
                  <td>{a.active ? "Active" : "Inactive"}</td></tr>
              ))}</tbody></table>
              {admins.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No admins yet.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "dials" && (
        <div style={{ display: "grid", gap: 16 }}>
          <section className="card apx-card" style={{ padding: 18 }}>
            <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Win rate</h2>
            <p style={{ margin: "0 0 12px", color: "var(--text-2, var(--color-muted))", fontSize: 14 }}>The % of each deposit that becomes winnable cash profit. Players never see this number.</p>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="field apx-field" style={{ maxWidth: 160 }} inputMode="decimal" value={winRate} onChange={(e) => setWinRate(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="e.g. 30" aria-label="Win rate percent" />
              <button className="btn-gold apx-btn-primary" onClick={() => void saveDial("win-rate")}>Save</button>
            </div>
          </section>
          <section className="card apx-card" style={{ padding: 18 }}>
            <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Fixed deposit amount</h2>
            <p style={{ margin: "0 0 12px", color: "var(--text-2, var(--color-muted))", fontSize: 14 }}>When set, every deposit must be exactly this amount. Blank clears it.</p>
            <div style={{ display: "flex", gap: 8 }}>
              <input className="field apx-field" style={{ maxWidth: 160 }} inputMode="decimal" value={fixedDep} onChange={(e) => setFixedDep(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="e.g. 50" aria-label="Fixed deposit amount" />
              <button className="btn-gold apx-btn-primary" onClick={() => void saveDial("fixed-deposit")}>Save</button>
            </div>
          </section>
          <section className="card apx-card" style={{ padding: 18 }}>
            <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>Platform</h2>
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 10, minHeight: 44 }}><input type="checkbox" checked={kill} onChange={(e) => setKill(e.target.checked)} /> Kill switch — stop all play immediately</label>
            <label style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 12, minHeight: 44 }}><input type="checkbox" checked={maintenance} onChange={(e) => setMaintenance(e.target.checked)} /> Maintenance mode</label>
            <button className="btn-gold apx-btn-primary" onClick={() => void savePlatform()}>Save platform settings</button>
          </section>
        </div>
      )}

      {tab === "sports" && (
        <div style={{ display: "grid", gap: 16 }}>
          <section className="card apx-card" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(130px,1fr))" }}>
            {[
              { label: "Live now", value: sportsLoaded ? String(liveMatches.length) : "…" },
              { label: "Upcoming", value: sportsLoaded ? String(upcomingMatches.length) : "…" },
              { label: "Featured", value: sportsLoaded ? String(upcomingMatches.filter((m) => m.featured).length + liveMatches.filter((m) => m.featured).length) : "…" },
            ].map((c, i) => (
              <div key={c.label} style={{ padding: 14, borderLeft: i === 0 ? "none" : "1px solid var(--border-soft)", minWidth: 0 }}>
                <div className="micro-label">{c.label}</div>
                <strong style={{ fontSize: 20, fontVariantNumeric: "tabular-nums", display: "block", marginTop: 4 }}>{c.value}</strong>
              </div>
            ))}
          </section>
          <section className="card apx-card" style={{ padding: 18 }}>
            <strong>Sportsbook oversight</strong>
            <p style={{ margin: "8px 0 0", color: "var(--text-2)", fontSize: 14 }}>
              Match + odds management lives in the Admin panel (Matches tab). Sports bet totals land here with the owner sports-bets endpoint — until then, the money picture is the 30-day strip above.
            </p>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 12 }}>
              <Link href="/admin" className="btn-gold" style={{ textDecoration: "none" }}>Open Admin → Matches</Link>
              <button className="btn-ghost" style={{ padding: "6px 14px", minHeight: 44 }} disabled={settling} onClick={() => void settleNow()}>{settling ? "Settling…" : "Settle now"}</button>
            </div>
            {settleMsg && <p role="status" style={{ color: "var(--color-gold-2)", fontSize: 14, margin: "10px 0 0" }}>{settleMsg}</p>}
            <p style={{ margin: "8px 0 0", color: "var(--text-2)", fontSize: 12 }}>Settles every open bet from ESPN results. The 5-minute cron does this automatically — use this button after a finished match.</p>
          </section>
          {!sportsLoaded ? (
            <p style={{ color: "var(--text-2)" }}>Loading matches…</p>
          ) : liveMatches.length === 0 && upcomingMatches.length === 0 ? (
            <div className="card apx-card" style={{ padding: 18 }}>
              <p style={{ margin: 0, color: "var(--text-2)" }}>No matches in the feed right now.</p>
            </div>
          ) : (
            <div className="card apx-card" style={{ padding: 4 }}>
              <div className="mp-table-wrap">
                <table className="mp-table">
                  <thead><tr><th>Match</th><th>Kickoff</th><th>Status</th><th>1</th><th>X</th><th>2</th></tr></thead>
                  <tbody>
                    {[...liveMatches, ...upcomingMatches].slice(0, 30).map((m) => (
                      <tr key={m.id}>
                        <td><strong>{m.home} vs {m.away}</strong><br /><span style={{ color: "var(--text-2)", fontSize: 12 }}>{m.league}{m.featured ? " · Featured" : ""}</span></td>
                        <td>{new Date(m.kickoff).toLocaleString("en-GH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                        <td>{m.status === "live" ? <span className="mp-pill mp-pill-live">Live{m.minute ? ` ${m.minute}` : ""}</span> : "Upcoming"}</td>
                        <td>{m.odds.home.toFixed(2)}</td><td>{m.odds.draw.toFixed(2)}</td><td>{m.odds.away.toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "analytics" && (
        <div className="card apx-card" style={{ padding: 18 }}>
          <strong>Analytics</strong>
          <p style={{ margin: "8px 0 0", color: "var(--text-2, var(--color-muted))" }}>Daily and hourly breakdowns, best day, and per-game cash/coins are available from <code>/api/owner/analytics</code> — the table view lands with the BI export pass.</p>
        </div>
      )}

      {tab === "payouts" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <p style={{ margin: 0, color: "var(--text-2, var(--color-muted))", fontSize: 14 }}>
            Admin payout requests. Approving moves no money — pay by hand (manual MoMo, like deposits), then mark the request paid. Marking paid records the payment in the settlement ledger.
          </p>
          {payoutTotals && (
            <section className="card apx-card" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))" }}>
              {[
                { label: "Pending", value: `${payoutTotals.pending.count} · GH₵ ${payoutTotals.pending.amount.toFixed(2)}` },
                { label: "Approved — pay by hand", value: `${payoutTotals.approved.count} · GH₵ ${payoutTotals.approved.amount.toFixed(2)}` },
                { label: "Paid", value: `${payoutTotals.paid.count} · GH₵ ${payoutTotals.paid.amount.toFixed(2)}` },
              ].map((c, i) => (
                <div key={c.label} style={{ padding: 14, minWidth: 0, borderLeft: i === 0 ? "none" : "1px solid var(--border-soft, var(--color-line-soft))" }}>
                  <div className="micro-label">{c.label}</div>
                  <strong style={{ fontSize: 20, fontVariantNumeric: "tabular-nums", display: "block", marginTop: 4 }}>{c.value}</strong>
                </div>
              ))}
            </section>
          )}
          <section className="card apx-card" style={{ padding: 4 }}>
            <div style={{ padding: "14px 16px 0" }}><strong>Commission per admin</strong></div>
            <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Admin</th><th>Earned</th><th>Paid</th><th>Requested</th><th>Available</th><th>Pending</th></tr></thead>
              <tbody>{perAdminPayouts.map((p) => (
                <tr key={p.admin.id}>
                  <td>{p.admin.name}<br /><span style={{ color: "var(--text-2, var(--color-muted))", fontSize: 12 }}>{p.admin.email}</span></td>
                  <td>GH₵ {p.earned.toFixed(2)}</td>
                  <td>GH₵ {p.paid.toFixed(2)}</td>
                  <td>GH₵ {p.requested.toFixed(2)}</td>
                  <td>GH₵ {p.available.toFixed(2)}</td>
                  <td>{p.pendingCount} (GH₵ {p.pendingAmount.toFixed(2)})</td>
                </tr>
              ))}</tbody></table>
              {perAdminPayouts.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No admins yet.</p>}
            </div>
          </section>
          <section className="card apx-card" style={{ padding: 4 }}>
            <div style={{ padding: "14px 16px 0" }}><strong>Payout requests</strong></div>
            <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Date</th><th>Admin</th><th>Amount</th><th>Payout details</th><th>Status</th><th></th></tr></thead>
              <tbody>{payoutRequests.map((r) => (
                <tr key={r.id}>
                  <td>{new Date(r.createdAt).toLocaleDateString()}</td>
                  <td>{r.admin.name}<br /><span style={{ color: "var(--text-2, var(--color-muted))", fontSize: 12 }}>{r.admin.email}</span></td>
                  <td>GH₵ {r.amount.toFixed(2)}</td>
                  <td style={{ fontSize: 13 }}>{[r.method, r.network && r.network !== r.method ? r.network : null, r.phoneNumber, r.accountNumber ? `acct ${r.accountNumber}` : null, r.accountName].filter(Boolean).join(" · ")}
                    {r.reference && <><br /><span style={{ color: "var(--text-2, var(--color-muted))", fontSize: 12 }}>Ref: {r.reference}</span></>}
                    {r.reason && <><br /><span style={{ color: "var(--text-2, var(--color-muted))", fontSize: 12 }}>{r.reason}</span></>}
                  </td>
                  <td><span className="mp-pill">{r.status}</span></td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    {r.status === "pending" && (
                      <><button className="btn-gold apx-btn-primary" style={{ padding: "6px 14px", minHeight: 44 }} onClick={() => void decidePayout(r.id, "approve")}>Approve</button> <button className="btn-ghost" style={{ padding: "6px 12px", minHeight: 44 }} onClick={() => void decidePayout(r.id, "reject")}>Reject</button></>
                    )}
                    {r.status === "approved" && (
                      <button className="btn-gold apx-btn-primary" style={{ padding: "6px 14px", minHeight: 44 }} onClick={() => void decidePayout(r.id, "paid")}>Mark paid</button>
                    )}
                  </td>
                </tr>
              ))}</tbody></table>
              {payoutRequests.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No payout requests yet.</p>}
            </div>
          </section>
          <section className="card apx-card" style={{ padding: 4 }}>
            <div style={{ padding: "14px 16px 0" }}><strong>Player withdrawals awaiting owner</strong></div>
            <p style={{ padding: "6px 16px 0", margin: 0, color: "var(--text-2, var(--color-muted))", fontSize: 13 }}>
              Large withdrawals (≥ GH₵ 500) an admin already approved. Finalizing debits the player&apos;s balance — pay the money out by hand after that.
            </p>
            <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Date</th><th>Player</th><th>Amount</th><th>Method</th><th></th></tr></thead>
              <tbody>{ownerWithdrawals.map((w) => (
                <tr key={w.id}>
                  <td>{new Date(w.createdAt).toLocaleDateString()}</td>
                  <td>{w.user.name}<br /><span style={{ color: "var(--text-2, var(--color-muted))", fontSize: 12 }}>{w.user.email}</span></td>
                  <td>GH₵ {w.amount.toFixed(2)}</td>
                  <td style={{ fontSize: 13 }}>{[w.method, w.account.name, w.account.detail].filter(Boolean).join(" · ")}</td>
                  <td style={{ whiteSpace: "nowrap" }}>
                    <button className="btn-gold apx-btn-primary" style={{ padding: "6px 14px", minHeight: 44 }} onClick={() => void decideOwnerWithdrawal(w.id, "finalize")}>Finalize</button> <button className="btn-ghost" style={{ padding: "6px 12px", minHeight: 44 }} onClick={() => void decideOwnerWithdrawal(w.id, "reject")}>Reject</button>
                  </td>
                </tr>
              ))}</tbody></table>
              {ownerWithdrawals.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No withdrawals awaiting the owner.</p>}
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
