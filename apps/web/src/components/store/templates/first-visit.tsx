import Link from "next/link";
import { HandCoins, ShieldCheck, UserRoundCheck, type LucideIcon } from "lucide-react";
import { Wrap } from "./kit";

const facts: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: HandCoins, title: "100% gratuito para participar", text: "Cadastro, auditório e lances não custam nada. Você só paga o item que arrematar." },
  { icon: UserRoundCheck, title: "Cadastro simplificado", text: "Uma página com nome, CPF, celular e e‑mail. A conta vale para todos os leilões da loja." },
  { icon: ShieldCheck, title: "Site seguro", text: "O CPF fica guardado com criptografia e nunca aparece inteiro. Cada lance fica registrado e não pode ser alterado." },
];

const steps: { title: string; text: string }[] = [
  { title: "Crie sua conta", text: "Preencha o cadastro e pronto: você já pode dar lances. Alguns leilões pedem também o e‑mail confirmado." },
  { title: "Escolha um leilão", text: "Na agenda, toque em “Quero participar” para receber o aviso na véspera e no dia." },
  { title: "Dê seus lances ao vivo", text: "Os itens vão a pregão um de cada vez, com cronômetro. Dê o lance na hora ou deixe um lance automático até o seu limite." },
  { title: "Arrematou? Combine a entrega", text: "Você recebe o aviso por e‑mail e no site, com um atalho para o WhatsApp do leiloeiro para combinar pagamento e retirada." },
];

const primaryButton =
  "sf-button inline-flex min-h-12 items-center justify-center gap-2 rounded-field bg-store-primary px-6 font-semibold text-store-on-primary transition-[translate,scale,background-color] duration-200 hover:-translate-y-0.5 hover:bg-store-primary-hover active:translate-y-0 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-store-primary motion-reduce:transition-none";
const textLink = "sf-link inline-flex min-h-11 items-center font-semibold text-store-link underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-store-primary";

/**
 * "Primeira vez aqui?": sempre na home da loja, o que é preciso para começar a dar lances. Usa só
 * as cores e a fonte do leiloeiro, então serve aos 3 modelos (D-07).
 */
export function FirstVisit({ slug, name, loggedIn = false, wide = false }: { slug: string; name: string; loggedIn?: boolean; wide?: boolean }) {
  return (
    <section aria-labelledby="primeira-vez" className="sf-first-visit border-y border-store-border bg-store-surface py-14 @3xl:py-20">
      <Wrap wide={wide} className="grid gap-12 @5xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] @5xl:gap-20">
        <div className="flex flex-col gap-8">
          <div className="flex flex-col gap-4">
            <h2 id="primeira-vez" className="font-store-heading text-3xl leading-tight font-bold text-balance @3xl:text-5xl">Primeira vez aqui?</h2>
            <p className="max-w-md text-lg text-store-text-muted">Veja o que você precisa para dar o primeiro lance nos leilões da {name}.</p>
          </div>

          <ul className="flex flex-col gap-5">
            {facts.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-store-bg text-store-link ring-1 ring-store-border">
                  <Icon aria-hidden className="size-5" />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="font-semibold">{title}</span>
                  <span className="text-sm text-store-text-muted">{text}</span>
                </span>
              </li>
            ))}
          </ul>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            {/* Quem já tem conta vai direto para a agenda. */}
            {loggedIn ? (
              <Link href={`/${slug}/leiloes`} className={`${primaryButton} w-full @3xl:w-auto`}>Ver a agenda de leilões</Link>
            ) : (
              <>
                <Link href={`/${slug}/cadastro`} className={`${primaryButton} w-full @3xl:w-auto`}>Criar minha conta</Link>
                <Link href={`/${slug}/leiloes`} className={textLink}>Ver a agenda de leilões</Link>
              </>
            )}
          </div>
        </div>

        <ol className="grid content-start gap-x-10 @3xl:grid-cols-2">
          {steps.map((step, i) => (
            <li key={step.title} className="flex gap-5 border-t border-store-border py-6 @3xl:flex-col @3xl:gap-3 @3xl:py-8">
              <span aria-hidden className="font-store-heading w-10 shrink-0 text-4xl leading-none font-bold text-store-link tabular @3xl:text-5xl">{i + 1}</span>
              <span className="flex flex-col gap-1.5">
                <span className="font-store-heading text-xl leading-snug font-bold">{step.title}</span>
                <span className="text-store-text-muted">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
      </Wrap>
    </section>
  );
}
