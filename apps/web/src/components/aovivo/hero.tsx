import { connection } from "next/server";
import { Suspense } from "react";
import { ArrowDown, BadgeCheck, CalendarDays, Gavel, ListChecks, Search, Trophy, UserRoundCheck } from "lucide-react";
import { LiveDot } from "@/components/aovivo/badges";
import { HeroDemo } from "@/components/aovivo/hero-demo";
import { getDiscoverySummary } from "@/lib/discovery";

const WRAP = "mx-auto w-full max-w-[1280px] px-4 sm:px-6";

/** Abaixo disso a média por dia é pequena demais para virar manchete; o selo mostra a agenda. */
const PER_DAY_HEADLINE = 5;

/**
 * Abertura da página Ao vivo para quem compra (RF-V04, D-74): o que é, um número real da agenda, o
 * celular de quem dá lance e "Como participar". O título sai na hora; só o selo espera os dados.
 */
export function AovivoHero() {
  return (
    <section aria-labelledby="aovivo-hero-h" className="relative isolate overflow-hidden">
      <div aria-hidden className="aovivo-hero-glow absolute inset-0 -z-10" />

      <div className={`${WRAP} grid items-center gap-6 pt-6 pb-5 sm:gap-8 sm:pt-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,500px)] lg:gap-10 lg:pt-10 lg:pb-8 xl:grid-cols-[minmax(0,1fr)_minmax(0,660px)]`}>
        <div className="flex flex-col items-start">
          <Suspense fallback={<span className="h-9 w-56 animate-pulse rounded-full bg-dl-card/70 ring-1 ring-dl-line" />}>
            <HeroStat />
          </Suspense>

          <h1 id="aovivo-hero-h" className="mt-4 text-[38px] leading-[1.02] sm:mt-5 font-semibold tracking-[-0.04em] text-balance text-dl-ink sm:text-[56px] lg:text-[54px] xl:text-[64px]">
            <span className="block overflow-hidden pb-[0.06em]">
              <span className="block animate-line-up">Arremate o que</span>
            </span>
            <span className="block overflow-hidden pb-[0.14em]">
              <span className="block animate-line-up [animation-delay:80ms]">
                você quer, <span className="relative inline-block text-dl-copper">
                  ao vivo
                  <svg aria-hidden viewBox="0 0 220 16" preserveAspectRatio="none" className="absolute -bottom-[0.12em] left-0 h-[0.2em] w-full overflow-visible text-dl-copper-glow">
                    <path d="M3 11 C 60 3, 150 3, 217 9" fill="none" stroke="currentColor" strokeWidth="6" strokeLinecap="round" pathLength={1} className="aovivo-draw" />
                  </svg>
                </span>
              </span>
            </span>
          </h1>

          <p className="mt-3 max-w-[46ch] animate-rise text-base leading-relaxed sm:mt-4 text-dl-ink-muted [animation-delay:200ms] sm:text-lg">
            Relógios, roupas, eletrônicos e muito mais, de várias lojas num lugar só. Escolha um item, dê seu lance pelo celular e saiba na hora se ganhou.
          </p>

          <div className="mt-5 grid w-full animate-rise grid-cols-2 gap-2.5 [animation-delay:260ms] sm:mt-6 sm:flex sm:w-auto">
            <a
              href="#leiloes"
              className="group inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-dl-copper px-4 text-[15px] sm:px-7 sm:text-base font-semibold text-white shadow-lg shadow-dl-copper/25 transition-[background-color,scale] duration-150 hover:bg-dl-copper-hover active:scale-[.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper"
            >
              Ver os leilões
              <ArrowDown aria-hidden className="size-4 transition-transform duration-150 ease-ui group-hover:translate-y-0.5" />
            </a>
            <a
              href="#como-participar"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-dl-card px-4 text-[15px] sm:px-7 sm:text-base font-semibold text-dl-ink ring-1 ring-dl-line transition-[box-shadow,scale] duration-150 hover:ring-dl-ink/30 active:scale-[.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-dl-copper"
            >
              Como participar
            </a>
          </div>

          <ul className="mt-5 grid w-full animate-rise grid-cols-3 gap-2 text-center text-xs leading-snug text-dl-ink-muted [animation-delay:320ms] sm:mt-6 sm:flex sm:flex-wrap sm:gap-x-5 sm:gap-y-2 sm:text-left sm:text-sm">
            <li className="flex flex-col items-center gap-1 sm:flex-row sm:gap-1.5">
              <BadgeCheck aria-hidden className="size-4 text-state-winning" />
              Selo de loja verificada
            </li>
            <li className="flex flex-col items-center gap-1 sm:flex-row sm:gap-1.5">
              <ListChecks aria-hidden className="size-4 text-dl-copper" />
              Cada lance fica registrado
            </li>
            <li className="flex flex-col items-center gap-1 sm:flex-row sm:gap-1.5">
              <UserRoundCheck aria-hidden className="size-4 text-dl-copper" />
              Cadastro grátis
            </li>
          </ul>
        </div>

        <div className="mx-auto w-full max-w-[520px] animate-rise [animation-delay:160ms] lg:max-w-none">
          <HeroDemo />
        </div>
      </div>

      <HowToJoin />
    </section>
  );
}

/** Número real da agenda (`/discovery/summary`); nada inventado: sem leilões, diz que estão chegando. */
async function HeroStat() {
  await connection();
  const summary = await getDiscoverySummary();
  const counts = summary?.counts ?? { live: 0, today: 0, week: 0, total: 0 };
  const perDay = Math.floor(counts.week / 7);

  const chip =
    perDay >= PER_DAY_HEADLINE
      ? { icon: <Gavel aria-hidden className="size-4 text-dl-copper" />, strong: `Mais de ${perDay} leilões por dia`, rest: "nesta semana" }
      : counts.live > 0
        ? { icon: <LiveDot />, strong: `${counts.live} ${counts.live === 1 ? "leilão" : "leilões"} ao vivo agora`, rest: counts.today > counts.live ? `${counts.today} hoje` : null }
        : counts.total > 0
          ? { icon: <CalendarDays aria-hidden className="size-4 text-dl-copper" />, strong: `${counts.total} ${counts.total === 1 ? "leilão marcado" : "leilões marcados"}`, rest: "escolha o seu" }
          : { icon: <CalendarDays aria-hidden className="size-4 text-dl-copper" />, strong: "Os primeiros leilões estão chegando", rest: null };

  return (
    <p className="inline-flex h-9 animate-rise items-center gap-2 rounded-full bg-dl-card/80 px-3.5 text-sm text-dl-ink shadow-sm ring-1 ring-dl-line backdrop-blur">
      {chip.icon}
      <b className="font-semibold">{chip.strong}</b>
      {chip.rest ? <span className="text-dl-ink-muted">· {chip.rest}</span> : null}
    </p>
  );
}

const STEPS = [
  { icon: Search, title: "Encontre um item", text: "Busque por relógio, tênis, celular… e veja quando o leilão começa." },
  { icon: UserRoundCheck, title: "Cadastre-se na loja", text: "Nome, CPF, e-mail e telefone. É grátis e você já pode dar lance." },
  { icon: Gavel, title: "Dê seu lance em um toque", text: "O valor do próximo lance já vem no botão. Ou deixe o lance automático cobrir até o seu limite." },
  { icon: Trophy, title: "Arrematou? Combine com a loja", text: "Você vê na hora que ganhou, e a loja chama você para combinar pagamento e entrega." },
];

/** Os 4 passos de quem compra, em cartões (no celular, 2 por linha, só com o título). */
function HowToJoin() {
  return (
    <div id="como-participar" className={`${WRAP} scroll-mt-20 pb-2`}>
      <h2 className="sr-only">Como participar de um leilão</h2>
      <ol className="grid grid-cols-2 gap-2.5 pt-1 pb-3 sm:gap-3 lg:grid-cols-4">
        {STEPS.map((step, i) => (
          <li
            key={step.title}
            style={{ animationDelay: `${360 + i * 60}ms` }}
            className="flex animate-rise flex-col gap-2.5 rounded-card bg-dl-card p-3.5 shadow-sm ring-1 ring-dl-line sm:gap-3 sm:p-5"
          >
            <span className="flex items-center justify-between">
              <span className="flex size-9 items-center justify-center rounded-[11px] bg-dl-copper/10 text-dl-copper sm:size-10 sm:rounded-[12px]">
                <step.icon aria-hidden className="size-5" />
              </span>
              <span aria-hidden className="font-code text-xs text-dl-ink-muted tabular">
                0{i + 1}
              </span>
            </span>
            <span>
              <b className="block text-[15px] leading-snug font-semibold tracking-tight text-dl-ink sm:text-base">{step.title}</b>
              <span className="mt-1 hidden text-sm leading-relaxed text-dl-ink-muted sm:block">{step.text}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
