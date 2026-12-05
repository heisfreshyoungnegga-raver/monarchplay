/** MonarchPlay crown mark — original SVG, not an emoji or stock icon.
 * Works at 26px in the header and at 200px in the footer.
 * `mono` renders a single-colour cream version for dark surfaces.
 * Wordmark is Anton: MONARCH in cream, PLAY in a gold gradient. */
export default function BrandLogo({
  size = 26,
  mono = false,
  withWordmark = false,
}: {
  size?: number;
  mono?: boolean;
  withWordmark?: boolean;
}) {
  const gold = mono ? "#FFF6D8" : "#F2C230";
  const gold2 = mono ? "#FFF6D8" : "#FFD964";
  const band = mono ? "#FFF6D8" : "#D9A41C";
  const mark = (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="MonarchPlay crown" style={{ flex: "none" }}>
      <path d="M12 44 L8 18 L21 29 L32 11 L43 29 L56 18 L52 44 Z" fill={gold} />
      <path d="M12 44 L32 11 L32 44 Z" fill={gold2} opacity={mono ? 1 : 0.55} />
      <rect x="12" y="48" width="40" height="6" rx="3" fill={band} />
      <circle cx="32" cy="38" r="3" fill="#070812" />
    </svg>
  );
  if (!withWordmark) return mark;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      {mark}
      {/* .mp-wordmark — hidden below 480px (narrow-header fix,
          2026-12-05): on a 390px phone the wordmark drops so the
          crown mark alone is left and Deposit + hamburger fit. */}
      <span
        className="mp-wordmark"
        style={{
          fontFamily: "var(--font-display)",
          fontWeight: 400,
          fontSize: 22,
          letterSpacing: "0.04em",
          color: "var(--color-cream)",
          lineHeight: 1,
        }}
      >
        MONARCH
        <span
          style={{
            background: "linear-gradient(180deg,#FFD964,#D9A41C)",
            WebkitBackgroundClip: "text",
            backgroundClip: "text",
            color: "transparent",
          }}
        >
          PLAY
        </span>
      </span>
    </span>
  );
}
