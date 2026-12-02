import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { PublicStorefront } from "./api-types";

/**
 * Imagens das prévias de link (WhatsApp, redes), no cache da loja (tag `storefront:{slug}`, descartada quando
 * quem anuncia salva algo). Ficam em data URI ou base64 porque o cache guarda texto.
 */
const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000/api/v1";

/**
 * Logo da loja pronta para a prévia do link (opengraph-image), como data URI: SVG direto do arquivo
 * enviado; imagem em PNG (`/logo.png` da API), porque o gerador da prévia não desenha WebP. Os bytes
 * vêm por aqui porque o gerador recusa endereços locais (a API, no computador, fica em localhost).
 * No cache da loja; null sem logo ou se ela não carregar.
 */
export async function getStoreShareLogo(slug: string, logo: PublicStorefront["logo"]): Promise<string | null> {
  "use cache";
  cacheTag(`storefront:${slug}`);
  cacheLife("hours");

  if (logo.kind === "none" || !logo.url) return null;
  const [url, type] =
    logo.kind === "svg" ? [logo.url, "image/svg+xml"] : [`${API_URL}/storefronts/${encodeURIComponent(slug)}/logo.png`, "image/png"];
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!response.ok) return null;
    return `data:${type};base64,${Buffer.from(await response.arrayBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

/**
 * Prévia do link do produto (JPEG de 1200 x 630 montado pela API: a primeira foto no fundo da loja), em
 * base64 para caber no cache da loja. Null sem foto pronta: aí a página usa a prévia da loja.
 */
export async function getProductShareImage(slug: string, productSlug: string, background: string): Promise<string | null> {
  "use cache";
  cacheTag(`storefront:${slug}`);
  cacheLife("hours");

  const query = new URLSearchParams({ fundo: background.replace("#", "") });
  try {
    const response = await fetch(
      `${API_URL}/storefronts/${encodeURIComponent(slug)}/products/${encodeURIComponent(productSlug)}/share.jpg?${query}`,
      { signal: AbortSignal.timeout(6000) },
    );
    if (!response.ok) return null;
    return Buffer.from(await response.arrayBuffer()).toString("base64");
  } catch {
    return null;
  }
}
