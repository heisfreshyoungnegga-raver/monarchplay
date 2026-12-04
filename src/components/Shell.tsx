"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import BrandLogo from "./BrandLogo";
import Dock from "./Dock";
import AuthModal from "./AuthModal";
import DepositModal from "./DepositModal";

export interface MeUser { id: string; name: string; cash: number; coins: number; sim: number; role: string; currency: string }

const NAV = [
  { href: "/", label: "Home" },
  { href: "/games", label: "Games" },
  { href: "/wallet", label: "Wallet" },
  { href: "/account", label: "Account" },
  { href: "/admin", label: "Admin" },
  { href: "/owner", label: "Owner" },
];

/**
 * MonarchPlay shell — WAY different from Royale Gold on purpose (layout brief):
 * phones get a slim top bar + fixed bottom tab bar; desktop gets a left
 * sidebar rail with nav, balance and Deposit. No top-centre nav anywhere.
 */
export default function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<MeUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/auth/me").then((r) => r.json()).then((d) => { if (!cancelled) setMe(d.user ?? null); }).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const openAuth = (mode: "login" | "register") => { setAuthMode(mode); setAuthOpen(true); };

  return (
    <div style={{ minHeight: "100dvh" }}>
      {/* Desktop left sidebar rail */}
      <aside className="hidden lg:flex" style={{ position: "fixed", top: 0, left: 0, bottom: 0, width: 248, flexDirection: "column", gap: 8, padding: "20px 16px", borderRight: "1px solid var(--color-line-gold)", background: "var(--color-navy-2)", zIndex: 50 }}>
        <Link href="/" style={{ textDecoration: "none", marginBottom: 12 }}><BrandLogo size={30} withWordmark /></Link>
        {NAV.map((n) => {
          const active = pathname === n.href || (n.href !== "/" && pathname.startsWith(n.href));
          return (
            <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
              style={{ padding: "11px 14px", borderRadius: 12, textDecoration: "none", fontWeight: 700, fontSize: 15, color: active ? "#231600" : "var(--color-ice)", background: active ? "linear-gradient(180deg,#FFD964,#D9A41C)" : "transparent" }}>
              {n.label}
            </Link>
          );
        })}
        <div style={{ marginTop: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
          {me ? (
            <div className="card-flat" style={{ padding: 14 }}>
              <div className="micro-label">Balance</div>
              <div style={{ fontSize: 22, fontWeight: 800, color: "var(--color-gold)", fontVariantNumeric: "tabular-nums" }}>GH₵ {me.cash.toFixed(2)}</div>
              <div style={{ fontSize: 13, color: "var(--color-muted)" }}>{me.coins.toLocaleString()} coins</div>
            </div>
          ) : (
            <div className="card-flat" style={{ padding: 14, fontSize: 13, color: "var(--color-muted)" }}>Sign in to see your balance.</div>
          )}
          <button type="button" className="btn-gold" style={{ width: "100%" }} onClick={() => (me ? setDepositOpen(true) : openAuth("login"))}>Deposit</button>
          {!me && <button type="button" className="btn-glass" style={{ width: "100%" }} onClick={() => openAuth("login")}>Sign in</button>}
        </div>
      </aside>

      {/* Mobile slim top bar */}
      <header className="lg:hidden" style={{ position: "sticky", top: 0, zIndex: 50, background: "rgba(7,13,26,.92)", backdropFilter: "blur(12px)", borderBottom: "1px solid var(--color-line-gold)" }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 16px", minHeight: 56 }}>
          <Link href="/" style={{ textDecoration: "none" }}><BrandLogo size={26} withWordmark /></Link>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {me && <span style={{ fontWeight: 800, color: "var(--color-gold)", fontVariantNumeric: "tabular-nums", fontSize: 14 }}>GH₵ {me.cash.toFixed(2)}</span>}
            <button type="button" className="btn-gold" style={{ minHeight: 40, padding: "8px 14px", fontSize: 14 }} onClick={() => (me ? setDepositOpen(true) : openAuth("login"))}>Deposit</button>
            {!me && <button type="button" className="btn-ghost" onClick={() => openAuth("login")}>Sign in</button>}
          </div>
        </div>
      </header>

      <main className="lg:pl-[248px]">
        <div style={{ paddingBottom: 76 }} className="lg:pb-0">{children}</div>
      </main>

      <Dock />
      <AuthModal open={authOpen} mode={authMode} onClose={() => setAuthOpen(false)} onSignedIn={(u) => { setMe(u); setAuthOpen(false); }} />
      <DepositModal open={depositOpen} onClose={() => setDepositOpen(false)} signedIn={!!me} onNeedAuth={() => { setDepositOpen(false); openAuth("login"); }} />
    </div>
  );
}
