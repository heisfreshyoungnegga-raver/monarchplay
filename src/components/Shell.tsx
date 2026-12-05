"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import BrandLogo from "./BrandLogo";
import Dock from "./Dock";
import AuthModal from "./AuthModal";
import DepositModal from "./DepositModal";
import GameTile from "./GameTile";
import { SlipProvider } from "./BetSlip";
import { TILE_GAMES, ORIGINAL_SLUGS } from "@/lib/tiles";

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
  const [searchCat, setSearchCat] = useState<"all" | "originals" | "slots" | "new" | "live" | "table">("all");
  const [searchSort, setSearchSort] = useState<"name" | "max" | "min">("name");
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
  /* A deposit made through the header modal (or anywhere else that
   * broadcasts it) credits server-side — refetch /api/auth/me so the
   * header balance chip never shows a stale amount. Same pattern as
   * the signed-out listener above. */
  useEffect(() => {
    const onDeposited = () => refreshMe();
    window.addEventListener("monarchplay:deposited", onDeposited);
    return () => window.removeEventListener("monarchplay:deposited", onDeposited);
  }, []);
  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);
  /* The homepage join band opens the register modal through this
   * event (it cannot reach this component's state directly). Escape
   * closes the Explore search overlay. */
  useEffect(() => {
    const onOpenAuth = () => { setAuthMode("register"); setAuthOpen(true); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSearchOpen(false); };
    window.addEventListener("monarchplay:open-auth", onOpenAuth);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("monarchplay:open-auth", onOpenAuth);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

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

  /* Explore search — full-screen overlay (BitStarz-inspired, obs 5):
   * big field, icon category chips, sort dropdown, dense tile grid.
   * Real catalogue only; no "popular" claim — when the query is empty
   * the list is simply the catalogue in the chosen category/sort. */
  const exploreResults = (() => {
    const query = q.trim().toLowerCase();
    const out = TILE_GAMES.filter((g) => {
      if (query && !g.name.toLowerCase().includes(query)) return false;
      if (searchCat === "originals") return ORIGINAL_SLUGS.includes(g.slug);
      if (searchCat === "slots") return !!g.meta.slots;
      if (searchCat === "new") return g.meta.badge === "new";
      if (searchCat === "live") return g.meta.tag === "live";
      if (searchCat === "table") return g.meta.tag === "table" || g.meta.tag === "live";
      return true;
    });
    if (searchSort === "name") out.sort((a, b) => a.name.localeCompare(b.name));
    if (searchSort === "max") out.sort((a, b) => b.maxMultiplier - a.maxMultiplier);
    if (searchSort === "min") out.sort((a, b) => a.meta.min.localeCompare(b.meta.min));
    return out;
  })();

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

        </header>

        {/* Explore search overlay — full-screen (obs 5). Rendered as a
            sibling of the header, not inside it: the header's
            backdrop-filter would make a fixed child position relative
            to the header instead of the viewport. */}
        {searchOpen && (
          <div className="mp-explore" role="dialog" aria-modal="true" aria-label="Explore games">
            <div className="rg-wrap" style={{ paddingTop: 20, paddingBottom: 120 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 16 }}>
                <h2 style={{ fontFamily: "var(--font-display)", fontSize: 26, textTransform: "uppercase", margin: 0, flex: 1 }}>Explore <em style={{ fontStyle: "normal", color: "var(--color-gold)" }}>games</em></h2>
                <button type="button" className="apx-icon-btn" aria-label="Close search" onClick={() => setSearchOpen(false)}
                  style={{ width: 44, height: 44, fontSize: 22, lineHeight: 1 }}>
                  ×
                </button>
              </div>
              <input ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find a game…" aria-label="Search games"
                className="mp-explore-field" />
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 14 }} role="group" aria-label="Filter games">
                {(["all", "originals", "slots", "new", "live", "table"] as const).map((c) => (
                  <button key={c} type="button" className="fchip" aria-pressed={searchCat === c} onClick={() => setSearchCat(c)}>
                    {c === "all" ? "All" : c === "originals" ? "Originals" : c === "slots" ? "Slots" : c === "new" ? "New" : c === "live" ? "Live" : "Table"}
                  </button>
                ))}
                <label style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 13, color: "var(--text-2)", marginLeft: "auto" }}>
                  Sort
                  <select className="field apx-field" style={{ width: "auto", padding: "7px 9px", fontSize: 13, minHeight: 44 }} value={searchSort}
                    onChange={(e) => setSearchSort(e.target.value as "name" | "max" | "min")} aria-label="Sort games">
                    <option value="name">Name A–Z</option>
                    <option value="max">Highest max win</option>
                    <option value="min">Lowest min stake</option>
                  </select>
                </label>
              </div>
              <p style={{ margin: "16px 0 12px", fontSize: 13, color: "var(--text-3)", fontWeight: 700 }}>
                {exploreResults.length} of {TILE_GAMES.length} games
              </p>
              {exploreResults.length === 0 ? (
                <div className="card" style={{ padding: 24, textAlign: "center" }}>
                  <p style={{ margin: "0 0 12px", fontWeight: 700 }}>No games match that search.</p>
                  <button type="button" className="btn-gold" onClick={() => { setQ(""); setSearchCat("all"); }}>Clear search</button>
                </div>
              ) : (
                <div className="mp-explore-grid">
                  {exploreResults.slice(0, 12).map((g) => <GameTile key={g.slug} game={g} />)}
                </div>
              )}
              {exploreResults.length > 12 && (
                <div style={{ marginTop: 16, textAlign: "center" }}>
                  <Link href="/games" onClick={() => setSearchOpen(false)} className="btn-glass" style={{ textDecoration: "none" }}>
                    See all {exploreResults.length} games
                  </Link>
                </div>
              )}
            </div>
          </div>
        )}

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
