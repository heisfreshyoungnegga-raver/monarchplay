"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Home", icon: "M4 11 L12 4 L20 11 V20 H14 V14 H10 V20 H4 Z" },
  { href: "/games", label: "Games", icon: "M6 3 H18 V7 H6 Z M6 10 H11 V14 H6 Z M13 10 H18 V14 H13 Z M6 17 H11 V21 H6 Z M13 17 H18 V21 H13 Z" },
  { href: "/wallet", label: "Wallet", icon: "M3 7 H21 V19 H3 Z M3 10 H21 M6 15 H10" },
  { href: "/account", label: "Account", icon: "M12 12 m-4 0 a4 4 0 1 0 8 0 a4 4 0 1 0 -8 0 M5 20 C5 16 19 16 19 20" },
];

/** Mobile-first bottom tab bar. Desktop uses the sidebar instead (see Shell). */
export default function Dock() {
  const pathname = usePathname();
  return (
    <nav aria-label="Primary" className="lg:hidden" style={{ position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 60, background: "rgba(7,13,26,.92)", backdropFilter: "blur(12px)", borderTop: "1px solid var(--color-line-gold)" }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", paddingBottom: "env(safe-area-inset-bottom)" }}>
        {TABS.map((t) => {
          const active = pathname === t.href || (t.href !== "/" && pathname.startsWith(t.href));
          return (
            <Link key={t.href} href={t.href} aria-current={active ? "page" : undefined}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: "10px 0 9px", color: active ? "var(--color-gold)" : "var(--color-muted)", textDecoration: "none", fontSize: 11, fontWeight: 700, minHeight: 56 }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d={t.icon} /></svg>
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
