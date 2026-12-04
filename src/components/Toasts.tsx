"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

export type ToastKind = "win" | "lose" | "info";
export interface Toast { id: number; text: string; kind: ToastKind; }

const ToastCtx = createContext<(text: string, kind?: ToastKind) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export default function Toasts({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const push = useCallback((text: string, kind: ToastKind = "info") => {
    const id = Date.now() + Math.random();
    setToasts((t) => [...t, { id, text, kind }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2600);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" style={{ position: "fixed", top: 14, left: "50%", transform: "translateX(-50%)", zIndex: 200, pointerEvents: "none", width: "min(92vw,560px)", textAlign: "center" }}>
        {toasts.map((t) => (
          <div key={t.id} style={{ fontWeight: 800, fontSize: 15, color: t.kind === "win" ? "var(--color-win)" : t.kind === "lose" ? "var(--color-lose)" : "var(--color-ice)", textShadow: "0 1px 8px rgba(0,0,0,.85)" }}>
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
