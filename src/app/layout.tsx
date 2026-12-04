import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Space_Grotesk, DM_Sans } from "next/font/google";
import "./globals.css";
import Shell from "@/components/Shell";
import Toasts from "@/components/Toasts";
import BrandLogo from "@/components/BrandLogo";

const display = Space_Grotesk({ subsets: ["latin"], variable: "--font-display", weight: ["500", "700"] });
const body = DM_Sans({ subsets: ["latin"], variable: "--font-body", weight: ["400", "500", "700", "800"] });

export const metadata: Metadata = {
  title: "MonarchPlay",
  description: "MonarchPlay — 46 games. Cash in GH₵, coins for play. Mobile Money in and out.",
  icons: { icon: [{ url: "/favicon.svg", type: "image/svg+xml" }] },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#070D1A",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>
        {/* Apply the saved theme before first paint so the header never
            flashes the wrong palette. Default is dark Sapphire Court. */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('mp-theme');if(t==='light')document.documentElement.setAttribute('data-theme','light');}catch(e){}})();`,
          }}
        />
        <Toasts>
          <Shell>
            {children}
            {/* Footer — APEX LOOK: header surface, top border, centred
                1040px column, GENERAL links, responsible-play, 18+ badge,
                Ghana line, © bar. No Customer Service section. */}
            <footer style={{ background: "var(--bg-header)", borderTop: "1px solid var(--border-soft)", marginTop: 40, padding: "32px 0 40px" }}>
              <div className="apx-wrap">
                <div style={{ display: "flex", flexWrap: "wrap", gap: 28, justifyContent: "space-between" }}>
                  <div style={{ maxWidth: 340 }}>
                    <BrandLogo size={32} withWordmark />
                    <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--text-2)", lineHeight: 1.6 }}>
                      46 games. Cash in GH₵, coins for play. Mobile Money in and out.
                    </p>
                    <p style={{ margin: "12px 0 0", fontSize: 13, color: "var(--text-2)", lineHeight: 1.6 }}>
                      Play responsibly. 18+ only. Cash and coins are separate — coins are never converted to cash.
                    </p>
                    <span style={{ display: "inline-block", marginTop: 12, padding: "4px 10px", borderRadius: 999, border: "1px solid var(--border)", fontSize: 12, fontWeight: 800, color: "var(--text-2)" }}>18+</span>
                  </div>
                  <nav aria-label="General" style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 14 }}>
                    <span className="micro-label">General</span>
                    <Link href="/games" style={{ color: "var(--text-2)", textDecoration: "none" }}>Games</Link>
                    <Link href="/promotions" style={{ color: "var(--text-2)", textDecoration: "none" }}>Promotions</Link>
                    <Link href="/jackpots" style={{ color: "var(--text-2)", textDecoration: "none" }}>Jackpots</Link>
                    <Link href="/wallet" style={{ color: "var(--text-2)", textDecoration: "none" }}>Wallet</Link>
                    <Link href="/account" style={{ color: "var(--text-2)", textDecoration: "none" }}>Account</Link>
                  </nav>
                  <nav aria-label="Platform" style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 14 }}>
                    <span className="micro-label">Platform</span>
                    <Link href="/admin" style={{ color: "var(--text-2)", textDecoration: "none" }}>Admin</Link>
                    <Link href="/owner" style={{ color: "var(--text-2)", textDecoration: "none" }}>Owner</Link>
                  </nav>
                </div>
                <div style={{ borderTop: "1px solid var(--border-soft)", marginTop: 28, paddingTop: 16, display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "space-between", fontSize: 13, color: "var(--text-3)" }}>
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
