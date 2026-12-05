"use client";

import { useCallback, useRef, type ReactNode } from "react";

/**
 * Scroll reveal — fades a section up once when it enters the
 * viewport (IntersectionObserver, transform + opacity only).
 * Reduced-motion: shows immediately, no animation. The hidden
 * state is applied imperatively on mount (ref callback), never in
 * the server render — so content stays visible with scripting off,
 * and there is no set-state-in-effect.
 */
export default function Reveal({
  children,
  className = "",
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  const ioRef = useRef<IntersectionObserver | null>(null);

  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      ioRef.current?.disconnect();
      ioRef.current = null;
      if (!el) return;
      el.classList.add("mp-reveal");
      if (delay) el.style.transitionDelay = `${delay}ms`;
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        el.classList.add("mp-in");
        return;
      }
      const io = new IntersectionObserver(
        ([entry]) => {
          if (entry.isIntersecting) {
            el.classList.add("mp-in");
            io.disconnect();
          }
        },
        { threshold: 0.08, rootMargin: "0px 0px -8% 0px" },
      );
      io.observe(el);
      ioRef.current = io;
    },
    [delay],
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
