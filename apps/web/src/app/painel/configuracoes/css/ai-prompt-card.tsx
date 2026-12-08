"use client";

import { useState } from "react";
import { Check, ChevronDown, Copy, RotateCcw, Sparkles } from "lucide-react";
import { buttonClass } from "@/components/ui/button-styles";
import { buildCssPrompt, type PromptTheme } from "./ai-prompt";

/**
 * "Criar o CSS com uma IA" (D-76): um texto pronto para colar no Claude, no ChatGPT ou em outra IA,
 * com a loja, as classes e as regras. A pessoa escreve o pedido no começo, copia e cola o CSS que
 * voltar no editor. Aberto quando a loja ainda não tem CSS próprio.
 */
export function AiPromptCard({ theme, currentCss }: { theme: PromptTheme; currentCss: string }) {
  const fresh = buildCssPrompt(theme, currentCss);
  // Sem edição, o texto acompanha o CSS salvo; editado, fica o que a pessoa escreveu.
  const [edited, setEdited] = useState<string | null>(null);
  const text = edited ?? fresh;
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  async function copy() {
    setCopyError(false);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopyError(true);
    }
  }

  return (
    <details open={currentCss.trim() === ""} className="group rounded-card border border-dl-line bg-dl-card">
      <summary className="flex min-h-14 cursor-pointer list-none items-center gap-3 p-4 sm:px-6 [&::-webkit-details-marker]:hidden">
        <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-dl-copper/10 text-dl-copper">
          <Sparkles className="size-[18px]" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-brand text-lg font-bold text-dl-ink">Criar o CSS com uma IA</span>
          <span className="block text-sm text-dl-ink-muted">Não sabe CSS? Peça para o Claude, o ChatGPT ou outra IA escrever para você.</span>
        </span>
        <ChevronDown aria-hidden className="size-5 shrink-0 text-dl-ink-muted transition-transform duration-150 group-open:rotate-180" />
      </summary>

      <div className="flex flex-col gap-4 border-t border-dl-line p-4 sm:p-6">
        <ol className="grid gap-3 text-sm text-dl-ink sm:grid-cols-3">
          {[
            "No começo do texto, troque o trecho entre colchetes pelo que você quer mudar.",
            "Copie o texto e cole numa conversa nova no Claude, no ChatGPT ou na IA que você usa.",
            "Cole o CSS que a IA devolver no editor abaixo, confira a prévia e salve.",
          ].map((step, i) => (
            <li key={step} className="flex gap-2.5">
              <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-dl-page font-mono text-xs font-semibold text-dl-ink tabular">
                {i + 1}
              </span>
              {step}
            </li>
          ))}
        </ol>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="ai-prompt" className="text-sm font-medium text-dl-ink">
            Texto para a IA
          </label>
          <textarea
            id="ai-prompt"
            value={text}
            onChange={(e) => setEdited(e.target.value)}
            rows={14}
            spellCheck={false}
            className="block w-full resize-y rounded-field border border-dl-line bg-dl-page px-3 py-3 font-mono text-xs leading-relaxed text-dl-ink focus:border-dl-copper focus:outline-2 focus:outline-offset-0 focus:outline-dl-copper/30"
          />
          <p className="text-sm text-dl-ink-muted">O texto já traz o modelo, as cores e o CSS que sua página usa hoje. Confira sempre o resultado na prévia antes de salvar.</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => void copy()} className={buttonClass("primary")}>
            {copied ? <Check aria-hidden className="size-4" /> : <Copy aria-hidden className="size-4" />}
            {copied ? "Copiado" : "Copiar texto"}
          </button>
          {edited !== null && edited !== fresh ? (
            <button type="button" onClick={() => setEdited(null)} className={buttonClass("ghost")}>
              <RotateCcw aria-hidden className="size-4" />
              Voltar ao texto original
            </button>
          ) : null}
          <span role="status" className="text-sm text-dl-ink-muted">
            {copyError ? "Não deu para copiar. Selecione o texto e copie com Ctrl+C (ou Cmd+C)." : copied ? "Agora cole na IA." : ""}
          </span>
        </div>
      </div>
    </details>
  );
}
