import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Anton, Outfit } from "next/font/google";
import "./globals.css";
import Shell from "@/components/Shell";
import Toasts from "@/components/Toasts";
import BrandLogo from "@/components/BrandLogo";

/* Royale Gold typography (§5.2): display Anton, body Outfit.
 * NOTE: self-hosted woff2 was tried first (public/fonts) because the
 * VM's egress proxy intermittently fails Google Fonts fetches — but
 * binaries in public/ break the GitHub snapshot push (text-only,
 * 16 MB cap), so Google Fonts stays the source. If this build's font
 * fetch fails again, it is the egress proxy, not the code. */
const display = Anton({ subsets: ["latin", "latin-ext"], variable: "--font-display", weight: ["400"] });
const body = Outfit({ subsets: ["latin", "latin-ext"], variable: "--font-body", weight: ["400", "500", "700", "800"] });

export const metadata: Metadata = {
  title: "MonarchPlay",
  description: "MonarchPlay — 46 games plus live sports betting. Cash in GH₵, coins for play. Mobile Money in and out.",
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#070812",
};

const FOOT_COLS: { title: string; links: { href: string; label: string }[] }[] = [
  {
    title: "Games",
    links: [
      { href: "/games", label: "All games" },
      { href: "/games?filter=crash", label: "Crash" },
      { href: "/games?filter=slots", label: "Slots" },
      { href: "/games?filter=table", label: "Table" },
    ],
  },
  {
    title: "Sports",
    links: [
      { href: "/sports", label: "Upcoming matches" },
      { href: "/live", label: "Live matches" },
      { href: "/scores", label: "Scores" },
      { href: "/my-bets", label: "My Bets" },
    ],
  },
  {
    title: "Company",
    links: [
      { href: "/promotions", label: "Promotions" },
      { href: "/jackpots", label: "Jackpots" },
      { href: "/wallet", label: "Wallet" },
      { href: "/account", label: "Account" },
    ],
  },
  {
    title: "Help",
    links: [
      { href: "/account", label: "Support tickets" },
      { href: "/settings", label: "Settings" },
      { href: "/my-matches", label: "My Matches" },
    ],
  },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        <Toasts>
          <Shell>
            {children}
            {/* Footer — Royale Gold: brand + columns (Games / Sports /
                Company / Help), MoMo payment marks, responsible-play
                line, 18+ mark, giant wordmark, © bar. No dead links. */}
            <footer style={{ background: "var(--bg-header)", borderTop: "1px solid var(--border-soft)", marginTop: 40, padding: "36px 0 40px" }}>
              <div className="rg-wrap">
                <div style={{ display: "flex", flexWrap: "wrap", gap: 32, justifyContent: "space-between" }}>
                  <div style={{ maxWidth: 340 }}>
                    <BrandLogo size={32} withWordmark />
                    <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--text-2)", lineHeight: 1.6 }}>
                      46 games plus live sports betting. Cash in GH₵, coins for play.
                    </p>
                    <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--text-2)", lineHeight: 1.6 }}>
                      Play responsibly. 18+ only. Cash and coins are separate — coins are never converted to cash.
                    </p>
                    <div style={{ display: "flex", gap: 8, marginTop: 14, flexWrap: "wrap" }}>
                      {["MTN MoMo", "Telecel Cash", "AirtelTigo Money"].map((m) => (
                        <span key={m} style={{ padding: "4px 10px", borderRadius: 999, border: "1px solid var(--border)", fontSize: 11, fontWeight: 800, color: "var(--text-2)" }}>{m}</span>
                      ))}
                      <span style={{ padding: "4px 10px", borderRadius: 999, border: "1px solid var(--border)", fontSize: 11, fontWeight: 800, color: "var(--text-2)" }}>18+</span>
                    </div>
                  </div>
                  {FOOT_COLS.map((c) => (
                    <nav key={c.title} aria-label={c.title} style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 14 }}>
                      <span className="micro-label">{c.title}</span>
                      {c.links.map((l) => (
                        <Link key={l.href + l.label} href={l.href} style={{ color: "var(--text-2)", textDecoration: "none" }}>{l.label}</Link>
                      ))}
                    </nav>
                  ))}
                </div>
                <div className="rg-foot-name" aria-hidden="true">Monarch<em>Play</em></div>
                <div style={{ borderTop: "1px solid var(--border-soft)", marginTop: 8, paddingTop: 16, display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", fontSize: 13, color: "var(--text-3)" }}>
                  <span>© 2026 MonarchPlay</span>
                  <span>Ghana</span>
                </div>
              </div>
            </footer>
          </Shell>
        </Toasts>
      </body>
    </html>
  );
}
