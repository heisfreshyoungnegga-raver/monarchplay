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
        <Toasts>
          <Shell>
            {children}
            <footer style={{ borderTop: "1px solid var(--color-line-gold)", marginTop: 48, padding: "32px 20px 40px" }}>
              <div style={{ maxWidth: 1100, margin: "0 auto", display: "flex", flexDirection: "column", gap: 20 }}>
                <BrandLogo size={36} withWordmark />
                <nav style={{ display: "flex", gap: 20, flexWrap: "wrap", fontSize: 14 }}>
                  <Link href="/games" style={{ color: "var(--color-muted)", textDecoration: "none" }}>Games</Link>
                  <Link href="/wallet" style={{ color: "var(--color-muted)", textDecoration: "none" }}>Wallet</Link>
                  <Link href="/account" style={{ color: "var(--color-muted)", textDecoration: "none" }}>Account</Link>
                  <Link href="/admin" style={{ color: "var(--color-muted)", textDecoration: "none" }}>Admin</Link>
                  <Link href="/owner" style={{ color: "var(--color-muted)", textDecoration: "none" }}>Owner</Link>
                </nav>
                <p style={{ margin: 0, fontSize: 13, color: "var(--color-muted-2)", lineHeight: 1.6 }}>
                  Play responsibly. 18+ only. Cash and coins are separate — coins are never converted to cash.
                </p>
                <p style={{ margin: 0, fontSize: 13, color: "var(--color-muted-2)" }}>© 2026 MonarchPlay</p>
              </div>
            </footer>
          </Shell>
        </Toasts>
      </body>
    </html>
  );
}
