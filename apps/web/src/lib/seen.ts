/**
 * "Procurados por você" e buscas recentes (RF-V07, RF-V11, T-45): guardados só no aparelho
 * (localStorage). O servidor nunca recebe o histórico, só a pergunta "quais destes ainda estão ativos?".
 */

export const SEEN_KEY = "dl_seen";
export const SEARCHES_KEY = "dl_searches";
const SEEN_MAX = 20;
const SEARCHES_MAX = 5;

export interface SeenRef {
  kind: "auction" | "product";
  /** Endereço da loja. */
  store: string;
  /** Endereço do leilão ou do produto na loja. */
  id: string;
  at: number;
}

const SLUG = /^[a-z0-9-]{1,140}$/;

function read<T>(key: string): T[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function write(key: string, value: unknown[]): void {
  try {
    if (value.length === 0) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // modo privado ou armazenamento cheio: segue sem histórico
  }
}

export function readSeen(): SeenRef[] {
  return read<SeenRef>(SEEN_KEY).filter(
    (r) => (r?.kind === "auction" || r?.kind === "product") && SLUG.test(String(r.store)) && SLUG.test(String(r.id)),
  );
}

/** O mais recente primeiro, sem repetir, até 20. */
export function recordSeen(ref: Omit<SeenRef, "at">): void {
  if (!SLUG.test(ref.store) || !SLUG.test(ref.id)) return;
  const rest = readSeen().filter((r) => !(r.kind === ref.kind && r.store === ref.store && r.id === ref.id));
  write(SEEN_KEY, [{ ...ref, at: Date.now() }, ...rest].slice(0, SEEN_MAX));
  document.documentElement.dataset.seen = "1";
}

export function clearSeen(): void {
  write(SEEN_KEY, []);
  delete document.documentElement.dataset.seen;
}

export function readSearches(): string[] {
  return read<string>(SEARCHES_KEY).filter((s) => typeof s === "string" && s.length >= 2).slice(0, SEARCHES_MAX);
}

export function recordSearch(term: string): void {
  const q = term.trim().replace(/\s+/g, " ").slice(0, 80);
  if (q.length < 2) return;
  write(SEARCHES_KEY, [q, ...readSearches().filter((s) => s.toLowerCase() !== q.toLowerCase())].slice(0, SEARCHES_MAX));
}

/**
 * Roda no <head> antes da pintura: com histórico no aparelho, marca `<html data-seen>` e o CSS
 * reserva o espaço de "Procurados por você" antes de o React carregar (sem pulo, CLS 0).
 */
export const seenHeadScript = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(SEEN_KEY)})||"[]");if(Array.isArray(s)&&s.length)document.documentElement.dataset.seen="1"}catch(e){}`;
