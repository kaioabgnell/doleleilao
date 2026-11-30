"use client";

import { useEffect, useRef } from "react";

const pad = (n: number) => String(n).padStart(2, "0");

/** "3d 04h 12min" quando falta mais de um dia; no último dia, "04:12:33" contando os segundos. */
export function formatStartsIn(ms: number): string {
  if (ms <= 0) return "começando";
  const total = Math.floor(ms / 1000);
  const days = Math.floor(total / 86_400);
  const hours = Math.floor((total % 86_400) / 3_600);
  const minutes = Math.floor((total % 3_600) / 60);
  if (days > 0) return `${days}d ${pad(hours)}h ${pad(minutes)}min`;
  return `${pad(hours)}:${pad(minutes)}:${pad(total % 60)}`;
}

/**
 * Quanto falta para o leilão começar, no painel. Atualiza só o próprio texto a cada segundo (a
 * hora vem do aparelho; a data completa fica ao lado).
 */
export function StartsIn({ at, className = "" }: { at: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const end = Date.parse(at);
    const render = () => {
      el.textContent = formatStartsIn(end - Date.now());
    };
    render();
    const timer = setInterval(render, 1000);
    return () => clearInterval(timer);
  }, [at]);

  return (
    <span ref={ref} role="timer" aria-live="off" className={`tabular ${className}`} suppressHydrationWarning>
      --
    </span>
  );
}
