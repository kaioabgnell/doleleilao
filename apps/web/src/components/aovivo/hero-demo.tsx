"use client";

import { useState } from "react";
import { BadgeCheck, MessageCircle, Pause, Play, TimerReset } from "lucide-react";
import { PhoneFrame } from "@/components/login/frames";
import { ScaledCanvas } from "@/components/login/live-showcase";
import { frameAt, type Frame } from "@/components/login/story";
import { useStoryClock } from "@/components/login/use-story-clock";

/**
 * O celular de quem dá lance, no topo da página Ao vivo: a mesma história da tela de entrada (D-53),
 * vista só pelo lado do participante (lance em um toque, tempo extra, "Você é o ganhador!").
 * Com "reduzir movimento" fica no quadro final; o botão pausa a história.
 */
export function HeroDemo() {
  const [paused, setPaused] = useState(false);
  const { t, cycle, reduced } = useStoryClock(paused);
  const frame = frameAt(t);

  const toggle = reduced ? null : <PauseButton paused={paused} onToggle={() => setPaused((p) => !p)} />;

  return (
    <div data-paused={paused || undefined} className="dl-stage @container relative">
      <p className="sr-only">
        Demonstração: no celular, uma pessoa dá lance em um toque, o tempo do item ganha 15 segundos a cada lance no fim, e ela vê na hora a tela Você é o ganhador.
      </p>
      <div className="relative aspect-[380/470] w-full @min-[440px]:aspect-[512/480]">
        {/* Largo: celular no meio, cartões encostados só na borda dele (12 px). */}
        <ScaledCanvas width={512} height={480} max={1.5} className="hidden @min-[440px]:block">
          <div aria-hidden>
            <div className="absolute top-[22px] left-[150px]">
              <PhoneFrame frame={frame} celebrate={cycle > 0} />
            </div>
            <div className="absolute top-[118px] left-0">
              <ExtraTimeCard frame={frame} />
            </div>
            <div className="absolute top-[318px] left-[350px]">
              <VerifiedCard />
            </div>
            <div className="absolute top-[34px] left-[350px]">
              <ContactCard show={frame.status === "sold"} />
            </div>
          </div>
          {toggle ? <div className="absolute z-10" style={{ top: 22 + PAUSE_TOP, left: 150 + PAUSE_LEFT }}>{toggle}</div> : null}
        </ScaledCanvas>
        {/* Celular: o aparelho à esquerda e os cartões empilhados ao lado. */}
        <ScaledCanvas width={380} height={470} max={1.5} className="@min-[440px]:hidden">
          <div aria-hidden>
            <div className="absolute top-[16px] left-0">
              <PhoneFrame frame={frame} celebrate={cycle > 0} />
            </div>
            <div className="absolute top-[74px] left-[200px] [&>div]:w-[180px]">
              <ExtraTimeCard frame={frame} />
            </div>
            <div className="absolute top-[262px] left-[200px] [&>div]:w-[180px]">
              <VerifiedCard />
            </div>
            <div className="absolute top-0 left-[200px] [&>div]:w-[180px]">
              <ContactCard show={frame.status === "sold"} />
            </div>
          </div>
          {toggle ? <div className="absolute z-10" style={{ top: 16 + PAUSE_TOP, left: PAUSE_LEFT }}>{toggle}</div> : null}
        </ScaledCanvas>
      </div>
    </div>
  );
}

/** Canto de baixo, à direita, da foto do item dentro do celular (medidas do PhoneFrame). */
const PAUSE_TOP = 118;
const PAUSE_LEFT = 160;

/** Pausa e continua a história, como o controle de um vídeo, sobre a foto do item. */
function PauseButton({ paused, onToggle }: { paused: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={paused}
      aria-label={paused ? "Continuar a demonstração" : "Pausar a demonstração"}
      className="group flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-[-3px] focus-visible:outline-white"
    >
      <span className="flex size-8 items-center justify-center rounded-full bg-black/55 text-white ring-1 ring-white/25 backdrop-blur-sm transition-[scale,background-color] duration-150 group-hover:bg-black/75 group-active:scale-[.92]">
        {paused ? <Play className="size-3.5 fill-current" /> : <Pause className="size-3.5 fill-current" />}
      </span>
    </button>
  );
}

const card = "rounded-[16px] bg-dl-card p-3.5 font-sans text-dl-ink shadow-xl shadow-dl-copper/10 ring-1 ring-black/5";

/** Lance nos últimos segundos devolve 15 s ao relógio: o número pula a cada prorrogação. */
function ExtraTimeCard({ frame }: { frame: Frame }) {
  return (
    <div className={`${card} w-[162px]`}>
      <span className="flex items-center gap-2 text-[11px] font-semibold text-dl-ink-muted">
        <span className="flex size-6 items-center justify-center rounded-[7px] bg-dl-copper/10 text-dl-copper">
          <TimerReset className="size-3.5" />
        </span>
        Tempo extra
      </span>
      <p className="mt-2 overflow-hidden text-[26px] leading-none font-semibold tracking-tight">
        <span key={frame.extensions} className="inline-block animate-roll-in tabular">
          +15 s
        </span>
      </p>
      <p className="mt-1.5 text-[11px] leading-snug text-dl-ink-muted">a cada lance no fim. Ninguém perde no último segundo.</p>
    </div>
  );
}

function VerifiedCard() {
  return (
    <div className={`${card} w-[162px]`}>
      <span className="flex items-center gap-2 text-[13px] font-semibold">
        <span className="flex size-6 items-center justify-center rounded-full bg-state-winning/10 text-state-winning">
          <BadgeCheck className="size-4" />
        </span>
        Loja verificada
      </span>
      <p className="mt-1.5 text-[11px] leading-snug text-dl-ink-muted">E-mail confirmado e itens já vendidos aqui.</p>
    </div>
  );
}

/** Depois do "Você é o ganhador!": quem vende chama para combinar pagamento e entrega. */
function ContactCard({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <div className={`${card} w-[162px] animate-toast-in`}>
      <span className="flex items-center gap-2 text-[13px] font-semibold">
        <span className="flex size-6 items-center justify-center rounded-full bg-dl-ink text-white">
          <MessageCircle className="size-3.5" />
        </span>
        A loja chama você
      </span>
      <p className="mt-1.5 text-[11px] leading-snug text-dl-ink-muted">para combinar pagamento e entrega.</p>
    </div>
  );
}
