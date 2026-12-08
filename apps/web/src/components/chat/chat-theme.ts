import type { CSSProperties } from "react";

/** Onde o chat aparece: na loja (cores do leiloeiro) ou no painel (marca Dole Leilão). */
export type ChatTone = "store" | "panel";

export interface ChatTheme {
  box: string;
  divider: string;
  text: string;
  muted: string;
  link: string;
  input: string;
  send: string;
  bubble: string;
  /** Fundo do destaque do leiloeiro. */
  staff: string;
  /** Linha do leiloeiro na conversa: cinza tirado da cor do texto (funciona no fundo claro e no Ébano). */
  staffRow: string;
  chipSolid: string;
  /** Caixa "Destaque do leiloeiro": borda e fundo. */
  staffBox: string;
  /** Ícone e cabeçalho do destaque. */
  staffAccent: string;
  /** A fala mais nova do destaque. `null`: igual às outras, só em negrito. */
  staffLatest: { row: string; text: string; muted: string } | null;
  /** Borda que pulsa no destaque a cada fala nova. `null`: sem pulso. */
  staffPulse: string | null;
  chip: string;
  hover: string;
  style?: CSSProperties;
}

export const chatTheme: Record<ChatTone, ChatTheme> = {
  store: {
    box: "border-store-border bg-store-surface",
    divider: "border-store-border",
    text: "text-store-text",
    muted: "text-store-text-muted",
    link: "text-store-link",
    input: "border-store-border bg-store-surface text-store-text placeholder:text-store-text-muted focus:border-store-primary focus:outline-store-primary/30",
    send: "bg-store-primary text-store-on-primary hover:bg-store-primary-hover",
    bubble: "bg-store-bg",
    staff: "bg-store-accent/15",
    // A voz do leiloeiro ganha a cor da loja: na conversa, no destaque e na última fala, para todos verem.
    staffRow: "border-l-4 border-store-primary bg-store-primary/10",
    chipSolid: "bg-store-primary text-store-on-primary",
    staffBox: "border-store-primary/60 bg-store-surface",
    staffAccent: "bg-store-primary/10 text-store-link",
    staffLatest: { row: "bg-store-primary shadow-sm", text: "text-store-on-primary", muted: "text-store-on-primary/80" },
    staffPulse: "border-store-primary",
    chip: "border-store-border bg-store-surface text-store-text hover:border-store-primary",
    hover: "hover:bg-store-bg",
  },
  panel: {
    box: "border-dl-line bg-dl-card",
    divider: "border-dl-line",
    text: "text-dl-ink",
    muted: "text-dl-ink-muted",
    link: "text-dl-copper",
    input: "border-dl-line bg-dl-card text-dl-ink placeholder:text-dl-ink-muted/70 focus:border-dl-copper focus:outline-dl-copper/30",
    send: "bg-dl-copper text-white hover:bg-dl-copper-hover",
    bubble: "bg-dl-page",
    // A voz do leiloeiro no pregão é verde musgo: na conversa e no destaque.
    staff: "bg-dl-moss/10",
    staffRow: "border-l-4 border-dl-moss bg-dl-moss/10",
    chipSolid: "bg-dl-moss text-white",
    staffBox: "border-dl-moss/50 bg-dl-card",
    staffAccent: "bg-dl-moss/10 text-dl-moss",
    staffLatest: { row: "bg-dl-moss shadow-sm", text: "text-white", muted: "text-white/80" },
    staffPulse: "border-dl-moss",
    chip: "border-dl-line bg-dl-card text-dl-ink hover:border-dl-copper hover:text-dl-copper",
    hover: "hover:bg-dl-page",
    // Os avatares usam as variáveis da loja; no painel, as cores da marca.
    style: { "--store-primary": "var(--dl-copper-600)", "--store-on-primary": "var(--dl-surface-card)" } as CSSProperties,
  },
};

export const chatClock = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" });
