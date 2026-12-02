"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw, Users } from "lucide-react";
import { buttonClass } from "@/components/ui/button-styles";
import { panelRequest } from "@/lib/panel-client";

type Online = { online: number; window_minutes: number; measured_at: string };

/** O painel busca o número de novo a cada 5 min, só com a aba visível (D-60). */
const REFRESH_MS = 5 * 60_000;
const clock = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });

/** "Na loja agora": quantas pessoas estão com a loja aberta (sinal nos últimos minutos). */
export function OnlineNow() {
  const [data, setData] = useState<Online | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);
  const lastLoad = useRef(0);

  const load = useCallback(async () => {
    lastLoad.current = Date.now();
    setLoading(true);
    const result = await panelRequest<Online>("analytics/online");
    setLoading(false);
    if (result.ok && result.data) {
      setData(result.data);
      setFailed(false);
    } else setFailed(true);
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible" && Date.now() - lastLoad.current >= REFRESH_MS) void load();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [load]);

  const count = data?.online ?? null;

  return (
    <section aria-labelledby="online-title" className="flex flex-wrap items-center gap-4 rounded-card border border-dl-line bg-dl-card p-5 sm:p-6">
      <span className="relative flex size-12 shrink-0 items-center justify-center rounded-full bg-state-winning/10 text-state-winning">
        <Users aria-hidden className="size-6" />
        {count ? (
          <span aria-hidden className="absolute top-0.5 right-0.5 flex size-2.5">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-state-winning opacity-75 motion-reduce:animate-none" />
            <span className="relative inline-flex size-2.5 rounded-full bg-state-winning" />
          </span>
        ) : null}
      </span>
      <div className="min-w-52 flex-1" aria-live="polite">
        <h2 id="online-title" className="text-sm font-medium text-dl-ink-muted">
          Na sua página agora
        </h2>
        <p className="font-brand text-3xl leading-tight font-bold text-dl-ink tabular">
          {count === null ? (failed ? "—" : "…") : count}{" "}
          {count !== null ? <span className="text-base font-medium text-dl-ink-muted">{count === 1 ? "pessoa" : "pessoas"}</span> : null}
        </p>
        <p className="text-xs text-dl-ink-muted">
          {failed && !data
            ? "Não foi possível contar agora. Tente de novo em instantes."
            : `Quem está com sua página aberta (sinal nos últimos ${data?.window_minutes ?? 5} min)${data ? ` · atualizado às ${clock.format(new Date(data.measured_at))}` : ""}`}
        </p>
      </div>
      <button type="button" className={buttonClass("ghost")} onClick={() => void load()} disabled={loading}>
        <RefreshCw aria-hidden className={`size-4 ${loading ? "animate-spin motion-reduce:animate-none" : ""}`} />
        Atualizar
      </button>
    </section>
  );
}
