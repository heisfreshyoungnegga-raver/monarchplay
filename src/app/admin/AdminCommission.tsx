"use client";

import { useEffect, useState } from "react";

interface PayoutSummary {
  earned: number;
  paid: number;
  requested: number;
  available: number;
  fiatCurrency: string;
}

interface PayoutRequest {
  id: string;
  amount: number;
  method: string;
  network: string | null;
  phoneNumber: string | null;
  accountName: string | null;
  accountNumber: string | null;
  status: string;
  reason: string | null;
  reference: string | null;
  createdAt: string;
  decidedAt: string | null;
  paidAt: string | null;
}

interface LastDetails {
  method: string;
  network: string | null;
  phoneNumber: string | null;
  accountName: string | null;
  accountNumber: string | null;
}

interface HistoryDay {
  date: string;
  deposits: number;
  totalAmount: number;
  totalCommission: number;
}

const METHODS = ["MTN", "Telecel", "AirtelTigo", "bank", "cash"] as const;

function isMomo(method: string): boolean {
  return method === "MTN" || method === "Telecel" || method === "AirtelTigo";
}

function statusPill(status: string): string {
  if (status === "paid") return "mp-pill";
  if (status === "approved") return "mp-pill mp-pill-gold";
  if (status === "rejected") return "mp-pill mp-pill-live";
  return "mp-pill mp-pill-gold";
}

function payoutDetails(r: PayoutRequest): string {
  const bits: string[] = [r.method];
  if (r.network && r.network !== r.method) bits.push(r.network);
  if (r.phoneNumber) bits.push(r.phoneNumber);
  if (r.accountNumber) bits.push(`acct ${r.accountNumber}`);
  if (r.accountName) bits.push(r.accountName);
  return bits.join(" · ");
}

/**
 * Admin — commission-only portal (Prince order 2026-12-05). An admin is
 * a commission agent, not a staff operator: they see ONLY their own
 * commission (earned / available / paid / requested), their payout
 * requests, and their earnings history — never players, tickets, KYC,
 * codes, matches or other admins. The owner sees the full staff portal
 * instead (AdminClient branches on role).
 */
export default function AdminCommission() {
  const [summary, setSummary] = useState<PayoutSummary | null>(null);
  const [commissionPct, setCommissionPct] = useState<number | null>(null);
  const [requests, setRequests] = useState<PayoutRequest[]>([]);
  const [history, setHistory] = useState<HistoryDay[]>([]);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<string>("MTN");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [accountName, setAccountName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");

  function applyPayouts(d: {
    summary: PayoutSummary;
    commissionPct: number | null;
    requests: PayoutRequest[];
    lastDetails: LastDetails | null;
  }) {
    setSummary(d.summary);
    setCommissionPct(d.commissionPct ?? null);
    setRequests(d.requests ?? []);
    const last: LastDetails | null = d.lastDetails ?? null;
    if (last) {
      setMethod(last.method);
      setPhoneNumber(last.phoneNumber ?? "");
      setAccountName(last.accountName ?? "");
      setAccountNumber(last.accountNumber ?? "");
    }
  }

  useEffect(() => {
    // Promise chains (not an async load() call) — the codebase pattern;
    // calling setState synchronously in an effect body trips the lint.
    fetch("/api/admin/payouts")
      .then((r) => r.json())
      .then((d) => {
        if (d && !d.error) applyPayouts(d);
      })
      .catch(() => {});
    fetch("/api/admin/commission/history")
      .then((r) => r.json())
      .then((h) => {
        if (h && !h.error) setHistory(h.days ?? []);
      })
      .catch(() => {});
  }, []);

  async function requestPayout(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setBusy(true);
    try {
      const res = await fetch("/api/admin/payouts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(amount),
          method,
          phoneNumber: phoneNumber.trim() || undefined,
          accountName: accountName.trim() || undefined,
          accountNumber: accountNumber.trim() || undefined,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMsg(d.error ?? "Could not submit the request.");
        return;
      }
      setMsg(`Payout request sent — GH₵ ${Number(amount).toFixed(2)} via ${method}. The owner will review it.`);
      setAmount("");
      setSummary(d.summary ?? null);
      setRequests((r) => [d.request, ...r]);
    } catch {
      setMsg("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const available = summary?.available ?? 0;
  const cells: { label: string; value: string; sub?: string; primary?: boolean }[] = summary
    ? [
        { label: "Total earned", value: `GH₵ ${summary.earned.toFixed(2)}`, sub: commissionPct != null ? `at ${commissionPct}%` : "site default rate" },
        { label: "Available to request", value: `GH₵ ${available.toFixed(2)}`, sub: "this is what you can ask for now", primary: true },
        { label: "Paid out", value: `GH₵ ${summary.paid.toFixed(2)}` },
        { label: "Requested (pending + approved)", value: `GH₵ ${summary.requested.toFixed(2)}` },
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
      <p style={{ margin: "0 0 18px", color: "var(--text-2, var(--color-muted))" }}>Your commission. Request a payout when you&apos;re ready — the owner pays by hand and marks it paid.</p>

      {summary && (
        <section className="card apx-card" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))", marginBottom: 20 }}>
          {cells.map((c, i) => (
            <div key={c.label} style={{ padding: 14, minWidth: 0, borderLeft: i === 0 ? "none" : "1px solid var(--border-soft, var(--color-line-soft))" }}>
              <div className="micro-label">{c.label}</div>
              <strong style={{ fontSize: c.primary ? 26 : 22, fontVariantNumeric: "tabular-nums", display: "block", marginTop: 4, color: c.primary ? "var(--gold-text, var(--gold-2, var(--color-gold-2)))" : "inherit" }}>{c.value}</strong>
              {c.sub && <div style={{ fontSize: 12, color: "var(--text-2, var(--color-muted))" }}>{c.sub}</div>}
            </div>
          ))}
        </section>
      )}
      {msg && <p role="status" style={{ color: "var(--gold-text, var(--gold-2, var(--color-gold-2)))", fontSize: 14 }}>{msg}</p>}

      <section className="card apx-card" style={{ padding: 18, marginBottom: 20 }}>
        <strong>Request a payout</strong>
        {available <= 0 ? (
          <p style={{ margin: "8px 0 0", color: "var(--text-2, var(--color-muted))" }}>No commission available to request yet — it appears here once your players deposit.</p>
        ) : (
          <form onSubmit={requestPayout} style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 12 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>
              Amount (GH₵) — up to GH₵ {available.toFixed(2)} available
              <input
                className="field apx-field"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                placeholder={`e.g. ${available.toFixed(2)}`}
                required
                aria-label="Payout amount"
              />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>
              Payout method
              <select className="field apx-field" value={method} onChange={(e) => setMethod(e.target.value)} aria-label="Payout method">
                {METHODS.map((m) => (
                  <option key={m} value={m}>{m === "bank" ? "Bank transfer" : m === "cash" ? "Cash (in person)" : `${m} MoMo`}</option>
                ))}
              </select>
            </label>
            {isMomo(method) && (
              <>
                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>
                  MoMo number
                  <input className="field apx-field" inputMode="tel" value={phoneNumber} onChange={(e) => setPhoneNumber(e.target.value)} placeholder="e.g. 0240000000" required aria-label="MoMo number" />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>
                  Account holder name
                  <input className="field apx-field" value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Name on the MoMo account" required aria-label="Account holder name" />
                </label>
              </>
            )}
            {method === "bank" && (
              <>
                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>
                  Bank account number
                  <input className="field apx-field" inputMode="numeric" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value.replace(/[^0-9]/g, ""))} placeholder="Account number" required aria-label="Bank account number" />
                </label>
                <label style={{ display: "flex", flexDirection: "column", gap: 6, fontSize: 14 }}>
                  Account holder name
                  <input className="field apx-field" value={accountName} onChange={(e) => setAccountName(e.target.value)} placeholder="Name on the bank account" required aria-label="Account holder name" />
                </label>
              </>
            )}
            {method === "cash" && (
              <p style={{ margin: 0, color: "var(--text-2, var(--color-muted))", fontSize: 14 }}>Cash is paid to you in person by the owner.</p>
            )}
            <button className="btn-gold apx-btn-primary" type="submit" disabled={busy} style={{ alignSelf: "flex-start" }}>
              {busy ? "Sending…" : "Request payout"}
            </button>
          </form>
        )}
      </section>

      <section className="card apx-card" style={{ padding: 4, marginBottom: 20 }}>
        <div style={{ padding: "14px 16px 0" }}><strong>My payout requests</strong></div>
        <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Date</th><th>Amount</th><th>Payout details</th><th>Status</th><th>Note</th></tr></thead>
          <tbody>{requests.map((r) => (
            <tr key={r.id}>
              <td>{new Date(r.createdAt).toLocaleDateString()}</td>
              <td>GH₵ {r.amount.toFixed(2)}</td>
              <td>{payoutDetails(r)}</td>
              <td><span className={statusPill(r.status)}>{r.status}</span></td>
              <td style={{ fontSize: 12, color: "var(--text-2, var(--color-muted))" }}>{r.status === "rejected" ? r.reason ?? "" : r.status === "paid" ? (r.reference ? `Ref: ${r.reference}` : "Paid") : ""}</td>
            </tr>
          ))}</tbody></table>
          {requests.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No payout requests yet.</p>}
        </div>
      </section>

      <section className="card apx-card" style={{ padding: 4 }}>
        <div style={{ padding: "14px 16px 0" }}><strong>Commission earnings</strong></div>
        <div className="mp-table-wrap"><table className="mp-table"><thead><tr><th>Date</th><th>Deposits</th><th>Deposit total</th><th>Commission</th></tr></thead>
          <tbody>{history.map((d) => (
            <tr key={d.date}>
              <td>{new Date(`${d.date}T00:00:00Z`).toLocaleDateString()}</td>
              <td>{d.deposits}</td>
              <td>GH₵ {d.totalAmount.toFixed(2)}</td>
              <td>GH₵ {d.totalCommission.toFixed(2)}</td>
            </tr>
          ))}</tbody></table>
          {history.length === 0 && <p style={{ padding: 16, color: "var(--text-2, var(--color-muted))" }}>No commission earned yet — it appears here once your players deposit.</p>}
        </div>
      </section>
    </main>
  );
}
