"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

interface Me { name: string; email: string; coins: number; cash: number; sim: number; level: number; xp: number; role: string }
interface HistItem { id: string; kind: string; amount: number; wallet: string; direction: string; method: string | null; createdAt: string }
interface Ticket { id: string; subject: string; status: string; createdAt: string; messages: { id: string; body: string; sender: string; createdAt: string }[] }

const TABS = [
  { key: "activity", label: "Activity" },
  { key: "tickets", label: "Support tickets" },
  { key: "rewards", label: "Daily rewards" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

/**
 * Account — Royale Gold look: profile card with a crown icon avatar (never
 * name-initial avatars), level progress (gold bar), balances strip of
 * three equal stat cells with hairline dividers, underline tabs, and
 * hairline list rows. Logic and data are unchanged.
 */
export default function AccountPage() {
  const router = useRouter();
  const [me, setMe] = useState<Me | null>(null);
  const [history, setHistory] = useState<HistItem[]>([]);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [tab, setTab] = useState<TabKey>("activity");
  const [rewards, setRewards] = useState<{ dailyClaimed: boolean; coinsClaimed: boolean; streakDays: number; xp: number; achievements: { name: string; unlocked: boolean }[] } | null>(null);
  const [msg, setMsg] = useState("");
  const [subject, setSubject] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);

  /** Log out — POST /api/auth/logout clears the session cookie, then
   * tell the Shell to drop its signed-in state and go home (a full
   * reload is not needed; the broadcast keeps the header in sync). */
  async function logOut() {
    setLoggingOut(true);
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    window.dispatchEvent(new Event("monarchplay:signed-out"));
    router.push("/");
    router.refresh();
  }

  /* Balances + activity — the deposit-sensitive data. Named (not
   * inline in the mount effect) so the "monarchplay:deposited"
   * listener below can refetch exactly the same data. */
  const refreshAccountData = useCallback(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user ?? null));
    fetch("/api/wallet/history?limit=20").then((r) => r.json()).then((d) => setHistory(d.items ?? []));
  }, []);

  useEffect(() => {
    refreshAccountData();
    fetch("/api/admin/tickets").then((r) => r.json()).then((d) => setTickets(d.tickets ?? [])).catch(() => {});
    fetch("/api/rewards").then((r) => r.json()).then((d) => setRewards(d)).catch(() => {});
  }, [refreshAccountData]);

  /* A deposit made through the header modal credits server-side but
   * this page never refetches — listen for its broadcast and reload
   * the balances strip + activity list. */
  useEffect(() => {
    window.addEventListener("monarchplay:deposited", refreshAccountData);
    return () => window.removeEventListener("monarchplay:deposited", refreshAccountData);
  }, [refreshAccountData]);

  async function claim(kind: "sim" | "coins") {
    const res = await fetch("/api/rewards/claim", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind }) });
    const d = await res.json();
    if (res.ok) {
      setRewards((r) => r ? { ...r, dailyClaimed: kind === "sim" ? true : r.dailyClaimed, coinsClaimed: kind === "coins" ? true : r.coinsClaimed, streakDays: d.streakDays, xp: d.xp } : r);
      setMsg(kind === "sim" ? `Claimed ${d.sim} SIM — ${d.streakDays}-day streak.` : `Claimed ${d.coins} coins.`);
    } else setMsg(d.error ?? "Claim failed.");
  }

  if (!me) return <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}><p style={{ color: "var(--text-2, var(--color-muted))" }}>Sign in to see your account.</p></main>;

  return (
    <main style={{ padding: "24px 16px 96px", maxWidth: 980, margin: "0 auto" }}>
      {/* Profile card — crown icon avatar, never initials */}
      <section className="card apx-card" style={{ padding: 20, display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
        <span
          aria-hidden="true"
          style={{
            flex: "none",
            width: 72,
            height: 72,
            borderRadius: "50%",
            background: "var(--btn-primary-bg)",
            color: "var(--btn-primary-text)",
            display: "grid",
            placeItems: "center",
          }}
        >
          <svg width="34" height="34" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M3 8l4.5 3.5L12 5l4.5 6.5L21 8l-1.8 10.2a1 1 0 0 1-1 .8H5.8a1 1 0 0 1-1-.8L3 8zm3.2 9h11.6l.5-3.2-3.4-2.6L12 15l-2.9-3.8-3.4 2.6.5 3.2z" />
          </svg>
        </span>
        <div style={{ flex: 1, minWidth: 180 }}>
          <h1 style={{ fontFamily: "var(--font-display)", margin: 0, fontSize: 26, fontWeight: 800 }}>{me.name}</h1>
          <p style={{ margin: "2px 0 0", color: "var(--text-2, var(--color-muted))", fontSize: 13 }}>{me.email} · {me.role}</p>
        </div>
        <Link href="/settings" className="btn-ghost" style={{ minHeight: 44, display: "inline-flex", alignItems: "center" }}>Settings</Link>
        <button type="button" className="btn-ghost" onClick={() => void logOut()} disabled={loggingOut}
          style={{ minHeight: 44, display: "inline-flex", alignItems: "center", color: "var(--lose, var(--color-lose))", cursor: "pointer", font: "inherit", fontWeight: 700 }}>
          {loggingOut ? "Logging out…" : "Log out"}
        </button>
      </section>

      {/* Level progress */}
      <section className="card apx-card" style={{ marginTop: 14, padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13 }}>
          <strong>Level {me.level}</strong><span style={{ color: "var(--text-2, var(--color-muted))" }}>{me.xp % 100} / 100 XP to next level</span>
        </div>
        <div className="mp-progress" style={{ marginTop: 10 }}><span style={{ width: `${me.xp % 100}%` }} /></div>
      </section>

      {/* Balances strip — three equal stat cells, hairline dividers */}
      <section className="card apx-card" style={{ marginTop: 14, display: "grid", gridTemplateColumns: "repeat(3,1fr)" }}>
        {[
          { label: "Cash", value: `GH₵ ${me.cash.toFixed(2)}` },
          { label: "Coins", value: me.coins.toLocaleString() },
          { label: "SIM", value: me.sim.toLocaleString() },
        ].map((c, i) => (
          <div
            key={c.label}
            style={{
              padding: 16,
              textAlign: "center",
              borderLeft: i === 0 ? "none" : "1px solid var(--border-soft, var(--color-line-soft))",
              minWidth: 0,
            }}
          >
            <div className="micro-label">{c.label}</div>
            <strong style={{ fontSize: 18, fontVariantNumeric: "tabular-nums", display: "block", marginTop: 4, overflowWrap: "anywhere" }}>{c.value}</strong>
          </div>
        ))}
      </section>

      {/* Account hub — ApexBet's account menu, Royale Gold rows */}
      <section className="card apx-card" style={{ marginTop: 14, overflow: "hidden" }}>
        {[
          { href: "/my-bets", label: "My Bets", sub: "Bets and results" },
          { href: "/wallet", label: "My Wallet", sub: "Deposit, withdraw, history" },
          { href: "/my-matches", label: "My Matches", sub: "Matches you have bet on" },
          { href: "/promotions", label: "Promotions", sub: "Live offers" },
          { href: "/settings", label: "Settings", sub: "Password, 2FA, play limits" },
        ].map((l) => (
          <Link key={l.href} href={l.href} className="mp-row" style={{ textDecoration: "none" }}>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block" }}>{l.label}</span>
              <span style={{ display: "block", fontSize: 12, color: "var(--text-3, var(--color-muted-2))", fontWeight: 500 }}>{l.sub}</span>
            </span>
            <span className="mp-row-chev" aria-hidden="true">›</span>
          </Link>
        ))}
      </section>

      {/* Underline tabs */}
      <div className="apx-tabs" role="tablist" aria-label="Account sections" style={{ display: "flex", gap: 4, marginTop: 24, borderBottom: "1px solid var(--border-soft, var(--color-line-soft))", overflowX: "auto" }}>
        {TABS.map((t) => {
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t.key)}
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
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === "activity" && (
        <div style={{ marginTop: 8 }}>
          {history.length === 0 ? (
            <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No activity yet. Play a game or make a deposit and it will show here.</p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {history.map((h) => (
                <li
                  key={h.id}
                  className="apx-list-row"
                  style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "12px 0", borderBottom: "1px solid var(--border-soft, var(--color-line-soft))", fontSize: 14 }}
                >
                  <span style={{ minWidth: 0 }}>
                    <span style={{ display: "block", fontWeight: 700 }}>{h.kind}</span>
                    <span style={{ display: "block", fontSize: 12, color: "var(--text-3, var(--color-muted-2))" }}>{h.method ?? "—"} · {new Date(h.createdAt).toLocaleDateString()}</span>
                  </span>
                  <span style={{ flex: "none", color: h.direction === "credit" ? "var(--win, var(--color-win))" : "var(--lose, var(--color-lose))", fontWeight: 800, fontVariantNumeric: "tabular-nums" }}>
                    {h.direction === "credit" ? "+" : "−"} {h.wallet === "coins" ? `${h.amount} coins` : `GH₵ ${h.amount.toFixed(2)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {tab === "tickets" && (
        <div style={{ marginTop: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <form onSubmit={async (e) => { e.preventDefault(); const res = await fetch("/api/admin/tickets", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ subject, body: msg }) }); const d = await res.json(); if (res.ok) { setTickets((t) => [d.ticket, ...t]); setSubject(""); setMsg(""); } }} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <input className="field apx-field" value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject — what do you need help with?" required />
            <textarea className="field apx-field" value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Describe the issue…" rows={3} required />
            <button className="btn-gold apx-btn-primary" type="submit" style={{ alignSelf: "flex-start" }}>Open ticket</button>
          </form>
          {tickets.map((t) => (
            <article key={t.id} className="card apx-card" style={{ padding: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}><strong>{t.subject}</strong><span className={`mp-pill mp-pill-${t.status === "open" ? "live" : "win"}`}>{t.status}</span></div>
              <p style={{ margin: "8px 0 0", color: "var(--text-2, var(--color-muted))", fontSize: 13 }}>{new Date(t.createdAt).toLocaleString()} · {t.messages.length} message{t.messages.length === 1 ? "" : "s"}</p>
              {t.messages.slice(-2).map((m) => <p key={m.id} style={{ margin: "8px 0 0", fontSize: 14 }}><strong>{m.sender === "user" ? "You" : "Support"}:</strong> {m.body}</p>)}
            </article>
          ))}
          {tickets.length === 0 && <p style={{ color: "var(--text-2, var(--color-muted))" }}>No tickets yet.</p>}
        </div>
      )}

      {tab === "rewards" && (
        <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
          <div className="card apx-card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div><strong>Daily SIM</strong><p style={{ margin: "4px 0 0", color: "var(--text-2, var(--color-muted))", fontSize: 13 }}>+100 SIM every day · {rewards?.streakDays ?? 0}-day streak</p></div>
            <button className="btn-gold apx-btn-primary" disabled={rewards?.dailyClaimed} onClick={() => void claim("sim")}>{rewards?.dailyClaimed ? "Claimed" : "Claim"}</button>
          </div>
          <div className="card apx-card" style={{ padding: 16, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12 }}>
            <div><strong>Daily coins</strong><p style={{ margin: "4px 0 0", color: "var(--text-2, var(--color-muted))", fontSize: 13 }}>+5 coins every day</p></div>
            <button className="btn-gold apx-btn-primary" disabled={rewards?.coinsClaimed} onClick={() => void claim("coins")}>{rewards?.coinsClaimed ? "Claimed" : "Claim"}</button>
          </div>
          {rewards?.achievements && rewards.achievements.length > 0 && (
            <div className="card apx-card" style={{ padding: 16 }}>
              <strong>Achievements</strong>
              <ul style={{ margin: "8px 0 0", paddingLeft: 18 }}>{rewards.achievements.map((a) => <li key={a.name} style={{ color: a.unlocked ? "var(--win, var(--color-win))" : "var(--text-2, var(--color-muted))" }}>{a.name} {a.unlocked ? "— unlocked" : "— locked"}</li>)}</ul>
            </div>
          )}
          {msg && <p style={{ color: "var(--text-2, var(--color-muted))" }}>{msg}</p>}
        </div>
      )}
    </main>
  );
}
