/** MonarchPlay crown mark — original SVG, not an emoji or stock icon.
 * Works at 26px in the header/sidebar and at 200px in the footer.
 * `mono` renders a single-colour white version for dark surfaces. */
export default function BrandLogo({
  size = 26,
  mono = false,
  withWordmark = false,
}: {
  size?: number;
  mono?: boolean;
  withWordmark?: boolean;
}) {
  const gold = mono ? "#EEF4FF" : "#F2C230";
  const gold2 = mono ? "#EEF4FF" : "#FFD964";
  const band = mono ? "#EEF4FF" : "#3B82F6";
  const mark = (
    <svg width={size} height={size} viewBox="0 0 64 64" role="img" aria-label="MonarchPlay crown" style={{ flex: "none" }}>
      <path d="M12 44 L8 18 L21 29 L32 11 L43 29 L56 18 L52 44 Z" fill={gold} />
      <path d="M12 44 L32 11 L32 44 Z" fill={gold2} opacity={mono ? 1 : 0.55} />
      <rect x="12" y="48" width="40" height="6" rx="3" fill={band} />
      <circle cx="32" cy="38" r="3" fill={mono ? "#070D1A" : "#070D1A"} />
    </svg>
  );
  if (!withWordmark) return mark;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
      {mark}
      <span
        style={{
          fontFamily: "var(--font-display)",
          fontWeight: 700,
          fontSize: 20,
          letterSpacing: "0.04em",
          color: "var(--color-ice)",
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
