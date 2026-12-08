"use client";

import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { Megaphone, Trash2 } from "lucide-react";
import { chatClock, chatTheme, type ChatTone } from "./chat-theme";
import type { ChatMessage } from "./use-chat";

export function isStaff(m: ChatMessage): boolean {
  return m.author.type === "auctioneer";
}

/**
 * Destaque do leiloeiro: tudo o que ele escreve fica aqui, com a mais nova sempre no topo (a lista
 * empurra as antigas para baixo). As mesmas falas também aparecem na conversa, com fundo cinza.
 * `compact` mostra só a última mensagem (celular, acima do botão de lance); o modo completo lista
 * todas e aceita o campo de escrita do painel como `children`. A fala mais nova ganha o fundo cheio
 * do tema (na loja, a cor principal da loja) e a borda pulsa a cada fala nova, para todos que estão
 * no leilão verem (`pulse`: ligue só depois de carregar o histórico, para não pulsar na abertura).
 */
export function HighlightFeed({
  tone,
  messages,
  compact = false,
  onDelete,
  children,
  className = "",
  hint,
  pulse = false,
}: {
  tone: ChatTone;
  messages: ChatMessage[];
  compact?: boolean;
  /** Painel: apagar uma mensagem do destaque. */
  onDelete?: (message: ChatMessage) => void;
  /** Painel: mensagens prontas e campo de escrita. */
  children?: ReactNode;
  className?: string;
  hint?: string;
  /** Pulsar a borda quando chega uma fala nova (o tema precisa ter `staffPulse`). */
  pulse?: boolean;
}) {
  const t = chatTheme[tone];
  const staff = messages.filter(isStaff);
  // Mais nova primeiro.
  const newestFirst = [...staff].reverse();
  const listRef = useRef<HTMLOListElement>(null);
  const lastId = staff.at(-1)?.id;

  // Fala nova depois de carregado: a borda pulsa (a chave remonta a moldura e reinicia a animação).
  const [seen, setSeen] = useState({ lastId, pulse });
  const [pulseKey, setPulseKey] = useState<string | null>(null);
  if (seen.lastId !== lastId || seen.pulse !== pulse) {
    setSeen({ lastId, pulse });
    if (seen.pulse && pulse && lastId && seen.lastId !== lastId) setPulseKey(lastId);
  }

  // Mensagem nova: a lista volta ao topo para mostrá-la.
  useLayoutEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = 0;
  }, [lastId]);

  if (compact) {
    const last = staff.filter((m) => !m.deleted).at(-1);
    if (!last) return null;
    // A última fala com o fundo cheio do tema; a chave remonta a caixa e a anima a cada fala nova.
    const row = t.staffLatest?.row ?? t.staff;
    const text = t.staffLatest?.text ?? t.text;
    const muted = t.staffLatest?.muted ?? t.muted;
    const accent = t.staffLatest?.text ?? t.link;
    return (
      <div key={last.id} role="status" className={`relative flex items-start gap-2.5 rounded-card px-3 py-2.5 text-sm motion-safe:animate-row-in ${row} ${text} ${className}`} style={t.style}>
        {pulse && pulseKey === last.id && t.staffPulse ? (
          <span aria-hidden className={`pointer-events-none absolute -inset-1 rounded-card border-[3px] opacity-0 motion-safe:animate-staff-pulse ${t.staffPulse}`} />
        ) : null}
        <Megaphone aria-hidden className={`mt-0.5 size-4 shrink-0 ${accent}`} />
        <p className="min-w-0 flex-1 leading-snug font-semibold wrap-anywhere">
          <span className={accent}>Leiloeiro:</span> {last.body}
          <time dateTime={last.created_at} className={`ml-1.5 text-[11px] font-normal whitespace-nowrap tabular ${muted}`}>
            {chatClock.format(new Date(last.created_at))}
          </time>
        </p>
      </div>
    );
  }

  if (staff.length === 0 && !children) return null;

  return (
    <section aria-label="Destaque do leiloeiro" className={`relative flex min-h-0 flex-col overflow-hidden rounded-card border ${t.staffBox} ${className}`} style={t.style}>
      {pulseKey && t.staffPulse ? (
        <span key={pulseKey} aria-hidden className={`pointer-events-none absolute inset-0 z-10 rounded-card border-[3px] opacity-0 motion-safe:animate-staff-pulse ${t.staffPulse}`} />
      ) : null}
      <header className={`flex items-center gap-2 border-b px-4 py-2.5 ${t.divider} ${t.staffAccent}`}>
        <Megaphone aria-hidden className="size-4" />
        <h2 className={`text-sm font-semibold ${t.text}`}>Destaque do leiloeiro</h2>
        {hint ? <span className={`ml-auto text-xs ${t.muted}`}>{hint}</span> : null}
      </header>
      <ol ref={listRef} className="flex max-h-56 min-h-0 flex-col gap-1.5 overflow-y-auto overscroll-contain px-3 py-3" aria-live="polite" aria-relevant="additions">
        {staff.length === 0 ? <li className={`py-3 text-center text-sm ${t.muted}`}>Nada no destaque ainda. Toque numa mensagem pronta ou escreva abaixo.</li> : null}
        {newestFirst.map((m, i) => {
          // A mais nova ganha o fundo cheio do tema (painel: verde musgo com texto branco).
          const latest = i === 0 && !m.deleted ? t.staffLatest : null;
          const text = latest?.text ?? t.text;
          const muted = latest?.muted ?? t.muted;
          return (
            <li key={m.id} className={`group flex items-start gap-2 rounded-field px-3 py-2 ${latest?.row ?? t.staff} ${i === 0 ? "motion-safe:animate-row-in" : ""}`}>
              <div className="min-w-0 flex-1 text-sm leading-snug">
                {m.reply_to ? (
                  <p className={`truncate text-xs ${muted}`}>
                    ↩ <span className="font-semibold">{m.reply_to.author}</span>: {m.reply_to.deleted ? "mensagem apagada" : m.reply_to.excerpt}
                  </p>
                ) : null}
                {m.deleted ? (
                  <p className={`italic ${t.muted}`}>Mensagem apagada</p>
                ) : (
                  <p className={`wrap-anywhere whitespace-pre-wrap ${text} ${i === 0 ? "font-semibold" : ""}`}>
                    {m.body}
                    <time dateTime={m.created_at} className={`ml-1.5 text-[11px] font-normal whitespace-nowrap tabular ${muted}`}>
                      {chatClock.format(new Date(m.created_at))}
                    </time>
                  </p>
                )}
              </div>
              {onDelete && !m.deleted ? (
                <button
                  type="button"
                  onClick={() => onDelete(m)}
                  className={`-my-1 -mr-1.5 flex size-9 shrink-0 items-center justify-center rounded-field transition-colors ${muted} ${latest ? "hover:bg-white/15 hover:text-white" : "hover:text-state-outbid"} focus-visible:outline-2 focus-visible:outline-dl-copper`}
                  aria-label="Apagar do destaque"
                >
                  <Trash2 aria-hidden className="size-4" />
                </button>
              ) : null}
            </li>
          );
        })}
      </ol>
      {children}
    </section>
  );
}
