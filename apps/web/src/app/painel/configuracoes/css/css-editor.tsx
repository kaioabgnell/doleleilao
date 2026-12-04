"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, Monitor, Smartphone, Trash2 } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { buttonClass } from "@/components/ui/button-styles";
import { useConfirm } from "@/components/ui/dialog";
import type { CustomCssSettings } from "@/lib/api-types";
import { panelRequest } from "@/lib/panel-client";

/** Classes fixas da loja (D-66): não mudam quando o layout muda por dentro. */
const HOOKS: [string, string][] = [
  ["sf-store", "A página inteira"],
  ["sf-header", "Topo, com a logo e o menu"],
  ["sf-logo", "Logo"],
  ["sf-nav-link", "Links do menu do topo"],
  ["sf-featured", "Leilão em destaque na página inicial"],
  ["sf-cover", "Capa do leilão"],
  ["sf-banners", "Banners"],
  ["sf-banner-arrow", "Setas dos banners"],
  ["sf-collection", "Produtos da página inicial"],
  ["sf-product-grid", "Grade de produtos"],
  ["sf-product-card", "Cada produto da grade"],
  ["sf-photo", "Foto do produto"],
  ["sf-product-title", "Nome do produto na grade"],
  ["sf-product-price", "Valor do produto na grade"],
  ["sf-status", "Selos “Em leilão” e “Arrematado”"],
  ["sf-button", "Botões principais"],
  ["sf-button-outline", "Botões com contorno"],
  ["sf-link", "Links de destaque"],
  ["sf-input", "Campos de texto e de busca"],
  ["sf-first-visit", "Bloco “Primeira vez aqui?”"],
  ["sf-schedule", "Próximos leilões"],
  ["sf-consign", "Bloco “Tem algo para leiloar?”"],
  ["sf-product-page", "Página do produto"],
  ["sf-category-page", "Página de categoria"],
  ["sf-auctions-page", "Lista de leilões"],
  ["sf-auction-page", "Página e sala do leilão"],
  ["sf-live-bar", "Barra “Leilão ao vivo” no rodapé"],
  ["sf-footer", "Rodapé"],
];

const VARIABLES = ["--store-primary", "--store-accent", "--store-bg", "--store-surface", "--store-border", "--store-text", "--store-text-muted", "--store-link", "--radius-card", "--radius-field"];

const DEVICES = {
  desktop: { width: 1280, height: 1040, label: "Computador", icon: Monitor },
  mobile: { width: 390, height: 760, label: "Celular", icon: Smartphone },
} as const;

type Device = keyof typeof DEVICES;

const dateTime = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

const PREVIEW_ID = "painel-css-rascunho";

/**
 * Põe o rascunho na página da loja aberta na prévia (mesmo endereço do painel, então o painel
 * alcança o documento). Desliga o CSS salvo, que vem na página, para valer só o que está no editor.
 */
function applyDraft(frame: HTMLIFrameElement | null, css: string) {
  const doc = frame?.contentDocument;
  if (!doc?.body) return;
  doc.querySelectorAll<HTMLStyleElement>("style[data-custom-css]").forEach((el) => {
    el.disabled = true;
  });
  let el = doc.getElementById(PREVIEW_ID) as HTMLStyleElement | null;
  if (!el) {
    el = doc.createElement("style");
    el.id = PREVIEW_ID;
    doc.body.appendChild(el);
  }
  if (el.textContent !== css) el.textContent = css;
}

/** Editor do CSS customizado: o texto à esquerda e, ao lado (ou na aba, no celular), a página com o rascunho aplicado. */
export function CssEditor({ initial, slug, isPublic }: { initial: CustomCssSettings; slug: string; isPublic: boolean }) {
  const confirm = useConfirm();
  const [saved, setSaved] = useState(initial);
  const [text, setText] = useState(initial.css);
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [error, setError] = useState<string | undefined>();
  const textarea = useRef<HTMLTextAreaElement>(null);
  const alertRef = useRef<HTMLDivElement>(null);
  const dirty = text !== saved.css;

  useEffect(() => {
    if (!message) return;
    alertRef.current?.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  }, [message]);

  async function save(css: string, removing = false) {
    setBusy(true);
    setError(undefined);
    const result = await panelRequest<CustomCssSettings>("storefront/custom-css", { method: "PUT", body: { css } });
    setBusy(false);
    if (!result.ok || !result.data) {
      const problem = result.errors?.css?.[0];
      setError(problem);
      setMessage({ tone: "error", text: problem ?? result.message ?? "Não foi possível salvar o CSS." });
      return;
    }
    setSaved(result.data);
    setText(result.data.css);
    setMessage({
      tone: "success",
      text: removing ? "CSS removido. Sua página voltou ao visual do modelo." : result.data.css === "" ? "Sua página está sem CSS próprio." : "CSS salvo. Já está valendo na sua página.",
    });
  }

  async function remove() {
    const ok = await confirm({
      title: "Remover o CSS da sua página?",
      description: "Sua página volta ao visual do modelo e das cores de “Dados da empresa”. O texto do editor será apagado.",
      confirmLabel: "Remover CSS",
      tone: "danger",
      icon: <Trash2 className="size-5" />,
    });
    if (ok) await save("", true);
  }

  /** Escreve `.classe { }` onde está o cursor, com o cursor já dentro das chaves. */
  function insertRule(hook: string) {
    setView("edit");
    const el = textarea.current;
    const rule = `.${hook} {\n  \n}\n`;
    if (!el) return setText((t) => t + rule);
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const before = text.slice(0, start);
    const prefix = before === "" || before.endsWith("\n\n") ? "" : before.endsWith("\n") ? "\n" : "\n\n";
    setText(before + prefix + rule + text.slice(end));
    const caret = start + prefix.length + hook.length + 6;
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(caret, caret);
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div ref={alertRef} className="scroll-mt-24 empty:hidden">{message ? <Alert tone={message.tone} title={message.text} /> : null}</div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-dl-ink-muted">
          {saved.css === "" ? "Sua página está sem CSS próprio." : "Sua página usa o CSS abaixo."}
          {saved.updated_at ? ` Última alteração em ${dateTime.format(new Date(saved.updated_at))}.` : ""}
        </p>
        <a href={`/${slug}`} target="_blank" rel="noopener" className={buttonClass("secondary")}>
          <ExternalLink aria-hidden className="size-4" />
          Ver na página
        </a>
      </div>

      <div role="radiogroup" aria-label="Mostrar" className="inline-flex w-fit rounded-full bg-dl-page p-1 ring-1 ring-dl-line xl:hidden">
        {(["edit", "preview"] as const).map((key) => (
          <button
            key={key}
            type="button"
            role="radio"
            aria-checked={view === key}
            onClick={() => setView(key)}
            className={`min-h-10 rounded-full px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-dl-copper ${view === key ? "bg-dl-card text-dl-ink shadow-sm" : "text-dl-ink-muted hover:text-dl-ink"}`}
          >
            {key === "edit" ? "Editar" : "Como fica"}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <section aria-labelledby="editar-css" className={`flex flex-col gap-4 rounded-card border border-dl-line bg-dl-card p-4 sm:p-6 ${view === "edit" ? "" : "hidden xl:flex"}`}>
          <div className="flex flex-col gap-1.5">
            <label id="editar-css" htmlFor="custom-css" className="text-sm font-medium text-dl-ink">
              CSS da sua página
            </label>
            <textarea
              ref={textarea}
              id="custom-css"
              value={text}
              onChange={(e) => setText(e.target.value)}
              rows={22}
              maxLength={saved.max}
              wrap="off"
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              autoComplete="off"
              placeholder={"/* Escreva seu CSS aqui. Exemplo: */\n/* .sf-header { border-bottom: 0; } */"}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "css-error css-hint" : "css-hint"}
              className="block w-full resize-y overflow-auto rounded-field border border-dl-line bg-dl-page px-3 py-3 font-mono text-sm leading-relaxed text-dl-ink placeholder:text-dl-ink-muted focus:border-dl-copper focus:outline-2 focus:outline-offset-0 focus:outline-dl-copper/30 aria-invalid:border-state-outbid"
            />
            {error ? (
              <p id="css-error" className="text-sm font-medium text-state-outbid">
                {error}
              </p>
            ) : null}
            <p id="css-hint" className="flex flex-wrap justify-between gap-2 text-sm text-dl-ink-muted">
              <span>A prévia ao lado muda enquanto você escreve. A página só muda quando você salva.</span>
              <span className="tabular">
                {text.length.toLocaleString("pt-BR")} / {saved.max.toLocaleString("pt-BR")}
              </span>
            </p>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-dl-line pt-4 sm:flex-row sm:items-center sm:justify-between">
            <button type="button" onClick={() => void remove()} disabled={busy || saved.css === ""} className={buttonClass("ghost")}>
              <Trash2 aria-hidden className="size-4" />
              Remover CSS
            </button>
            <button type="button" onClick={() => void save(text)} disabled={busy || !dirty} className={buttonClass("primary")}>
              {busy ? "Salvando…" : dirty ? "Salvar CSS" : "Salvo"}
            </button>
          </div>
        </section>

        <div className={view === "preview" ? "" : "hidden xl:block"}>
          {isPublic ? (
            <LivePreview slug={slug} css={text} />
          ) : (
            <div className="flex min-h-64 items-center justify-center rounded-card border border-dashed border-dl-line bg-dl-page p-6 text-center text-sm text-dl-ink-muted">
              Sua página ainda não está no ar. A prévia aparece aqui quando ela for publicada.
            </div>
          )}
        </div>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <section aria-labelledby="classes-title" className="flex flex-col gap-4 rounded-card border border-dl-line bg-dl-card p-4 sm:p-6">
          <div>
            <h2 id="classes-title" className="font-brand text-lg font-bold text-dl-ink">
              Classes da sua página
            </h2>
            <p className="mt-1 text-sm text-dl-ink-muted">Use estas classes: elas continuam as mesmas quando o modelo é atualizado. Toque numa para começar a regra no editor.</p>
          </div>
          <ul className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {HOOKS.map(([hook, label]) => (
              <li key={hook} className="flex min-h-10 items-center gap-3">
                <button
                  type="button"
                  onClick={() => insertRule(hook)}
                  aria-label={`Escrever uma regra para .${hook} (${label})`}
                  className="shrink-0 rounded-full border border-dl-line px-2.5 py-1 font-mono text-xs text-dl-ink hover:border-dl-copper hover:text-dl-copper focus-visible:outline-2 focus-visible:outline-dl-copper"
                >
                  .{hook}
                </button>
                <span className="text-sm text-dl-ink-muted">{label}</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="saber-title" className="flex flex-col gap-3 rounded-card border border-dl-line bg-dl-page p-4 sm:p-6">
          <h2 id="saber-title" className="font-brand text-lg font-bold text-dl-ink">
            Bom saber
          </h2>
          <ul className="flex flex-col gap-3 text-sm text-dl-ink">
            <li>
              Seu CSS vem depois do CSS do modelo, então uma regra simples já vale. Só as cores do tema pedem <code className="rounded bg-dl-card px-1 font-mono">!important</code>:
              <pre className="mt-2 overflow-x-auto rounded-field bg-dl-card p-3 font-mono text-xs text-dl-ink">{`.sf-store {\n  --store-primary: #1F5C4A !important;\n}`}</pre>
            </li>
            <li>
              Variáveis do tema: <span className="font-mono text-xs">{VARIABLES.join(", ")}</span>.
            </li>
            <li>
              Para um modelo só: <code className="rounded bg-dl-card px-1 font-mono">{`[data-template="watches"]`}</code> (Relógios), <code className="rounded bg-dl-card px-1 font-mono">fashion</code> (Roupa) ou <code className="rounded bg-dl-card px-1 font-mono">electronics</code> (Eletrônicos).
            </li>
            <li>
              Endereços de outros sites (<code className="rounded bg-dl-card px-1 font-mono">url(https://…)</code>, <code className="rounded bg-dl-card px-1 font-mono">@import</code>) não são aceitos: eles poderiam mandar o que o participante digita para fora. Imagens embutidas (<code className="rounded bg-dl-card px-1 font-mono">data:image</code>) funcionam.
            </li>
            <li>Confira a página no celular e no computador depois de salvar. Um CSS errado pode esconder partes da loja.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}

/** A página da loja de verdade, numa moldura de computador (1.280 px) ou de celular (390 px), com o rascunho aplicado. */
function LivePreview({ slug, css }: { slug: string; css: string }) {
  const [device, setDevice] = useState<Device>("desktop");
  const [scale, setScale] = useState(1);
  const [loaded, setLoaded] = useState(false);
  const outer = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const cssRef = useRef(css);
  const observerRef = useRef<MutationObserver | null>(null);
  const frame = DEVICES[device];

  useEffect(() => {
    const el = outer.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / frame.width)));
    observer.observe(el);
    return () => observer.disconnect();
  }, [frame.width]);

  // Enquanto a pessoa digita, aplica com um pequeno atraso.
  useEffect(() => {
    cssRef.current = css;
    const timer = setTimeout(() => applyDraft(frameRef.current, css), 200);
    return () => clearTimeout(timer);
  }, [css]);

  useEffect(() => () => observerRef.current?.disconnect(), []);

  function onLoad() {
    setLoaded(true);
    const doc = frameRef.current?.contentDocument;
    if (!doc?.body) return;
    applyDraft(frameRef.current, cssRef.current);
    // Ao abrir outra página dentro da prévia, o site troca o conteúdo sem recarregar: aplica de novo.
    observerRef.current?.disconnect();
    let pending = 0;
    const observer = new MutationObserver(() => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        applyDraft(frameRef.current, cssRef.current);
      });
    });
    observer.observe(doc.body, { childList: true, subtree: true });
    observerRef.current = observer;
  }

  return (
    <div className="flex flex-col gap-3">
      <div role="radiogroup" aria-label="Ver como fica no" className="inline-flex w-fit rounded-full bg-dl-page p-1 ring-1 ring-dl-line">
        {(Object.keys(DEVICES) as Device[]).map((key) => {
          const Icon = DEVICES[key].icon;
          const active = device === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setDevice(key)}
              className={`inline-flex min-h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-dl-copper ${active ? "bg-dl-card text-dl-ink shadow-sm" : "text-dl-ink-muted hover:text-dl-ink"}`}
            >
              <Icon aria-hidden className="size-4" />
              {DEVICES[key].label}
            </button>
          );
        })}
      </div>

      <div className={`mx-auto w-full overflow-hidden border border-dl-line bg-dl-card shadow-sm ${device === "mobile" ? "max-w-[24.5rem] rounded-[1.75rem] p-1.5" : "rounded-card"}`}>
        {device === "desktop" ? (
          <div aria-hidden className="flex items-center gap-1.5 border-b border-dl-line px-3 py-2">
            <span className="size-2.5 rounded-full bg-dl-line" />
            <span className="size-2.5 rounded-full bg-dl-line" />
            <span className="size-2.5 rounded-full bg-dl-line" />
            <span className="ml-3 truncate rounded-full bg-dl-page px-3 py-0.5 text-[11px] text-dl-ink-muted">doleleilao.com.br/{slug}</span>
          </div>
        ) : null}
        <div ref={outer} className={`relative overflow-hidden ${device === "mobile" ? "rounded-[1.4rem]" : ""} ${loaded ? "" : "animate-pulse bg-dl-page"}`} style={{ height: frame.height * scale }}>
          <iframe
            ref={frameRef}
            src={`/${slug}`}
            title={`Prévia da sua página no ${frame.label.toLowerCase()}, com o CSS do editor`}
            onLoad={onLoad}
            style={{ width: frame.width, height: frame.height, transform: `scale(${scale})`, transformOrigin: "top left" }}
            className="block border-0 bg-dl-card"
          />
        </div>
      </div>
    </div>
  );
}
