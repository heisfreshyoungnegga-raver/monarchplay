import Link from "next/link";
import type { ReactNode } from "react";

/** Section head — ROYALE GOLD: small accent icon in a pale chip + bold
 * uppercase title (15–18px) + "More ›" at the right, optional ‹ › arrows.
 * Compact like Royale Gold's CASINO GAMES / FEATURED MATCHES headers — not the
 * old big display title with a gold rule. */
const ICONS: Record<string, ReactNode> = {
  dice: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" /><circle cx="8.5" cy="8.5" r="1.4" fill="currentColor" stroke="none" /><circle cx="15.5" cy="15.5" r="1.4" fill="currentColor" stroke="none" /><circle cx="15.5" cy="8.5" r="1.4" fill="currentColor" stroke="none" /><circle cx="8.5" cy="15.5" r="1.4" fill="currentColor" stroke="none" /></svg>
  ),
  trophy: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 6H4a1 1 0 0 0-1 1c0 2.5 2 4 4 4M17 6h3a1 1 0 0 1 1 1c0 2.5-2 4-4 4" /></svg>
  ),
  bolt: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2Z" /></svg>
  ),
  star: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="m12 2 2.9 6.3 6.9.8-5.1 4.7 1.4 6.8L12 17.2 5.9 20.6l1.4-6.8L2.2 9.1l6.9-.8L12 2Z" /></svg>
  ),
};

export default function SectionHead({ title, count, href, icon = "dice", onPrev, onNext, extra }: {
  title: string;
  count?: number;
  href: string;
  icon?: keyof typeof ICONS;
  onPrev?: () => void;
  onNext?: () => void;
  extra?: ReactNode;
}) {
  return (
    <div className="apx-section-head">
      <span className="apx-section-icon" aria-hidden="true">{ICONS[icon] ?? ICONS.dice}</span>
      <h2 className="apx-section-title">
        {title}{count !== undefined && <span style={{ color: "var(--accent-text)", fontSize: "0.8em", marginLeft: 6 }}>{count}</span>}
      </h2>
      {extra}
      {onPrev && (
        <button type="button" className="apx-arrow-btn" aria-label="Previous" onClick={onPrev} style={{ marginLeft: "auto" }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
        </button>
      )}
      {onNext && (
        <button type="button" className="apx-arrow-btn" aria-label="Next" onClick={onNext} style={{ marginLeft: onPrev ? 0 : "auto" }}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg>
        </button>
      )}
      <Link href={href} className="apx-more" style={{ marginLeft: onPrev || onNext ? 8 : undefined }}>More ›</Link>
    </div>
  );
}
