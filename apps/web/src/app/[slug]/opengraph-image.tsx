import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { surface } from "@doleleilao/design-tokens";
import { getStoreShareLogo } from "@/lib/share-images";
import { storeThemeVars } from "@/lib/store-theme";
import { getStorefront } from "@/lib/storefront";

/**
 * Prévia do link da loja no WhatsApp, no Instagram e no Google (og:image de `/{slug}` e das páginas
 * dela que não têm imagem própria). Mostra a logo de quem anuncia sobre o fundo da loja; sem logo
 * (ou se ela não carregar), a logo da Dole Leilão. Sai em PNG, que o WhatsApp sempre lê.
 *
 * A logo fica dentro do quadrado central (até 560 × 280 num quadro de 1200 × 630): quando o WhatsApp
 * mostra a prévia pequena, ele corta o centro em quadrado, e a logo continua inteira.
 */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const alt = "Logo da página de leilões";

export default async function StoreShareImage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const lookup = await getStorefront(slug.toLowerCase());
  const storefront = lookup.kind === "found" ? lookup.storefront : null;
  const logo = storefront ? await getStoreShareLogo(storefront.slug, storefront.logo) : null;

  if (!storefront || !logo) {
    // O PNG da marca tem fundo branco: o cartão inteiro fica branco para não aparecer um quadrado.
    return card(surface.card, await brandMark(), { width: 360, height: 360 });
  }

  return card(storeThemeVars(storefront)["--store-bg"], logo, { width: 560, height: 280 });
}

function card(background: string, src: string | null, box: { width: number; height: number }) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background }}>
        {/* <img> mesmo: o ImageResponse (Satori) não usa o next/image. */}
        {src ?<img src={src} alt="" width={box.width} height={box.height} style={{ objectFit: "contain" }} /> : null}
      </div>
    ),
    size,
  );
}

/**
 * Logo vertical da Dole Leilão (PNG de apps/web/public/brand). No computador o Next roda de dentro de
 * apps/web; na Hostinger, a partir da raiz do monorepo (infra/hostinger/README.md). Por isso os dois caminhos.
 */
async function brandMark(): Promise<string | null> {
  for (const base of [process.cwd(), join(process.cwd(), "apps/web")]) {
    try {
      const data = await readFile(join(base, "public/brand/dole-leilao-512.png"), "base64");
      return `data:image/png;base64,${data}`;
    } catch {
      // tenta o próximo caminho
    }
  }
  return null;
}
