"use client";

import Link from "next/link";
import dynamic from "next/dynamic";

/**
 * Homepage hero — ROYALE GOLD: full-width band directly under the
 * header (not a banner card), gold glow behind a BIG 3D coin.
 * Left: eyebrow pill, big Anton headline (clamp 44–84px, ≤2 lines on
 * phone), one-line sub, stat chips from real tile data (MAX PAYOUT
 * ×5,000 = mines top prize; RTP UP TO 99.0% = plinko), TWO CTAs
 * (gold Play Now + glass Browse sports), the still-blank offer pill.
 * Right: the 3D gold coin, lazy-loaded, never blocking the headline;
 * static on reduced-motion / phones. Entrance is staggered
 * (mp-hero-enter*); the coin slot is min 260px tall so there is no
 * layout shift while the 3D scene loads.
 */
const HeroSlot3D = dynamic(() => import("./three/HeroSlot3D"), { ssr: false });

export default function Hero() {
  return (
    <section className="mp-hero" aria-label="MonarchPlay — play like royalty">
      <div className="mp-hero-glow" aria-hidden="true" />
      <div className="rg-wrap" style={{ position: "relative" }}>
        <div className="hero-grid" style={{ display: "grid", gap: 8, alignItems: "center", paddingTop: 36, paddingBottom: 36 }}>
          <div style={{ maxWidth: 620 }}>
            <span
              className="mp-hero-enter"
              style={{
                display: "inline-block",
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
              className="mp-hero-enter-2"
              style={{
                fontFamily: "var(--font-display)",
                fontSize: "clamp(48px, 7.5vw, 88px)",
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
            <p className="mp-hero-enter-2" style={{ margin: "14px 0 0", color: "rgba(255,246,216,.70)", fontSize: 17, lineHeight: 1.5 }}>
              46 games plus live sports betting. Mobile Money in and out.
            </p>
            <div className="mp-hero-enter-3" style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
              <span className="apx-hero-chip">
                MAX PAYOUT <b>×5,000</b>
              </span>
              <span className="apx-hero-chip">
                RTP RATE <b>UP TO 99.0%</b>
              </span>
            </div>
            <div className="mp-hero-enter-3" style={{ display: "flex", gap: 10, marginTop: 20, flexWrap: "wrap" }}>
              <Link href="/games" className="btn-gold" style={{ textDecoration: "none" }}>
                Play Now
              </Link>
              <Link href="/sports" className="btn-glass" style={{ textDecoration: "none" }}>
                Browse sports
              </Link>
            </div>
            <p
              className="mp-hero-enter-3"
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
          <div className="mp-hero-enter-3" aria-hidden="true" style={{ minHeight: 260 }}>
            <HeroSlot3D />
          </div>
        </div>
      </div>
    </section>
  );
}
