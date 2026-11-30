import "server-only";

/**
 * IP do visitante para a API (os limites de requisição contam por IP). No desenvolvimento a API
 * confia no proxy local e lê o X-Forwarded-For. Na Hostinger o site chega à API pela CDN, então
 * vai também o X-Visitor-Ip, assinado com o segredo compartilhado `BFF_SECRET` (o mesmo da API).
 */
export function visitorIpHeaders(ip: string | null | undefined): Record<string, string> {
  if (!ip) return {};
  const headers: Record<string, string> = { "X-Forwarded-For": ip };
  const secret = process.env.BFF_SECRET;
  if (secret) {
    headers["X-Visitor-Ip"] = ip;
    headers["X-Bff-Secret"] = secret;
  }
  return headers;
}

/** IP de quem fez a requisição ao site (Cloudflare, proxy da hospedagem ou direto). */
export function ipFromHeaders(headers: Headers): string | null {
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headers.get("x-real-ip") ??
    null
  );
}
