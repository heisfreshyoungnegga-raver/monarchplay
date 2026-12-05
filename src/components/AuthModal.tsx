"use client";

import { useState } from "react";
import BrandLogo from "./BrandLogo";
import type { MeUser } from "./Shell";

/**
 * Auth shell — Royale Gold look: 16px card, big bold title, `.apx-field`
 * fields, full-width primary pill button, secondary link. Bottom sheet
 * on phones, centred card on desktop (existing behaviour kept).
 * Two-step register: step 1 account, step 2 referral code + country.
 * One-line errors, in place, next to the field.
 */
export default function AuthModal({ open, mode, onClose, onSignedIn }: {
  open: boolean; mode: "login" | "register"; onClose: () => void; onSignedIn: (u: MeUser) => void;
}) {
  const [tab, setTab] = useState<"login" | "register">(mode);
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [refCode, setRefCode] = useState("");
  const [country, setCountry] = useState("GH");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [totpUserId, setTotpUserId] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");

  if (!open) return null;
  const current = tab === "register" ? tab : "login";

  async function submit() {
    setError(""); setBusy(true);
    try {
      const url = current === "register" ? "/api/auth/register" : "/api/auth/login";
      const body = current === "register"
        ? { name, emailOrPhone: email, password, refCode: refCode || undefined, country }
        : { emailOrPhone: email, password };
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "Something went wrong"); return; }
      if (data.totpRequired) { setTotpUserId(data.userId); return; }
      onSignedIn(data.user);
    } catch { setError("Could not reach the server. Try again."); } finally { setBusy(false); }
  }

  async function submitTotp() {
    setError(""); setBusy(true);
    try {
      const res = await fetch("/api/auth/login/totp", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ userId: totpUserId, code: totpCode }) });
      const data = await res.json();
      if (!res.ok) { setError(data.error ?? "That code is not correct"); return; }
      onSignedIn(data.user);
    } catch { setError("Could not reach the server. Try again."); } finally { setBusy(false); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={current === "register" ? "Create account" : "Sign in"} className="mp-modal-backdrop"
      style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(4,7,14,.72)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card apx-card mp-modal-card" style={{ width: "100%", maxWidth: 440, borderRadius: "16px 16px 0 0", padding: 22, maxHeight: "92dvh", overflowY: "auto" }} >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <BrandLogo size={30} withWordmark />
          <button type="button" className="btn-ghost" style={{ minHeight: 44, minWidth: 44 }} onClick={onClose} aria-label="Close">Close</button>
        </div>
        <h2 style={{ margin: "16px 0 0", fontFamily: "var(--font-display)", fontSize: 24, fontWeight: 800 }}>
          {totpUserId ? "Two-factor code" : current === "register" ? "Create account" : "Sign in"}
        </h2>
        <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--text-2, var(--color-muted))" }}>
          {totpUserId
            ? "Enter the 6-digit code from your authenticator app."
            : current === "register"
              ? "Join MonarchPlay — cash games, coin games, jackpots."
              : "Welcome back to MonarchPlay."}
        </p>
        <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
          {(["login", "register"] as const).map((t) => {
            const active = current === t;
            return (
              <button
                key={t}
                type="button"
                className="apx-pill"
                aria-pressed={active}
                onClick={() => { setTab(t); setStep(1); setError(""); }}
                style={{
                  flex: 1,
                  minHeight: 44,
                  borderRadius: 999,
                  border: "1px solid var(--border, var(--color-line-gold))",
                  background: active ? "var(--accent, #F2C230)" : "transparent",
                  color: active ? "#231600" : "var(--text-2, var(--color-muted))",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {t === "login" ? "Sign in" : "Create account"}
              </button>
            );
          })}
        </div>

        {totpUserId ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Authenticator code</span>
              <input className="field apx-field" inputMode="numeric" value={totpCode} onChange={(e) => setTotpCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))} placeholder="123456" autoComplete="one-time-code" aria-label="Authenticator code" />
            </label>
            {error && <p className="field-error">{error}</p>}
            <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%" }} disabled={busy || totpCode.length !== 6} onClick={() => void submitTotp()}>{busy ? "Verifying…" : "Verify & sign in"}</button>
            <button type="button" className="btn-ghost" style={{ minHeight: 44 }} onClick={() => { setTotpUserId(null); setTotpCode(""); setError(""); }}>Back to sign in</button>
          </div>
        ) : current === "register" && step === 2 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Referral code (optional)</span>
              <input className="field apx-field" value={refCode} onChange={(e) => setRefCode(e.target.value.toUpperCase())} placeholder="e.g. ABC123" autoComplete="off" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Country</span>
              <select className="field apx-field" value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="GH">Ghana (GHS)</option>
                <option value="NG">Nigeria (NGN)</option>
              </select>
            </label>
            {error && <p className="field-error">{error}</p>}
            <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%" }} disabled={busy} onClick={submit}>{busy ? "Creating…" : "Create account"}</button>
            <button type="button" className="btn-ghost" style={{ minHeight: 44 }} onClick={() => setStep(1)}>Back</button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
            {current === "register" && (
              <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span className="micro-label">Name</span>
                <input className="field apx-field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
              </label>
            )}
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Email</span>
              <input className="field apx-field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Password</span>
              <input className="field apx-field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={current === "register" ? "new-password" : "current-password"} />
            </label>
            {error && <p className="field-error">{error}</p>}
            {current === "register" ? (
              <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%" }} disabled={busy || !name || !email || password.length < 6} onClick={() => setStep(2)}>Continue</button>
            ) : (
              <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%" }} disabled={busy || !email || !password} onClick={submit}>{busy ? "Signing in…" : "Sign in"}</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
