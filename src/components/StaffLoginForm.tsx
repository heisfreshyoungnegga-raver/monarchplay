"use client";

import { useState } from "react";
import Link from "next/link";
import BrandLogo from "./BrandLogo";

/**
 * Staff login form — used by /admin/login and /owner/login. Dark
 * MonarchPlay card (midnight/gold, Anton/Outfit), no player shell, no
 * sign-up, no forgot-password, no link back to the player site.
 *
 * Login goes through the normal /api/auth/login route (same checks,
 * same rate limit, same TOTP step). The role is checked AFTER login:
 * if the account's role cannot open this portal, the session the
 * login just created is cleared again straight away (POST
 * /api/auth/logout) and a plain "This login is for …" error is shown
 * — a wrong-role attempt never leaves the visitor signed in.
 */
export default function StaffLoginForm({ expectedRole, portalHref }: {
  expectedRole: "admin" | "owner";
  portalHref: "/admin" | "/owner";
}) {
  const isOwner = expectedRole === "owner";
  const portalLabel = isOwner ? "Owner" : "Admin";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [totpUserId, setTotpUserId] = useState<string | null>(null);
  const [totpCode, setTotpCode] = useState("");

  function roleAllowed(role: string): boolean {
    return isOwner ? role === "owner" : role === "admin" || role === "owner";
  }

  /** A wrong-role login must not leave a session behind: clear the
   * cookie the login just set, then explain which login fits. */
  async function rejectWrongRole(role: string) {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setError(
      role === "user"
        ? `This login is for ${portalLabel}s — that account is a Player account. Players sign in from the MonarchPlay site.`
        : `This login is for ${portalLabel}s — that account is an Admin account. Use the Admin login instead.`,
    );
  }

  async function afterLogin(user: { role: string }) {
    if (roleAllowed(user.role)) {
      // Full page load so the header remounts signed in (balance,
      // Deposit, staff menu) — the header only fetches /api/auth/me
      // on mount, so a client-side push would leave it showing
      // Login/Join while the portal itself is already open.
      window.location.assign(portalHref);
      return;
    }
    await rejectWrongRole(user.role);
  }

  async function submit() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ emailOrPhone: email, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? "Something went wrong"); return; }
      if (data.totpRequired) { setTotpUserId(data.userId); return; }
      await afterLogin(data.user);
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function submitTotp() {
    setError("");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/login/totp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: totpUserId, code: totpCode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? "That code is not correct"); return; }
      await afterLogin(data.user);
    } catch {
      setError("Could not reach the server. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      className="card apx-card"
      style={{
        width: "min(440px, calc(100vw - 32px))",
        boxSizing: "border-box",
        borderRadius: 18,
        padding: 24,
        margin: "auto",
      }}
    >
      <BrandLogo size={30} withWordmark />
      <h1 style={{ margin: "16px 0 0", fontFamily: "var(--font-display)", fontSize: 26, fontWeight: 800, textTransform: "uppercase", letterSpacing: ".02em" }}>
        {portalLabel} Login
      </h1>
      <p style={{ margin: "4px 0 0", fontSize: 14, color: "var(--text-2, var(--color-muted))" }}>
        {isOwner
          ? "Staff only — the whole business: staff, games, money."
          : "Staff only — your commission and payout requests."}
      </p>

      {totpUserId ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 18 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="micro-label">Authenticator code</span>
            <input
              className="field apx-field"
              inputMode="numeric"
              value={totpCode}
              onChange={(e) => setTotpCode(e.target.value.replace(/[^0-9]/g, "").slice(0, 6))}
              placeholder="123456"
              autoComplete="one-time-code"
              aria-label="Authenticator code"
            />
          </label>
          {error && <p className="field-error">{error}</p>}
          <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%" }} disabled={busy || totpCode.length !== 6} onClick={() => void submitTotp()}>
            {busy ? "Verifying…" : "Verify & sign in"}
          </button>
          <button type="button" className="btn-ghost" style={{ minHeight: 44 }} onClick={() => { setTotpUserId(null); setTotpCode(""); setError(""); }}>
            Back to sign in
          </button>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: 18 }}>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="micro-label">Email</span>
            <input
              className="field apx-field"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
            />
          </label>
          <label style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <span className="micro-label">Password</span>
            <input
              className="field apx-field"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your staff password"
              autoComplete="current-password"
              onKeyDown={(e) => { if (e.key === "Enter") void submit(); }}
            />
          </label>
          {error && <p className="field-error">{error}</p>}
          <button type="button" className="btn-gold apx-btn-primary" style={{ width: "100%" }} disabled={busy || !email || !password} onClick={() => void submit()}>
            {busy ? "Signing in…" : `Sign in as ${portalLabel}`}
          </button>
        </div>
      )}

      <p style={{ margin: "18px 0 0", fontSize: 13, color: "var(--text-2, var(--color-muted))", textAlign: "center" }}>
        {isOwner ? (
          <>Admin? <Link href="/admin/login" style={{ color: "var(--gold-text, var(--color-gold-2))", fontWeight: 700 }}>Use the Admin login</Link></>
        ) : (
          <>Owner? <Link href="/owner/login" style={{ color: "var(--gold-text, var(--color-gold-2))", fontWeight: 700 }}>Use the Owner login</Link></>
        )}
      </p>
    </div>
  );
}
