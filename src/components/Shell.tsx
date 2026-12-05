"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import BrandLogo from "./BrandLogo";
import Dock from "./Dock";
import AuthModal from "./AuthModal";
import DepositModal from "./DepositModal";
import { SlipProvider } from "./BetSlip";
import { TILE_GAMES } from "@/lib/tiles";

export interface MeUser { id: string; name: string; cash: number; coins: number; sim: number; role: string; currency: string }

const NAV = [
  { href: "/sports", label: "Sports" },
  { href: "/live", label: "Live" },
  { href: "/games", label: "Games" },
  { href: "/scores", label: "Scores" },
  { href: "/my-bets", label: "My Bets" },
  { href: "/promotions", label: "Promotions" },
];

const MENU_LINKS = [
  { href: "/", label: "Home" },
  ...NAV,
  { href: "/jackpots", label: "Jackpots" },
  { href: "/my-matches", label: "My Matches" },
  { href: "/wallet", label: "Wallet" },
  { href: "/account", label: "Account" },
  { href: "/settings", label: "Settings" },
];

/**
 * Staff links are appended only for staff roles — a plain user (or a
 * signed-out visitor) must never see anything about admin (portal
 * separation, 2026-12-05). `me` is null until /api/auth/me resolves,
 * so the links stay hidden until the role is confirmed (fail closed).
 * Owner implies admin: owners see both, admins see Admin only.
 */
function staffMenuLinks(role: string | undefined): { href: string; label: string }[] {
  if (role === "owner") return [{ href: "/admin", label: "Admin" }, { href: "/owner", label: "Owner" }];
  if (role === "admin") return [{ href: "/admin", label: "Admin" }];
  return [];
}

/**
 * MonarchPlay shell — ROYALE GOLD: slim sticky header (60px, midnight,
 * gold hairline), logo + wordmark left, Sports / Live / Games / Scores /
 * My Bets / Promotions centre (desktop), balance chip (cash + coins) +
 * gold Deposit button + avatar/menu right. Mobile: logo, balance,
 * Deposit, hamburger — centre nav lives in the hamburger panel.
 * Dark only — no theme toggle. The bet slip provider wraps the app.
 */
export default function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<MeUser | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState("");
  const searchRef = useRef<HTMLInputElement>(null);

  const refreshMe = () => {
    fetch("/api/auth/me").then((r) => r.json()).then((d) => setMe(d.user ?? null)).catch(() => {});
  };
  useEffect(() => { refreshMe(); }, []);
  /* Account page logs out by broadcasting this event (it cannot reach
   * this component's state directly) — clear the header on receipt. */
  useEffect(() => {
    const onSignedOut = () => setMe(null);
    window.addEventListener("monarchplay:signed-out", onSignedOut);
    return () => window.removeEventListener("monarchplay:signed-out", onSignedOut);
  }, []);
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  const openAuth = (mode: "login" | "register") => { setAuthMode(mode); setAuthOpen(true); setMenuOpen(false); };

  /** Log out — POST /api/auth/logout clears the session cookie, then
   * the header flips to the signed-out state and the user lands on
   * home. Full logout must be reachable: before this there was no
   * logout control anywhere in the UI (2026-12-05). */
  const logOut = async () => {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    setMe(null);
    setMenuOpen(false);
    router.push("/");
    router.refresh();
  };

  const results = q.trim()
    ? TILE_GAMES.filter((g) => g.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6)
    : [];

  return (
    <SlipProvider>
      <div style={{ minHeight: "100dvh" }}>
        <header style={{ position: "sticky", top: 0, zIndex: 50, background: "var(--bg-header)", borderBottom: "1px solid var(--border)", backdropFilter: "blur(12px)", boxShadow: "0 8px 24px rgba(0,0,0,.5)" }}>
          <div className="rg-wrap mp-header-row" style={{ display: "flex", alignItems: "center", gap: 16, minHeight: 60 }}>
            <Link href="/" style={{ textDecoration: "none", flex: "none" }}><BrandLogo size={28} withWordmark /></Link>

            {/* Centre nav — desktop only */}
            <nav aria-label="Primary" className="hidden lg:flex" style={{ alignItems: "center", gap: 20, marginLeft: 8 }}>
              {NAV.map((n) => {
                const active = pathname === n.href || (n.href !== "/" && pathname.startsWith(n.href));
                return (
                  <Link key={n.href} href={n.href} aria-current={active ? "page" : undefined}
                    style={{ fontSize: 13.5, fontWeight: 700, color: active ? "var(--color-gold-2)" : "var(--text-2)", textDecoration: "none", whiteSpace: "nowrap" }}>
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
              {me && (
                <Link href="/wallet" style={{ textDecoration: "none", display: "flex", alignItems: "center", gap: 8, whiteSpace: "nowrap" }}>
                  <span style={{ fontWeight: 800, color: "var(--gold-text)", fontVariantNumeric: "tabular-nums", fontSize: 14 }}>GH₵ {me.cash.toFixed(2)}</span>
                  {/* .mp-balance-coins — hidden below 480px (narrow-header
                      fix, 2026-12-05): cash alone is enough on a phone,
                      and the coins span is what pushed Deposit off-screen. */}
                  <span className="mp-balance-coins" style={{ fontWeight: 800, color: "var(--text-2)", fontVariantNumeric: "tabular-nums", fontSize: 13 }}>{me.coins.toLocaleString()} coins</span>
                </Link>
              )}
              {me ? (
                <button type="button" className="btn-gold mp-deposit-btn" style={{ minHeight: 44, padding: "10px 16px" }} onClick={() => setDepositOpen(true)}>Deposit</button>
              ) : (
                <>
                  <button type="button" className="btn-glass apx-hide-sm" style={{ minHeight: 44, padding: "10px 16px" }} onClick={() => openAuth("login")}>Login</button>
                  <button type="button" className="btn-gold" style={{ minHeight: 44, padding: "10px 16px" }} onClick={() => openAuth("register")}>Join</button>
                </>
              )}
              {/* Hamburger — all nav on small screens */}
              <button type="button" className="apx-icon-btn lg:hidden" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen} onClick={() => setMenuOpen((v) => !v)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                  {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
                </svg>
              </button>
            </div>
          </div>

          {/* Hamburger panel */}
          {menuOpen && (
            <nav aria-label="Menu" className="mp-pop-in" style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 16px 12px" }}>
              {[...MENU_LINKS, ...staffMenuLinks(me?.role)].map((n) => {
                const active = pathname === n.href || (n.href !== "/" && pathname.startsWith(n.href));
                return (
                  <Link key={n.href} href={n.href} onClick={() => setMenuOpen(false)}
                    style={{ display: "block", padding: "11px 4px", fontWeight: 700, fontSize: 15, color: active ? "var(--color-gold-2)" : "var(--text)", textDecoration: "none", borderBottom: "1px solid var(--border-soft)" }}>
                    {n.label}
                  </Link>
                );
              })}
              {me && (
                <button type="button" onClick={() => void logOut()}
                  style={{ display: "block", width: "100%", textAlign: "left", padding: "11px 4px", fontWeight: 700, fontSize: 15, color: "var(--lose, var(--color-lose))", background: "transparent", border: 0, borderBottom: "1px solid var(--border-soft)", cursor: "pointer", font: "inherit" }}>
                  Log out
                </button>
              )}
            </nav>
          )}

          {/* Search popover — real results from the 46-game catalogue */}
          {searchOpen && (
            <div style={{ position: "absolute", top: "100%", left: 0, right: 0, zIndex: 60 }}>
              <div className="rg-wrap" style={{ paddingTop: 8, paddingBottom: 12 }}>
                <div className="apx-card mp-pop-in" style={{ padding: 12 }}>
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
          <div style={{ paddingBottom: 76 }} className="lg:pb-0 mp-main">{children}</div>
        </main>

        <Dock />
        <AuthModal open={authOpen} mode={authMode} onClose={() => setAuthOpen(false)} onSignedIn={(u) => { setMe(u); setAuthOpen(false); }} />
        <DepositModal open={depositOpen} onClose={() => setDepositOpen(false)} signedIn={!!me} onNeedAuth={() => { setDepositOpen(false); openAuth("login"); }} onDeposited={refreshMe} />
      </div>
    </SlipProvider>
  );
}
