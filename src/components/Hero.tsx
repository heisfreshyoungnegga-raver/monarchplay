"use client";

import Link from "next/link";
import { TILE_GAMES } from "@/lib/tiles";

/**
 * Homepage hero — APEX LOOK: one wide rounded banner card (ApexBet's
 * 1040×165 carousel slot), not the old split layout and not Royale Gold's
 * banner. Dark in both themes: navy gradient + the aviator SVG art at the
 * right, gold radial glow. Left: eyebrow pill, headline, gold subline,
 * real stat chips (MAX PAYOUT ×5,000 = mines top prize; RTP UP TO 99.0% =
 * plinko — both from tile data), dual CTA, the still-blank offer pill,
 * and a big glowing "×5,000" at the right like ApexBet's "18.75x".
 * No fanned deck, no 3D coin — ApexBet's hero is a flat banner.
 */
export default function Hero() {
  const aviator = TILE_GAMES.find((g) => g.slug === "aviator-gold");
  return (
    <section className="apx-wrap" style={{ paddingTop: 16 }}>
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          borderRadius: 16,
          minHeight: 200,
          background:
            "radial-gradient(90% 120% at 85% 0%, #123a5c 0%, #0e1a2e 45%, #070d1a 100%)",
          border: "1px solid rgba(242,194,48,.25)",
          display: "flex",
          alignItems: "center",
        }}
      >
        {/* Banner art at the right, masked into the gradient */}
        {aviator?.meta.cover && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={aviator.meta.cover}
            alt=""
            aria-hidden="true"
            style={{
              position: "absolute",
              right: 0,
              top: 0,
              bottom: 0,
              height: "100%",
              width: "46%",
              objectFit: "cover",
              opacity: 0.85,
              maskImage: "linear-gradient(90deg, transparent, #000 45%)",
              WebkitMaskImage: "linear-gradient(90deg, transparent, #000 45%)",
            }}
          />
        )}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            right: "6%",
            top: "18%",
            width: 120,
            height: 120,
            borderRadius: "50%",
            background: "radial-gradient(circle, rgba(242,194,48,.35), transparent 70%)",
            filter: "blur(8px)",
          }}
        />
        <div style={{ position: "relative", padding: "28px 24px", maxWidth: 560 }}>
          <span
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              background: "rgba(59,130,246,.14)",
              border: "1px solid rgba(59,130,246,.4)",
              color: "#7fb0ff",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            Ghana · GHS cash + coins
          </span>
          <h1
            style={{
              fontFamily: "var(--font-display)",
              fontSize: "clamp(34px, 6vw, 56px)",
              lineHeight: 1,
              margin: "14px 0 0",
              textTransform: "uppercase",
              color: "#fff",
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
          <p style={{ margin: "10px 0 0", color: "rgba(238,244,255,.75)", fontSize: 15, lineHeight: 1.5 }}>
            46 games. Cash in GH₵, coins for play. Mobile Money in and out — MTN, Telecel, AirtelTigo.
          </p>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
            <span className="apx-hero-chip">
              MAX PAYOUT <b>×5,000</b>
            </span>
            <span className="apx-hero-chip">
              RTP RATE <b>UP TO 99.0%</b>
            </span>
          </div>
          <div style={{ display: "flex", gap: 10, marginTop: 18, flexWrap: "wrap" }}>
            <Link href="/games" className="apx-btn-primary" style={{ textDecoration: "none" }}>
              Play Now
            </Link>
            <Link href="/games?filter=crash" className="apx-btn-secondary" style={{ textDecoration: "none", background: "rgba(238,244,255,.08)", color: "#EEF4FF", borderColor: "rgba(238,244,255,.25)" }}>
              Crash games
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
        {/* Big glowing figure at the right — ApexBet's "18.75x" slot */}
        <div
          aria-hidden="true"
          className="hidden md:block"
          style={{
            position: "absolute",
            right: 28,
            bottom: 20,
            fontFamily: "var(--font-display)",
            fontSize: 64,
            fontWeight: 700,
            color: "#fff",
            textShadow: "0 0 32px rgba(242,194,48,.65)",
            lineHeight: 1,
          }}
        >
          ×5,000
        </div>
      </div>
    </section>
  );
}
