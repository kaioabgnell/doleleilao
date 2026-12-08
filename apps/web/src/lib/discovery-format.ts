/** Textos de data e contagem da página Ao vivo, no horário de Brasília. Sem dependência do servidor. */
import { toLocalInputs } from "./auction-time";

const weekdayShort = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short" });
const weekdayLong = new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "long" });

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Hoje", "Amanhã" ou null (outro dia). */
function relativeDay(iso: string, now: Date): "Hoje" | "Amanhã" | null {
  const day = toLocalInputs(iso).date;
  if (day === toLocalInputs(now.toISOString()).date) return "Hoje";
  if (day === toLocalInputs(new Date(now.getTime() + 86_400_000).toISOString()).date) return "Amanhã";
  return null;
}

function dayMonth(iso: string): string {
  const [, m, d] = toLocalInputs(iso).date.split("-");
  return `${d}/${m}`;
}

/** "Hoje · 19:00", "Amanhã · 19:00" ou "Sáb, 19/12 · 19:00". */
export function cardWhen(iso: string, now = new Date()): string {
  const rel = relativeDay(iso, now);
  const day = rel ?? `${capitalize(weekdayShort.format(new Date(iso)).replace(".", ""))}, ${dayMonth(iso)}`;
  return `${day} · ${toLocalInputs(iso).time}`;
}

/** Título do grupo em "Próximos leilões": "Hoje", "Amanhã" ou "Sábado, 19/12". */
export function dayHeading(iso: string, now = new Date()): string {
  return relativeDay(iso, now) ?? `${capitalize(weekdayLong.format(new Date(iso)))}, ${dayMonth(iso)}`;
}

/** Chave do dia (Brasília) para agrupar. */
export function dayKey(iso: string): string {
  return toLocalInputs(iso).date;
}

/** "Ao vivo · item 3 de 10" */
export function liveLine(position: number | null, total: number): string {
  return position ? `Ao vivo · item ${position} de ${total}` : "Ao vivo agora";
}

/** "nov/2026" a partir de "2026-11". */
export function memberSince(yearMonth: string): string {
  const [y, m] = yearMonth.split("-").map(Number);
  const month = new Intl.DateTimeFormat("pt-BR", { month: "short", timeZone: "UTC" }).format(new Date(Date.UTC(y, (m || 1) - 1, 15))).replace(".", "");
  return `${month}/${y}`;
}

/** "1 item", "10 itens". */
export function plural(n: number, one: string, many: string): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

/** Contagem regressiva: "Começa em 2 h 15 min", "Começa em 12:04" na última hora, "Começando" no horário. */
export function startsIn(iso: string, nowMs: number): string | null {
  const ms = Date.parse(iso) - nowMs;
  if (ms > 24 * 3_600_000) return null;
  if (ms <= 0) return "Começando";
  const totalSeconds = Math.ceil(ms / 1000);
  if (totalSeconds < 3600) {
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `Começa em ${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  const h = Math.floor(totalSeconds / 3600);
  const min = Math.floor((totalSeconds % 3600) / 60);
  return `Começa em ${h} h${min ? ` ${min} min` : ""}`;
}

/** Endereço do leilão e do produto na loja (a página Ao vivo sempre leva à loja). */
export function auctionHref(store: string, slug: string): string {
  return `/${store}/leilao/${slug}`;
}

export function productHref(store: string, slug: string): string {
  return `/${store}/produto/${slug}`;
}
