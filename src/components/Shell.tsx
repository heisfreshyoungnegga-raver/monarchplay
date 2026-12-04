"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import BrandLogo from "./BrandLogo";
import Dock from "./Dock";
import AuthModal from "./AuthModal";
import DepositModal from "./DepositModal";
import { TILE_GAMES } from "@/lib/tiles";

export interface MeUser { id: string; name: string; cash: number; coins: number; sim: number; role: string; currency: string }

const NAV = [
  { href: "/", label: "Home" },
  { href: "/games", label: "Games" },
  { href: "/promotions", label: "Promotions" },
  { href: "/jackpots", label: "Jackpots" },
  { href: "/wallet", label: "Wallet" },
  { href: "/account", label: "Account" },
  { href: "/admin", label: "Admin" },
  { href: "/owner", label: "Owner" },
];

/**
 * MonarchPlay shell — APEX LOOK: a top header like ApexBet's (logo left,
 * nav centre, search + theme toggle + Login/Join right, centred 1040px
 * column, sticky, ~60px). No left sidebar anywhere. The theme toggle flips
 * data-theme between dark Sapphire Court (approved default) and ApexBet
 * light; the palette lives in globals.css, one file.
 */
export default function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [me, setMe] = useState<MeUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const refreshMe = () => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user ?? null)).catch(() => {});
  };
  useEffect(() => {
    refreshMe();
    // The pre-paint script in layout.tsx already applied the saved theme to
    // <html>; mirror it into state (deferred, so the effect stays a sync
    // point for external systems rather than a cascading render).
    queueMicrotask(() => {
      try {
        if (document.documentElement.getAttribute("data-theme") === "light") setTheme("light");
      } catch { /* private mode — stay dark */ }
    });
  }, []);
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("mp-theme", next); } catch { /* ignore */ }
  };

  const openAuth = (mode: "login" | "register") => { setAuthMode(mode); setAuthOpen(true); };

  const results = q.trim()
    ? TILE_GAMES.filter((g) => g.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6)
    : [];

  return (
    <div style={{ minHeight: "100dvh" }}>
      {/* ApexBet-style top header */}
      <header style={{ position: "sticky", top: 0, zIndex: 50, background: "var(--bg-header)", borderBottom: "1px solid var(--border-soft)", backdropFilter: "blur(12px)" }}>
        <div className="apx-wrap" style={{ display: "flex", alignItems: "center", gap: 16, minHeight: 60 }}>
          <Link href="/" style={{ textDecoration: "none", flex: "none" }}><BrandLogo size={28} withWordmark /></Link>

          {/* Centre nav — desktop only */}
          <nav aria-label="Primary" className="hidden lg:flex" style={{ alignItems: "center", gap: 20, marginLeft: 8 }}>
            {NAV.map((n) => {
              const active = pathname === n.href || (n.href !== "/" && pathname.startsWith(n.href));
              return (
                <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                  style={{ fontSize: 13.5, fontWeight: 600, color: active ? "var(--accent-text)" : "var(--text-2)", textDecoration: "none", whiteSpace: "nowrap" }}>
                  {n.label}
                </Link>
              );
            })}
          </nav>

          <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
            {/* Search */}
            <button type="button" className="apx-icon-btn apx-hide-xs" aria-label="Search games" aria-expanded={searchOpen} onClick={() => setSearchOpen((v) => !v)}>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
            </button>
            {/* Theme toggle */}
            <button type="button" className="apx-icon-btn" aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"} onClick={toggleTheme}>
              {theme === "dark" ? (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
              ) : (
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z" /></svg>
              )}
            </button>
            {me && (
              <span style={{ fontWeight: 800, color: "var(--gold-text)", fontVariantNumeric: "tabular-nums", fontSize: 14, whiteSpace: "nowrap" }}>GH₵ {me.cash.toFixed(2)}</span>
            )}
            {me ? (
              <button type="button" className="apx-btn-primary" onClick={() => setDepositOpen(true)}>Deposit</button>
            ) : (
              <>
                <button type="button" className="apx-btn-secondary apx-hide-sm" onClick={() => openAuth("login")}>Login</button>
                <button type="button" className="apx-btn-primary" onClick={() => openAuth("register")}>Join</button>
              </>
            )}
          </div>
        </div>

        {/* Search popover — real results from the 46-game catalogue */}
        {searchOpen && (
          <div style={{ position: "absolute", top: "100%", left: 0, right: 0, zIndex: 60 }}>
            <div className="apx-wrap" style={{ paddingTop: 8, paddingBottom: 12 }}>
              <div className="apx-card" style={{ padding: 12 }}>
                <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search 46 games…" aria-label="Search games"
                  style={{ width: "100%", background: "var(--field-bg)", border: "1px solid var(--border)", borderRadius: 10, color: "var(--text)", padding: "10px 12px", font: "inherit", fontSize: 16, outline: "none" }} />
                {q.trim() !== "" && (
                  <div style={{ marginTop: 8 }}>
                    {results.length === 0 ? (
                      <p style={{ margin: "8px 4px", fontSize: 14, color: "var(--text-2)" }}>No games match “{q.trim()}”.</p>
                    ) : (
                      results.map((g) => (
                        <Link key={g.slug} href={`/games/${g.slug}`} onClick={() => { setSearchOpen(false); setQ(""); }}
                          style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 8px", borderRadius: 8, textDecoration: "none", color: "var(--text)", fontWeight: 700, fontSize: 14 }}>
                          <span style={{ color: "var(--accent-text)", fontSize: 12, fontWeight: 800, textTransform: "uppercase" }}>{g.meta.tag}</span>
                          {g.name}
                          <span style={{ marginLeft: "auto", fontSize: 12, color: "var(--text-3)", fontWeight: 600 }}>Min {g.meta.min}</span>
                        </Link>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>
            <button type="button" aria-label="Close search" onClick={() => setSearchOpen(false)}
              style={{ position: "fixed", inset: 0, zIndex: -1, background: "transparent", border: 0, cursor: "default" }} />
          </div>
        )}
      </header>

      <main>
        <div style={{ paddingBottom: 76 }} className="lg:pb-0">{children}</div>
      </main>

      <Dock />
      <AuthModal open={authOpen} mode={authMode} onClose={() => setAuthOpen(false)} onSignedIn={(u) => { setMe(u); setAuthOpen(false); }} />
      <DepositModal open={depositOpen} onClose={() => setDepositOpen(false)} signedIn={!!me} onNeedAuth={() => { setDepositOpen(false); openAuth("login"); }} onDeposited={refreshMe} />
    </div>
  );
}
