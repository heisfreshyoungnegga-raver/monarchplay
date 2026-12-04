"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS_LEFT = [
  { href: "/", label: "Home", icon: "M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z" },
  { href: "/games", label: "Games", icon: "M6 3 H18 V7 H6 Z M6 10 H11 V14 H6 Z M13 10 H18 V14 H13 Z M6 17 H11 V21 H6 Z M13 17 H18 V21 H13 Z" },
];
const TABS_RIGHT = [
  { href: "/wallet", label: "Wallet", icon: "M3 7 H21 V19 H3 Z M3 10 H21 M6 15 H10" },
  { href: "/account", label: "Account", icon: "M12 12 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M5 20 C5 16 19 16 19 20" },
];

/**
 * Mobile-first bottom tab bar — APEX LOOK: ApexBet's floating circular
 * action button, as a raised gold Play button in the centre of the bar.
 * Bar itself is the header surface; the active tab is the accent colour
 * (ApexBet's active nav is blue), not gold. Desktop uses the top header.
 */
export default function Dock() {
  const pathname = usePathname();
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
      <div style={{ display: "flex", alignItems: "flex-end", paddingBottom: "env(safe-area-inset-bottom)" }}>
        {TABS_LEFT.map(tab)}
        <Link href="/games" aria-label="Play now"
          style={{ flex: "none", width: 60, height: 60, margin: "-22px 6px 6px", borderRadius: 999, border: "3px solid var(--color-navy)", background: "linear-gradient(180deg,#FFD964,#D9A41C)", color: "#231600", display: "grid", placeItems: "center", boxShadow: "0 8px 20px rgba(242,194,48,.4)", textDecoration: "none" }}>
          <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
        </Link>
        {TABS_RIGHT.map(tab)}
      </div>
    </nav>
  );
}
