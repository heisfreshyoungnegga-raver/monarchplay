"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSlip } from "./BetSlip";

const TABS_LEFT = [
  { href: "/", label: "Home", icon: "M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z" },
  { href: "/games", label: "Games", icon: "M6 3 H18 V7 H6 Z M6 10 H11 V14 H6 Z M13 10 H18 V14 H13 Z M6 17 H11 V21 H6 Z M13 17 H18 V21 H13 Z" },
];
const TABS_RIGHT = [
  { href: "/wallet", label: "Wallet", icon: "M3 7 H21 V19 H3 Z M3 10 H21 M6 15 H10" },
  { href: "/account", label: "Account", icon: "M12 12 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M5 20 C5 16 19 16 19 20" },
];

/**
 * Mobile-first bottom tab bar — ROYALE GOLD: a raised gold Play button
 * in the centre of the bar. Bar itself is the header surface; the
 * active tab is gold. Desktop uses the top header.
 *
 * Bet-slip bar (390px FAB fix, 2026-12-05): while the slip has
 * selections and the sheet is closed, a full-width gold "Bet slip · n"
 * bar sits directly on top of the tab row, inside this fixed nav —
 * i.e. inside the reserved bottom chrome band, never floating over
 * the content. The floating pill (BetSlip.tsx) is desktop-only now:
 * it sat 84px up, right where match rows enter the viewport while
 * scrolling, and covered the last rows' X and 2 odds buttons. The
 * bar is the only way to open the slip on mobile; it hides while
 * the sheet is open (the sheet covers the dock). While the bar shows,
 * the Play button drops flush (no raised bump) so its top does not
 * poke into the bar. Clearance for the taller chrome stack comes
 * from the .mp-has-slip body class (BetSlip.tsx toggles it).
 */
export default function Dock() {
  const pathname = usePathname();
  const { selections, sheetOpen, openSlip } = useSlip();
  const showSlipBar = selections.length > 0 && !sheetOpen;
  const tab = (t: { href: string; label: string; icon: string }) => {
    const active = pathname === t.href || (t.href !== "/" && pathname.startsWith(t.href));
    return (
      <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}
        style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "10px 0 9px", color: active ? "var(--accent-text)" : "var(--text-2)", textDecoration: "none", fontSize: 11, fontWeight: 700, minHeight: 56, flex: 1 }}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
        {t.label}
      </Link>
    );
  };
  return (
    <nav aria-label="Primary" className="lg:hidden" style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 60, background: "var(--bg-header)", backdropFilter: "blur(12px)", borderTop: "1px solid var(--border-soft)" }}>
      {showSlipBar && (
        <button type="button" onClick={openSlip} aria-label={`Open bet slip, ${selections.length} selections`}
          style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, width: "100%", minHeight: 52, padding: "0 16px", border: 0, borderBottom: "1px solid var(--border-soft)", background: "linear-gradient(180deg, var(--color-gold-2), var(--color-gold-3))", color: "#231600", fontWeight: 800, fontSize: 15, cursor: "pointer", font: "inherit" }}>
          Bet slip
          <span style={{ minWidth: 22, height: 22, borderRadius: 999, background: "#070812", color: "#ffd964", display: "grid", placeItems: "center", fontSize: 12, padding: "0 5px" }}>{selections.length}</span>
        </button>
      )}
      <div style={{ display: "flex", alignItems: "flex-end", paddingBottom: "env(safe-area-inset-bottom)" }}>
        {TABS_LEFT.map(tab)}
        <Link href="/games" aria-label="Play now"
          style={{ flex: "none", width: 60, height: 60, margin: showSlipBar ? "0 6px 6px" : "-22px 6px 6px", borderRadius: 999, border: "3px solid var(--color-navy)", background: "linear-gradient(180deg,#FFD964,#D9A41C)", color: "#231600", display: "grid", placeItems: "center", boxShadow: "0 8px 20px rgba(242,194,48,.4)", textDecoration: "none" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </Link>
        {TABS_RIGHT.map(tab)}
      </div>
    </nav>
  );
}
