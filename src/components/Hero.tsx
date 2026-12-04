"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import BrandLogo from "./BrandLogo";

const HeroSlot3D = dynamic(() => import("./three/HeroSlot3D"), {
  ssr: false,
  loading: () => (
    <div aria-hidden="true" style={{ width: "100%", height: 220, display: "grid", placeItems: "center" }}>
      <BrandLogo size={120} />
    </div>
  ),
});

/**
 * Homepage hero — centred vertical stack (mobile-first), one headline,
 * the real offer only (still blank → clearly-marked placeholder),
 * ONE CTA. 3D is lazy, never blocks the headline; static fallback on
 * slow connections / low-end phones / reduced motion.
 */
export default function Hero() {
  return (
    <section style={{ textAlign: "center", padding: "40px 20px 8px", background: "radial-gradient(90% 60% at 50% 0%, #0E1A2E 0%, #070D1A 70%)" }}>
      <div style={{ display: "flex", justifyContent: "center", marginBottom: 12 }}>
        <BrandLogo size={72} />
      </div>
      <h1 style={{ fontFamily: "var(--font-display)", fontSize: "clamp(44px, 7vw, 84px)", lineHeight: 0.95, margin: "0 auto", maxWidth: 720, textTransform: "uppercase" }}>
        Play like <span style={{ background: "linear-gradient(180deg,#FFD964,#D9A41C)", WebkitBackgroundClip: "text", backgroundClip: "text", color: "transparent" }}>royalty</span>
      </h1>
      <p style={{ margin: "14px auto 0", maxWidth: 420, color: "var(--color-muted)", fontSize: 16 }}>
        46 games. GHS cash + coins. Mobile Money in and out.
      </p>
      <p style={{ display: "inline-block", marginTop: 16, padding: "8px 14px", borderRadius: 999, border: "1px dashed var(--color-line-gold)", color: "var(--color-gold-2)", fontWeight: 700, fontSize: 14 }}>
        [OFFER — OWNER TO CONFIRM]
      </p>
      <div style={{ marginTop: 18 }}>
        <Link href="/games" className="btn-gold" style={{ width: "min(100%, 320px)", textDecoration: "none" }}>Play Now</Link>
      </div>
      <HeroSlot3D />
      <div style={{ display: "flex", justifyContent: "center", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
        {["46 games", "GHS + MoMo", "Provably-fair Crash"].map((t) => (
          <span key={t} style={{ padding: "6px 12px", borderRadius: 999, background: "var(--color-steel-2)", border: "1px solid var(--color-line-soft)", fontSize: 12, fontWeight: 700, color: "var(--color-muted)" }}>{t}</span>
        ))}
      </div>
    </section>
  );
}
