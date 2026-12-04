"use client";

import { useState } from "react";
import BrandLogo from "./BrandLogo";
import type { MeUser } from "./Shell";

/**
 * Auth shell — bottom sheet on phones, centred card on desktop.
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
      onSignedIn(data.user);
    } catch { setError("Could not reach the server. Try again."); } finally { setBusy(false); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label={current === "register" ? "Create account" : "Sign in"}
      style={{ position: "fixed", inset: 0, zIndex: 100, background: "rgba(4,7,14,.72)", display: "flex", alignItems: "flex-end", justifyContent: "center" }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="card" style={{ width: "100%", maxWidth: 440, borderRadius: "18px 18px 0 0", padding: 22 }} >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <BrandLogo size={30} withWordmark />
          <button type="button" className="btn-ghost" onClick={onClose} aria-label="Close">Close</button>
        </div>
        <div style={{ display: "flex", gap: 8, marginTop: 18 }}>
          {(["login", "register"] as const).map((t) => (
            <button key={t} type="button" onClick={() => { setTab(t); setStep(1); setError(""); }}
              style={{ flex: 1, minHeight: 44, borderRadius: 12, border: "1px solid var(--color-line-gold)", background: current === t ? "linear-gradient(180deg,#FFD964,#D9A41C)" : "transparent", color: current === t ? "#231600" : "var(--color-ice)", fontWeight: 800, cursor: "pointer" }}>
              {t === "login" ? "Sign in" : "Create account"}
            </button>
          ))}
        </div>

        {current === "register" && step === 2 ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Referral code (optional)</span>
              <input className="field" value={refCode} onChange={(e) => setRefCode(e.target.value.toUpperCase())} placeholder="MP-DEMO1" autoComplete="off" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Country</span>
              <select className="field" value={country} onChange={(e) => setCountry(e.target.value)}>
                <option value="GH">Ghana (GHS)</option>
                <option value="NG">Nigeria (NGN)</option>
              </select>
            </label>
            {error && <p className="field-error">{error}</p>}
            <button type="button" className="btn-gold" disabled={busy} onClick={submit}>{busy ? "Creating…" : "Create account"}</button>
            <button type="button" className="btn-ghost" onClick={() => setStep(1)}>Back</button>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 16 }}>
            {current === "register" && (
              <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <span className="micro-label">Name</span>
                <input className="field" value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" />
              </label>
            )}
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Email</span>
              <input className="field" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" />
            </label>
            <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <span className="micro-label">Password</span>
              <input className="field" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="At least 6 characters" autoComplete={current === "register" ? "new-password" : "current-password"} />
            </label>
            {error && <p className="field-error">{error}</p>}
            {current === "register" ? (
              <button type="button" className="btn-gold" disabled={busy || !name || !email || password.length < 6} onClick={() => setStep(2)}>Continue</button>
            ) : (
              <button type="button" className="btn-gold" disabled={busy || !email || !password} onClick={submit}>{busy ? "Signing in…" : "Sign in"}</button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
