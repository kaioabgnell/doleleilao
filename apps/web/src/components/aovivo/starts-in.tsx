"use client";

import { startsIn } from "@/lib/discovery-format";
import { useClock } from "./clock";

/**
 * "Começa em 2 h 15 min" calculado no aparelho (RF-V12). No servidor e até o relógio bater, mostra o
 * texto fixo (data e hora): mesma linha, sem pulo. Sem aria-live: não anuncia a cada segundo.
 */
export function StartsIn({ iso, fallback, className = "" }: { iso: string; fallback: string; className?: string }) {
  const now = useClock(() => Date.parse(iso) - Date.now() < 3_600_000);
  const text = now === 0 ? null : startsIn(iso, now);
  return (
    <span className={`tabular ${className}`} suppressHydrationWarning>
      {text ?? fallback}
    </span>
  );
}
