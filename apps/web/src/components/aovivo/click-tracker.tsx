"use client";

import { useEffect } from "react";
import { recordSeen } from "@/lib/seen";

/**
 * Um ouvinte só para todos os cards (T-46): ao tocar num link marcado com `data-aovivo-auction`,
 * guarda o leilão ou o produto em "Procurados por você" e avisa o servidor por `sendBeacon`, sem
 * atrasar a navegação nem pôr UTM no endereço da loja.
 */
export function ClickTracker() {
  useEffect(() => {
    function onClick(event: MouseEvent) {
      const link = (event.target as Element | null)?.closest<HTMLAnchorElement>("a[data-aovivo-auction]");
      if (!link) return;
      const { aovivoAuction, aovivoSource, aovivoKind, aovivoStore, aovivoRef } = link.dataset;
      if (aovivoStore && aovivoRef) recordSeen({ kind: aovivoKind === "product" ? "product" : "auction", store: aovivoStore, id: aovivoRef });
      const body = new Blob([JSON.stringify({ auction: aovivoAuction, source: aovivoSource === "sponsored" ? "sponsored" : "organic" })], { type: "application/json" });
      if (!navigator.sendBeacon?.("/api/aovivo/clique", body)) {
        void fetch("/api/aovivo/clique", { method: "POST", body, keepalive: true }).catch(() => {});
      }
    }
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, []);
  return null;
}
