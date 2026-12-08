"use client";

import { useEffect } from "react";
import { recordSeen } from "@/lib/seen";

/** Páginas de produto e de leilão das lojas: entram em "Procurados por você" (RF-V11), só no aparelho. */
export function SeenRecorder({ kind, store, id }: { kind: "auction" | "product"; store: string; id: string }) {
  useEffect(() => {
    recordSeen({ kind, store, id });
  }, [kind, store, id]);
  return null;
}
