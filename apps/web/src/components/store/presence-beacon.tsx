"use client";

import { useEffect } from "react";

/** De quanto em quanto tempo a aba aberta avisa que a pessoa continua na loja (D-60). */
const BEAT_MS = 5 * 60_000;
/** Último sinal desta aba: evita o segundo envio quando o componente monta de novo (ex.: StrictMode). */
let lastBeatAt = 0;

/**
 * Conta a pessoa em "Na loja agora" do painel: um sinal ao abrir a loja e outro a cada 5 min,
 * só com a aba visível (aba em segundo plano não conta). Não desenha nada e não pesa na página:
 * é um pedido pequeno por visitante a cada 5 min, enviado depois de a página carregar.
 */
export function PresenceBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const beat = () => {
      // Folga de 10 s: o próximo ciclo do relógio não é barrado por um sinal que saiu um pouco antes.
      if (document.visibilityState !== "visible" || Date.now() - lastBeatAt < BEAT_MS - 10_000) return;
      lastBeatAt = Date.now();
      void fetch(`/${slug}/api/presenca`, { method: "POST", keepalive: true, cache: "no-store" }).catch(() => {});
    };
    // Voltou para a aba depois de um tempo: avisa na hora, sem esperar o próximo ciclo.
    const onVisible = () => beat();
    beat();
    const timer = setInterval(beat, BEAT_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [slug]);

  return null;
}
