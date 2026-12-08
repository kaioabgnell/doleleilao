"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Sem tempo real (RF-V12, D-64): com a aba visível, a página pede os dados de novo a cada 60 s
 * (do cache de 30 s do site). Aba escondida não pede nada; ao voltar, atualiza se passou do tempo.
 */
export function LiveRefresh({ everyMs = 60_000 }: { everyMs?: number }) {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const refresh = () => {
      if (document.visibilityState !== "visible" || Date.now() - last < everyMs) return;
      last = Date.now();
      router.refresh();
    };
    const timer = window.setInterval(refresh, everyMs);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [router, everyMs]);
  return null;
}
