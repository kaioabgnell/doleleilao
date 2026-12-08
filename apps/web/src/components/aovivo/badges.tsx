import { BadgeCheck, Sparkles } from "lucide-react";
import type { DiscoveryStore } from "@/lib/api-types";

/** Ponto parado com um anel que cresce e some (congelado com "reduzir movimento"). */
export function LiveDot({ className = "bg-state-live" }: { className?: string }) {
  return (
    <span aria-hidden className="relative inline-flex size-2 shrink-0">
      <span className={`absolute inset-0 animate-live-ring rounded-full ${className}`} />
      <span className={`relative size-2 rounded-full ${className}`} />
    </span>
  );
}

/** "● Ao vivo" sobre a capa: cor fixa de estado (D-05) e texto, nunca só a cor. */
export function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-state-live px-2 py-0.5 text-[11px] font-semibold text-white shadow-sm">
      <LiveDot className="bg-white" />
      Ao vivo
    </span>
  );
}

/** Rótulo do anúncio (RF-S10), sobre a capa, com fundo para passar no contraste. */
export function SponsoredLabel() {
  return <span className="rounded-full bg-dl-stage/85 px-2 py-0.5 text-[11px] font-medium text-dl-on-stage backdrop-blur-sm">Patrocinado</span>;
}

/**
 * Selo "Destaque" (RF-S07). Tocar mostra o porquê (RF-S10) num `popover` nativo: sem JavaScript,
 * fecha ao tocar fora ou com Esc. Fica acima do link do card (que cobre o card inteiro).
 */
export function SponsorTag({ id }: { id: string }) {
  return (
    <>
      <button
        type="button"
        popoverTarget={id}
        className="relative z-10 inline-flex min-h-6 items-center gap-1 rounded-full border border-dl-copper/30 bg-dl-copper/10 px-2 text-[11px] font-semibold text-dl-copper transition-colors hover:bg-dl-copper/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper"
      >
        <Sparkles aria-hidden className="size-3" />
        Destaque
      </button>
      <span
        id={id}
        popover="auto"
        className="aovivo-tip m-auto max-w-[280px] rounded-card border border-dl-line bg-dl-card p-4 text-sm leading-snug text-dl-ink shadow-lg backdrop:bg-dl-stage/30"
      >
        <strong className="font-semibold">Leilão em destaque:</strong> o leiloeiro pagou para aparecer primeiro.
      </span>
    </>
  );
}

/** "✔ Verificado": ícone e texto (D-68). `compact` deixa só o ícone, com o nome para leitores de tela. */
export function VerifiedBadge({ compact = false, tone = "light" }: { compact?: boolean; tone?: "light" | "stage" }) {
  const color = tone === "stage" ? "text-dl-lime" : "text-dl-copper";
  if (compact) return <BadgeCheck role="img" aria-label="Verificado" className={`size-4 shrink-0 ${color}`} />;
  return (
    <span className={`inline-flex items-center gap-1 text-xs font-medium ${color}`}>
      <BadgeCheck aria-hidden className="size-4" />
      Verificado
    </span>
  );
}

/** Logo da loja ou, sem ela, as iniciais (D-10). */
export function StoreLogo({ store, size = 24, tone = "light" }: { store: Pick<DiscoveryStore, "name" | "logo">; size?: number; tone?: "light" | "stage" }) {
  const ring = tone === "stage" ? "ring-dl-stage-line bg-dl-stage-raised text-dl-on-stage" : "ring-dl-line bg-dl-card text-dl-ink";
  if (store.logo.kind !== "none" && store.logo.url) {
    return (
      <span className={`grid shrink-0 place-items-center overflow-hidden rounded-full ring-1 ${ring}`} style={{ width: size, height: size }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- logo já gerada pela API (imagens sem otimização do Next) */}
        <img src={store.logo.url} alt="" width={size} height={size} loading="lazy" decoding="async" className="size-full object-contain p-[12%]" />
      </span>
    );
  }
  const initials = store.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <span
      aria-hidden
      className={`grid shrink-0 place-items-center rounded-full font-semibold ring-1 ${ring}`}
      style={{ width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.38)) }}
    >
      {initials}
    </span>
  );
}
