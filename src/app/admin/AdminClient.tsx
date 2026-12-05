"use client";

import { useEffect, useState } from "react";
import { fetchMatches, type SportsMatch } from "@/components/sports/api";
import AdminCommission from "./AdminCommission";

interface Attention { withdrawals: { pending: number; held: number; awaitingOwner: number; actionable: number }; kycPending: number; tickets: { open: number; answered: number; needingAttention: number }; fraud: { high: number; medium: number } }
interface Withdrawal { id: string; userId: string; amount: number; currency: string; method: string; status: string; createdAt: string; user: { name: string; email: string } }
interface Player { id: string; name: string; email: string; cashBalance: number; coins: number; createdAt: string }
interface Ticket { id: string; subject: string; status: string; createdAt: string; messages: { id: string; body: string; sender: string }[] }
interface Kyc { id: string; userId: string; documentType: string; status: string; createdAt: string; user: { name: string; email: string } }

type Tab = "attention" | "withdrawals" | "players" | "tickets" | "kyc" | "codes" | "commission" | "matches";

const TAB_LABELS: Record<Tab, string> = {
  attention: "Attention",
  withdrawals: "Withdrawals",
  players: "Players",
  tickets: "Tickets",
  kyc: "KYC",
  codes: "Codes",
  commission: "Commission",
  matches: "Matches",
};

/**
 * Admin — Royale Gold look: stat strip as equal cells with hairline dividers
 * (featured-card style), underline tabs, tables keep `.mp-table` with
 * 11px caps header labels. All logic unchanged.
 *
 * This is the OWNER's view of /admin (the full staff portal). A plain
 * admin never sees it — AdminClient below branches on role (Prince
 * order 2026-12-05): admins get the commission-only portal
 * (AdminCommission), the owner keeps everything here.
 */
function StaffAdminClient() {
  const [tab, setTab] = useState<Tab>("attention");
  const [attention, setAttention] = useState<Attention | null>(null);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [kyc, setKyc] = useState<Kyc[]>([]);
  const [commission, setCommission] = useState<{ date: string; total: number; rows: { adminId: string; adminName: string; total: number }[] } | null>(null);
  const [codes, setCodes] = useState<{ id: string; code: string; adminId: string; used: boolean }[]>([]);
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");
  const [reply, setReply] = useState("");
  const [matches, setMatches] = useState<SportsMatch[]>([]);
  const [matchesLoaded, setMatchesLoaded] = useState(false);
  const [matchMsg, setMatchMsg] = useState("");
  const [oddsDraft, setOddsDraft] = useState<Record<string, { home: string; draw: string; away: string }>>({});

  useEffect(() => {
    fetch("/api/admin/attention").then((r) => r.json()).then(setAttention).catch(() => {});
  }, []);

  useEffect(() => {
    if (tab === "withdrawals") fetch("/api/admin/withdrawals").then((r) => r.json()).then((d) => setWithdrawals(d.withdrawals ?? []));
    if (tab === "players") fetch("/api/admin/players").then((r) => r.json()).then((d) => setPlayers(d.players ?? []));
    if (tab === "tickets") fetch("/api/admin/tickets").then((r) => r.json()).then((d) => setTickets(d.tickets ?? []));
    if (tab === "kyc") fetch("/api/admin/kyc").then((r) => r.json()).then((d) => setKyc(d.kyc ?? []));
    if (tab === "codes") fetch("/api/admin/codes").then((r) => r.json()).then((d) => setCodes(d.codes ?? []));
    if (tab === "commission") fetch("/api/admin/commission").then((r) => r.json()).then(setCommission);
    if (tab === "matches") {
      Promise.all([fetchMatches("upcoming"), fetchMatches("live")]).then(([u, l]) => {
        setMatches([...l, ...u]);
        setMatchesLoaded(true);
      }).catch(() => setMatchesLoaded(true));
    }
  }, [tab]);

  /** Match controls — POST /api/admin/matches/:id (backend contract, see
   * DESIGN.md). Until that route is live the call 404s and the admin
   * gets an honest message instead of a silent failure. */
  async function matchAction(id: string, action: "feature" | "unfeature" | "hide" | "kill" | "odds", odds?: { home: number; draw: number; away: number }) {
    setMatchMsg("");
    try {
      const res = await fetch(`/api/admin/matches/${encodeURIComponent(id)}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, odds }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) { setMatchMsg("Match controls are not live yet — the sportsbook backend update brings them."); return; }
      setMatchMsg(d.message ?? (action === "odds" ? "Odds saved." : `Match ${action}d.`));
      if (action === "feature" || action === "unfeature") {
        setMatches((ms) => ms.map((m) => (m.id === id ? { ...m, featured: action === "feature" } : m)));
      }
      if (action === "hide" || action === "kill") setMatches((ms) => ms.filter((m) => m.id !== id));
      if (odds) setMatches((ms) => ms.map((m) => (m.id === id ? { ...m, odds } : m)));
    } catch {
      setMatchMsg("Could not reach the server. Try again.");
    }
  }

  async function reviewWithdrawal(id: string, action: "approve" | "reject") {
    const reason = action === "reject" ? prompt("Rejection reason (shown to the player):") : null;
    if (action === "reject" && !reason) return;
    const res = await fetch("/api/admin/withdrawals", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action, reason }) });
    const d = await res.json();
    setMsg(res.ok ? `Withdrawal ${action === "approve" ? "approved" : "rejected"}${d.awaitingOwner ? " — now awaiting the owner (over GH₵ 500)." : ""}` : (d.error ?? "Action failed."));
    if (res.ok) setWithdrawals((w) => w.map((x) => x.id === id ? { ...x, status: d.status } : x));
  }

  async function reviewKyc(id: string, action: "approve" | "reject") {
    const res = await fetch("/api/admin/kyc", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action }) });
    const d = await res.json();
    setMsg(res.ok ? `KYC ${action}d.` : (d.error ?? "Action failed."));
    if (res.ok) setKyc((k) => k.filter((x) => x.id !== id));
  }

  async function replyTicket(id: string) {
    const res = await fetch("/api/admin/tickets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id, action: "reply", body: reply }) });
    const d = await res.json();
    setMsg(res.ok ? "Reply sent." : (d.error ?? "Reply failed."));
    if (res.ok) { setReply(""); setTickets((t) => t.filter((x) => x.id !== id)); }
  }

  async function createCode() {
    const res = await fetch("/api/admin/codes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
    const d = await res.json();
    if (res.ok) { setCodes((c) => [d.code, ...c]); setMsg(`New referral code: ${d.code.code}`); }
    else setMsg(d.error ?? "Could not create a code.");
  }

  const filteredPlayers = players.filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || p.email.toLowerCase().includes(q.toLowerCase()));

  const statCells: { label: string; value: string; sub?: string; go?: Tab }[] = attention
    ? [
        { label: "Withdrawals to review", value: String(attention.withdrawals.actionable), sub: `${attention.withdrawals.awaitingOwner} awaiting owner`, go: "withdrawals" },
        { label: "KYC pending", value: String(attention.kycPending), go: "kyc" },
        { label: "Open tickets", value: String(attention.tickets.open), go: "tickets" },
        { label: "Fraud flags (7d)", value: String(attention.fraud.high + attention.fraud.medium), sub: `${attention.fraud.high} high · ${attention.fraud.medium} medium` },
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
            <path d="M12 1L3 5v6c0 5.55 3.84 10.74 9 12 5.16-1.26 9-6.45 9-12V5l-9-4zm-2 15l-4-4 1.41-1.41L10 13.17l6.59-6.59L18 8l-8 8z" />
          </svg>
        </span>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em", margin: 0 }}>Admin</h1>
      </div>
      <p style={{ margin: "0 0 18px", color: "var(--text-2, var(--color-muted))" }}>Run the casino. Staff-only — players never see this.</p>

      {/* Attention stat strip — equal cells, hairline dividers */}
      {attention && (
        <section className="card apx-card" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", marginBottom: 20 }}>
          {statCells.map((c, i) => {
            const inner = (
              <>
                <div className="micro-label">{c.label}</div>
                <strong style={{ fontSize: 22, fontVariantNumeric: "tabular-nums", display: "block", marginTop: 4, color: c.label.startsWith("Fraud") && (attention.fraud.high + attention.fraud.medium) ? "var(--lose, var(--color-lose))" : "inherit" }}>
                  {c.value}
                </strong>
                {c.sub && <div style={{ fontSize: 12, color: "var(--text-2, var(--color-muted))" }}>{c.sub}</div>}
              </>
            );
            const cellStyle: React.CSSProperties = {
              padding: 14,
              textAlign: "left",
              minWidth: 0,
              borderLeft: i === 0 ? "none" : "1px solid var(--border-soft, var(--color-line-soft))",
            };
            return c.go ? (
              <button key={c.label} type="button" style={{ ...cellStyle, background: "none", borderTop: 0, borderRight: 0, borderBottom: 0, font: "inherit", color: "inherit", cursor: "pointer", borderRadius: 0 }} onClick={() => setTab(c.go as Tab)}>
                {inner}
              </button>
            ) : (
              <div key={c.label} style={cellStyle}>{inner}</div>
            );
          })}
        </section>
      )}
      {attention && (attention.fraud.high + attention.fraud.medium) > 0 && (
        <section className="card apx-card" style={{ padding: 16, marginBottom: 20, borderColor: "var(--lose, var(--color-lose))" }}>
          <strong>Fraud watch — payouts far above deposits (7 days)</strong>
          <p style={{ margin: "8px 0 0", fontSize: 14 }}>{attention.fraud.high + attention.fraud.medium} player{attention.fraud.high + attention.fraud.medium === 1 ? "" : "s"} flagged — {attention.fraud.high} high, {attention.fraud.medium} medium. The attention feed carries counts only, not per-player detail.</p>
        </section>
      )}
      {msg && <p role="status" style={{ color: "var(--gold-text, var(--gold-2, var(--color-gold-2)))", fontSize: 14 }}>{msg}</p>}

      <div className="apx-tabs" role="tablist" aria-label="Admin sections" style={{ display: "flex", gap: 4, marginBottom: 16, borderBottom: "1px solid var(--border-soft, var(--color-line-soft))", overflowX: "auto" }}>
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

      {tab === "attention" && (
        <div className="card apx-card" style={{ padding: 18 }}>
          <strong>What needs you first</strong>
          <p style={{ margin: "8px 0 0", color: "var(--text-2, var(--color-muted))" }}>Use the stat strip above to jump to withdrawals, KYC or tickets. Commission and referral codes live in their own tabs.</p>
        </div>
      )}

      {tab === "withdrawals" && (
        <div className="card apx-card" style={{ padding: 4 }}>
          <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Player</th><th>Amount</th><th>Method</th><th>Status</th><th>When</th><th></th></tr></thead>
            <tbody>{withdrawals.map((w) => (
              <tr key={w.id}><td>{w.user.name}<br /><span style={{ color: "var(--text-2, var(--color-muted))", fontSize: 12 }}>{w.user.email}</span></td><td>GH₵ {w.amount.toFixed(2)}</td><td>{w.method}</td><td><span className="mp-pill">{w.status}</span></td><td>{new Date(w.createdAt).toLocaleDateString()}</td>
                <td style={{ whiteSpace: "nowrap" }}>{w.status === "pending" && <><button className="btn-gold apx-btn-primary" style={{ padding: "6px 14px", minHeight: 44 }} onClick={() => void reviewWithdrawal(w.id, "approve")}>Approve</button> <button className="btn-ghost" style={{ padding: "6px 12px", minHeight: 44 }} onClick={() => void reviewWithdrawal(w.id, "reject")}>Reject</button></>}{w.status === "admin_approved" && <span style={{ fontSize: 12, color: "var(--text-2, var(--color-muted))" }}>Awaiting owner — no action here</span>}</td></tr>
            ))}</tbody></table>
            {withdrawals.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No withdrawals.</p>}
          </div>
        </div>
      )}

      {tab === "players" && (
        <div>
          <input className="field apx-field" style={{ marginBottom: 12, maxWidth: 320 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search players by name or email…" aria-label="Search players" />
          <div className="card apx-card" style={{ padding: 4 }}>
            <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Player</th><th>Cash</th><th>Coins</th><th>Joined</th></tr></thead>
              <tbody>{filteredPlayers.map((p) => (
                <tr key={p.id}><td>{p.name}<br /><span style={{ color: "var(--text-2, var(--color-muted))", fontSize: 12 }}>{p.email}</span></td><td>GH₵ {p.cashBalance.toFixed(2)}</td><td>{p.coins}</td><td>{new Date(p.createdAt).toLocaleDateString()}</td></tr>
              ))}</tbody></table>
              {filteredPlayers.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No players match.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "tickets" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {tickets.map((t) => (
            <article key={t.id} className="card apx-card" style={{ padding: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}><strong>{t.subject}</strong><span className="mp-pill">{t.status}</span></div>
              {t.messages.map((m) => <p key={m.id} style={{ margin: "8px 0 0", fontSize: 14 }}><strong>{m.sender === "user" ? "Player" : "Staff"}:</strong> {m.body}</p>)}
              {t.status === "open" && (
                <div style={{ display: "flex", gap: 8, marginTop: 12 }}>
                  <input className="field apx-field" value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Reply…" aria-label="Reply to ticket" />
                  <button className="btn-gold apx-btn-primary" onClick={() => void replyTicket(t.id)}>Send</button>
                </div>
              )}
            </article>
          ))}
          {tickets.length === 0 && <p style={{ color: "var(--text-2, var(--color-muted))" }}>No tickets.</p>}
        </div>
      )}

      {tab === "kyc" && (
        <div className="card apx-card" style={{ padding: 4 }}>
          <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Player</th><th>Document</th><th>When</th><th></th></tr></thead>
            <tbody>{kyc.map((k) => (
              <tr key={k.id}><td>{k.user.name}<br /><span style={{ color: "var(--text-2, var(--color-muted))", fontSize: 12 }}>{k.user.email}</span></td><td>{k.documentType}</td><td>{new Date(k.createdAt).toLocaleDateString()}</td>
                <td style={{ whiteSpace: "nowrap" }}><button className="btn-gold apx-btn-primary" style={{ padding: "6px 14px", minHeight: 44 }} onClick={() => void reviewKyc(k.id, "approve")}>Approve</button> <button className="btn-ghost" style={{ padding: "6px 12px", minHeight: 44 }} onClick={() => void reviewKyc(k.id, "reject")}>Reject</button></td></tr>
            ))}</tbody></table>
            {kyc.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No KYC pending.</p>}
          </div>
        </div>
      )}

      {tab === "codes" && (
        <div>
          <button className="btn-gold apx-btn-primary" style={{ marginBottom: 12 }} onClick={() => void createCode()}>Generate referral code</button>
          <div className="card apx-card" style={{ padding: 4 }}>
            <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Code</th><th>Status</th></tr></thead>
              <tbody>{codes.map((c) => <tr key={c.id}><td style={{ fontWeight: 700 }}>{c.code}</td><td>{c.used ? "Used" : "Unused"}</td></tr>)}</tbody></table>
              {codes.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No codes yet.</p>}
            </div>
          </div>
        </div>
      )}

      {tab === "matches" && (
        <div>
          <p style={{ margin: "0 0 12px", color: "var(--text-2)", fontSize: 14 }}>
            Live + upcoming matches from the feed. Feature a match for the homepage carousel, hide it from the lists, kill it, or adjust its 1X2 odds.
          </p>
          {matchMsg && <p role="status" style={{ color: "var(--color-gold-2)", fontSize: 14 }}>{matchMsg}</p>}
          {!matchesLoaded ? (
            <p style={{ color: "var(--text-2)" }}>Loading matches…</p>
          ) : matches.length === 0 ? (
            <div className="card apx-card" style={{ padding: 18 }}>
              <p style={{ margin: 0, color: "var(--text-2)" }}>No matches in the feed right now.</p>
            </div>
          ) : (
            <div className="card apx-card" style={{ padding: 4 }}>
              <div className="mp-table-wrap">
                <table className="mp-table">
                  <thead><tr><th>Match</th><th>Kickoff</th><th>1</th><th>X</th><th>2</th><th></th></tr></thead>
                  <tbody>
                    {matches.map((m) => {
                      const draft = oddsDraft[m.id] ?? { home: String(m.odds.home), draw: String(m.odds.draw), away: String(m.odds.away) };
                      return (
                        <tr key={m.id}>
                          <td>
                            <strong>{m.home} vs {m.away}</strong>
                            <br /><span style={{ color: "var(--text-2)", fontSize: 12 }}>{m.league}{m.status === "live" ? " · LIVE" : ""}{m.featured ? " · Featured" : ""}</span>
                          </td>
                          <td>{new Date(m.kickoff).toLocaleString("en-GH", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</td>
                          {(["home", "draw", "away"] as const).map((k) => (
                            <td key={k}>
                              <input
                                className="field apx-field"
                                style={{ width: 64, padding: "6px 8px", minHeight: 40 }}
                                inputMode="decimal"
                                value={draft[k]}
                                onChange={(e) => setOddsDraft((d) => ({ ...d, [m.id]: { ...draft, [k]: e.target.value.replace(/[^0-9.]/g, "") } }))}
                                aria-label={`${k} odd for ${m.home} vs ${m.away}`}
                              />
                            </td>
                          ))}
                          <td style={{ whiteSpace: "nowrap" }}>
                            <button className="btn-ghost" style={{ padding: "6px 10px", minHeight: 44 }} onClick={() => {
                              const odds = { home: Number(draft.home), draw: Number(draft.draw), away: Number(draft.away) };
                              if (!odds.home || !odds.draw || !odds.away) { setMatchMsg("Odds must all be numbers above 1."); return; }
                              void matchAction(m.id, "odds", odds);
                            }}>Save odds</button>{" "}
                            <button className="btn-ghost" style={{ padding: "6px 10px", minHeight: 44 }} onClick={() => void matchAction(m.id, m.featured ? "unfeature" : "feature")}>
                              {m.featured ? "Unfeature" : "Feature"}
                            </button>{" "}
                            <button className="btn-ghost" style={{ padding: "6px 10px", minHeight: 44 }} onClick={() => void matchAction(m.id, "hide")}>Hide</button>{" "}
                            <button className="btn-ghost" style={{ padding: "6px 10px", minHeight: 44, color: "var(--color-lose)" }} onClick={() => void matchAction(m.id, "kill")}>Kill</button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "commission" && (
        <div className="card apx-card" style={{ padding: 18 }}>
          <strong>Commission — {commission?.date ?? "today"}</strong>
          <p style={{ margin: "8px 0 0", fontSize: 18 }}>Total: <strong>GH₵ {(commission?.total ?? 0).toFixed(2)}</strong></p>
          <ul style={{ margin: "12px 0 0", paddingLeft: 18 }}>{commission?.rows.map((r) => <li key={r.adminId}>{r.adminName} — GH₵ {r.total.toFixed(2)}</li>)}</ul>
          {(!commission || commission.rows.length === 0) && <p style={{ color: "var(--text-2, var(--color-muted))" }}>No commission recorded for this day yet.</p>}
        </div>
      )}
    </main>
  );
}

/**
 * /admin — role-branched (Prince order 2026-12-05). The owner keeps the
 * full staff portal above; a plain admin sees ONLY their own
 * commission + payout requests (AdminCommission). The server gate in
 * page.tsx already keeps users and signed-out visitors out entirely,
 * and the owner portal (/owner) surfaces every staff function the
 * admin view used to carry, via this same /admin page for owners.
 */
export default function AdminClient({ role }: { role: "admin" | "owner" }) {
  if (role === "admin") return <AdminCommission />;
  return <StaffAdminClient />;
}
