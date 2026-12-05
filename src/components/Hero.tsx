"use client";

import Link from "next/link";
import dynamic from "next/dynamic";

/**
 * Homepage hero — ROYALE GOLD: full-width band directly under the
 * header (not a banner card), gold glow behind a BIG 3D coin.
 * Left: eyebrow pill, big Anton headline (clamp 44–84px, ≤2 lines on
 * phone), one-line sub, stat chips from real tile data (MAX PAYOUT
 * ×5,000 = mines top prize; RTP UP TO 99.0% = plinko), TWO CTAs
 * (gold Play Now + glass Browse sports). No offer pill: the welcome
 * offer is still blank (Prince has not confirmed one), so nothing
 * offer-related renders to visitors — the slot stays in code (see
 * WELCOME_OFFER in src/app/page.tsx) until a real offer is set.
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
          {/* minWidth: 0 on both grid children (narrow-hero fix,
              2026-12-05): a grid item's automatic minimum is its
              min-content size, so the 3D canvas could force the
              column wider than the phone viewport and clip the coin
              (and the subtext) at the right edge on a slow load. */}
          <div style={{ maxWidth: 620, minWidth: 0 }}>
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
            {/* Proof under the CTA (BitStarz-inspired, obs 3) — genuine
                MonarchPlay facts only: 46 games, the three real MoMo
                methods, the lowest real min stake. Never invented wins,
                reviews or awards. */}
            <p className="mp-hero-enter-3 mp-hero-proof">
              <b>46 games</b> · MTN, Telecel &amp; AirtelTigo MoMo · Stakes from <b>GH₵ 1</b>
            </p>
            {/* Welcome-offer slot — hidden until Prince confirms a real
                offer. Never render a placeholder pill to visitors. */}
          </div>
          {/* Hero scene (BitStarz-inspired, obs 3): the gold coin stays
              the centrepiece; a CSS-only gold ring and floating sparkles
              make the right side a scene instead of an empty slot. No
              images, no new assets — transform + opacity only. */}
          <div className="mp-hero-enter-3" aria-hidden="true" style={{ minHeight: 260, minWidth: 0, overflow: "hidden", position: "relative" }}>
            <div className="mp-hero-ring" />
            <span className="mp-hero-spark" style={{ width: 10, height: 10, right: "12%", top: "12%", animationDelay: "0s" }} />
            <span className="mp-hero-spark" style={{ width: 6, height: 6, right: "30%", top: "22%", animationDelay: "1.2s" }} />
            <span className="mp-hero-spark" style={{ width: 8, height: 8, right: "8%", top: "58%", animationDelay: "2.1s" }} />
            <span className="mp-hero-spark" style={{ width: 5, height: 5, right: "38%", top: "68%", animationDelay: "0.7s" }} />
            <span className="mp-hero-spark" style={{ width: 7, height: 7, right: "22%", top: "84%", animationDelay: "2.8s" }} />
            <HeroSlot3D />
          </div>
        </div>
      </div>
    </section>
  );
}
