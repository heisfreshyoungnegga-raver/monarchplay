"use client";

import Link from "next/link";
import dynamic from "next/dynamic";

/**
 * Homepage hero — ROYALE GOLD: split layout, not a banner card.
 * Left: eyebrow pill, big Anton headline (clamp 44–84px, ≤2 lines on
 * phone), one-line sub, stat chips from real tile data (MAX PAYOUT
 * ×5,000 = mines top prize; RTP UP TO 99.0% = plinko), ONE gold CTA,
 * the still-blank offer pill. Right: the 3D gold coin, lazy-loaded,
 * never blocking the headline; static on reduced-motion / phones.
 */
const HeroSlot3D = dynamic(() => import("./three/HeroSlot3D"), { ssr: false });

export default function Hero() {
  return (
    <section className="rg-wrap" style={{ paddingTop: 28 }}>
      <div className="hero-grid" style={{ display: "grid", gap: 8, alignItems: "center" }}>
        <div style={{ maxWidth: 620 }}>
          <span
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              background: "rgba(242,194,48,.14)",
              border: "1px solid rgba(242,194,48,.4)",
              color: "#FFD964",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            Ghana · GHS cash + coins · Sports + 46 games
          </span>
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "clamp(44px, 7vw, 84px)",
              lineHeight: 0.95,
              margin: "16px 0 0",
              textTransform: "uppercase",
              color: "#FFF6D8",
            }}
          >
            Play like{" "}
            <span
              style={{
                background: "linear-gradient(180deg,#FFD964,#D9A41C)",
                WebkitBackgroundClip: "text",
                backgroundClip: "text",
                color: "transparent",
              }}
            >
              royalty
            </span>
          </h1>
          <p style={{ margin: "14px 0 0", color: "rgba(255,246,216,.70)", fontSize: 16, lineHeight: 1.5 }}>
            46 games plus live sports betting. Mobile Money in and out.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
            <span className="apx-hero-chip">
              MAX PAYOUT <b>×5,000</b>
            </span>
            <span className="apx-hero-chip">
              RTP RATE <b>UP TO 99.0%</b>
            </span>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
            <Link href="/games" className="btn-gold" style={{ textDecoration: "none" }}>
              Play Now
            </Link>
          </div>
          <p
            style={{
              display: "inline-block",
              marginTop: 16,
              marginBottom: 0,
              padding: "8px 14px",
              borderRadius: 999,
              border: "1px dashed rgba(242,194,48,.5)",
              color: "#FFD964",
              fontWeight: 700,
              fontSize: 14,
            }}
          >
            [OFFER — OWNER TO CONFIRM]
          </p>
        </div>
        <div aria-hidden="true" style={{ minHeight: 220 }}>
          <HeroSlot3D />
        </div>
      </div>
    </section>
  );
}
