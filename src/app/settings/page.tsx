"use client";

import { useEffect, useState } from "react";

/**
 * Settings — Royale Gold look: section cards with icon-chip section heads,
 * hairline list rows with chevrons for "Take a break", 2FA card,
 * play-limits card. All logic unchanged.
 */
export default function SettingsPage() {
  const [me, setMe] = useState<{ totpEnabled: boolean } | null>(null);
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState("");
  const [qr, setQr] = useState<{ otpauth: string; secret: string; qrDataUrl?: string } | null>(null);
  const [code, setCode] = useState("");
  const [limits, setLimits] = useState<{ maxStake: number | null; dailyDepositMax: number | null; dailyLossMax: number | null; coolOffUntil: string | null; selfExcludedUntil: string | null } | null>(null);
  const [maxStake, setMaxStake] = useState("");
  const [dailyDep, setDailyDep] = useState("");
  const [dailyLoss, setDailyLoss] = useState("");

  useEffect(() => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user ?? null));
    fetch("/api/account/limits").then((r) => r.json()).then((d) => {
      setLimits(d);
      if (d.maxStake != null) setMaxStake(String(d.maxStake));
      if (d.dailyDepositMax != null) setDailyDep(String(d.dailyDepositMax));
      if (d.dailyLossMax != null) setDailyLoss(String(d.dailyLossMax));
    }).catch(() => {});
  }, []);

  async function changePassword() {
    const res = await fetch("/api/auth/change-password", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ currentPassword: current, newPassword: next }) });
    const d = await res.json();
    setMsg(res.ok ? "Password changed. Your other sessions were signed out." : (d.error ?? "Could not change the password."));
    if (res.ok) { setCurrent(""); setNext(""); }
  }

  async function setup2fa() {
    const res = await fetch("/api/auth/2fa/setup", { method: "POST" });
    const d = await res.json();
    if (res.ok) setQr({ otpauth: d.otpauth, secret: d.secret ?? "", qrDataUrl: d.qr });
    else setMsg(d.error ?? "Could not start 2FA setup.");
  }

  async function verify2fa() {
    const res = await fetch("/api/auth/2fa/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ code }) });
    const d = await res.json();
    if (res.ok) { setMe({ totpEnabled: true }); setQr(null); setCode(""); setMsg("Two-factor authentication is now on."); }
    else setMsg(d.error ?? "That code is not correct.");
  }

  async function disable2fa() {
    const res = await fetch("/api/auth/2fa/disable", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: current }) });
    const d = await res.json();
    if (res.ok) { setMe({ totpEnabled: false }); setMsg("Two-factor authentication is off."); }
    else setMsg(d.error ?? "Could not disable 2FA.");
  }

  async function saveLimits() {
    const res = await fetch("/api/account/limits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ maxStake: maxStake ? Number(maxStake) : null, dailyDepositMax: dailyDep ? Number(dailyDep) : null, dailyLossMax: dailyLoss ? Number(dailyLoss) : null }) });
    const d = await res.json();
    setMsg(res.ok ? "Limits saved — they apply from your next bet or deposit." : (d.error ?? "Could not save limits."));
  }

  async function selfExclude(days: number) {
    const res = await fetch("/api/account/limits", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ selfExcludeDays: days }) });
    const d = await res.json();
    if (res.ok) { setLimits(d.limits); setMsg(`You are self-excluded for ${days} days. Betting and deposits are paused.`); }
    else setMsg(d.error ?? "Could not self-exclude.");
  }

  return (
    <main style={{ padding: "24px 16px 96px", maxWidth: 760, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 18 }}>
        <span
          aria-hidden="true"
          style={{ flex: "none", width: 40, height: 40, borderRadius: 8, background: "var(--accent-soft, rgba(242,194,48,.14))", color: "var(--accent-text, var(--accent, #F2C230))", display: "grid", placeItems: "center" }}
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09a1.7 1.7 0 0 0-1.11-1.56 1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.6 8.9a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1.03-1.56V3a2 2 0 1 1 4 0v.09c0 .68.4 1.3 1.03 1.56.6.26 1.3.1 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87c.26.63.88 1.03 1.56 1.03H21a2 2 0 1 1 0 4h-.09c-.68 0-1.3.4-1.51 1.03zM12 15.5A3.5 3.5 0 1 0 12 8.5a3.5 3.5 0 0 0 0 7z" />
          </svg>
        </span>
        <h1 style={{ fontFamily: "var(--font-display)", fontSize: 28, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em", margin: 0 }}>Settings</h1>
      </div>
      {msg && <p role="status" style={{ color: "var(--gold-text, var(--gold-2, var(--color-gold-2)))", fontSize: 14 }}>{msg}</p>}

      <section className="card apx-card" style={{ padding: 18, marginBottom: 16 }}>
        <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Change password</h2>
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <input className="field apx-field" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} placeholder="Current password" autoComplete="current-password" aria-label="Current password" />
          <input className="field apx-field" type="password" value={next} onChange={(e) => setNext(e.target.value)} placeholder="New password (8+ characters)" autoComplete="new-password" aria-label="New password" />
          <button className="btn-gold apx-btn-primary" style={{ alignSelf: "flex-start" }} disabled={!current || next.length < 8} onClick={() => void changePassword()}>Change password</button>
        </div>
      </section>

      <section className="card apx-card" style={{ padding: 18, marginBottom: 16 }}>
        <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Two-factor authentication</h2>
        {me?.totpEnabled ? (
          <>
            <p style={{ margin: "0 0 12px", color: "var(--win, var(--color-win))" }}>2FA is on. A code is required at sign in.</p>
            <button className="btn-ghost" style={{ minHeight: 44 }} onClick={() => void disable2fa()}>Disable 2FA (needs current password above)</button>
          </>
        ) : qr ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <p style={{ margin: 0, color: "var(--text-2, var(--color-muted))", fontSize: 14 }}>Scan this with your authenticator app, then enter the 6-digit code.</p>
            {qr.qrDataUrl && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={qr.qrDataUrl} alt="2FA QR code" width={180} height={180} style={{ borderRadius: 12, background: "#fff", padding: 8 }} />
            )}
            <input className="field apx-field" inputMode="numeric" value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))} placeholder="123456" aria-label="Authenticator code" />
            <button className="btn-gold apx-btn-primary" style={{ alignSelf: "flex-start" }} disabled={code.length !== 6} onClick={() => void verify2fa()}>Verify &amp; enable</button>
          </div>
        ) : (
          <button className="btn-gold apx-btn-primary" onClick={() => void setup2fa()}>Set up 2FA</button>
        )}
      </section>

      <section className="card apx-card" style={{ padding: 18 }}>
        <h2 style={{ margin: "0 0 12px", fontSize: 18 }}>Play limits</h2>
        <p style={{ margin: "0 0 12px", color: "var(--text-2, var(--color-muted))", fontSize: 14 }}>Set your own ceilings. They apply immediately and can only be lowered for 7 days after raising them — so set them honestly.</p>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}><span className="micro-label">Max stake per bet (GH₵)</span><input className="field apx-field" inputMode="decimal" value={maxStake} onChange={(e) => setMaxStake(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="No limit" aria-label="Max stake per bet" /></label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}><span className="micro-label">Max deposit per day (GH₵)</span><input className="field apx-field" inputMode="decimal" value={dailyDep} onChange={(e) => setDailyDep(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="No limit" aria-label="Max deposit per day" /></label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}><span className="micro-label">Max loss per day (GH₵)</span><input className="field apx-field" inputMode="decimal" value={dailyLoss} onChange={(e) => setDailyLoss(e.target.value.replace(/[^0-9.]/g, ""))} placeholder="No limit" aria-label="Max loss per day" /></label>
        </div>
        <button className="btn-gold apx-btn-primary" style={{ marginTop: 12 }} onClick={() => void saveLimits()}>Save limits</button>
        <div style={{ marginTop: 18, borderTop: "1px solid var(--border-soft, var(--color-line-soft))", paddingTop: 14 }}>
          <strong>Take a break</strong>
          <p style={{ margin: "6px 0 10px", color: "var(--text-2, var(--color-muted))", fontSize: 14 }}>{limits?.selfExcludedUntil ? `Self-excluded until ${new Date(limits.selfExcludedUntil).toLocaleDateString()}.` : "Self-exclusion pauses betting and deposits for the period you choose. It cannot be undone early."}</p>
          <div style={{ borderTop: "1px solid var(--border-soft, var(--color-line-soft))" }}>
            {[1, 7, 30].map((d) => (
              <button
                key={d}
                type="button"
                className="mp-row"
                onClick={() => void selfExclude(d)}
                style={{ minHeight: 48 }}
              >
                {d === 1 ? "Pause for 24 hours" : `Pause for ${d} days`}
                <span className="mp-row-chev" aria-hidden="true">›</span>
              </button>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
