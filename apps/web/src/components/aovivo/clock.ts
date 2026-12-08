"use client";

import { useSyncExternalStore } from "react";

/**
 * Um relógio só por página (D-72): as contagens regressivas se inscrevem aqui. Bate a cada minuto e
 * passa a bater a cada segundo só enquanto alguém está na última hora.
 */
const listeners = new Map<() => void, () => boolean>();
let now = 0;
let timer: number | null = null;

function arm() {
  if (timer !== null) window.clearTimeout(timer);
  timer = null;
  if (listeners.size === 0) return;
  const precise = [...listeners.values()].some((needs) => needs());
  const t = Date.now();
  timer = window.setTimeout(tick, precise ? 1000 - (t % 1000) : 60_000 - (t % 60_000));
}

function tick() {
  now = Date.now();
  for (const listener of listeners.keys()) listener();
  arm();
}

/** Hora do aparelho em ms, atualizada pelo relógio da página. 0 no servidor e na hidratação. */
export function useClock(needsSeconds: () => boolean): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.set(listener, needsSeconds);
      if (now === 0) now = Date.now();
      arm();
      return () => {
        listeners.delete(listener);
        arm();
      };
    },
    () => now,
    () => 0,
  );
}
