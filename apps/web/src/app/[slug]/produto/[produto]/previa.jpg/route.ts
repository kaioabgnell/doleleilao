import { storeThemeVars } from "@/lib/store-theme";
import { getProductShareImage } from "@/lib/share-images";
import { getStorefront } from "@/lib/storefront";

/**
 * `/{slug}/produto/{produto}/previa.jpg`: a prévia do link do produto no WhatsApp e nas redes (og:image da
 * página do produto). A primeira foto, inteira, no fundo da loja, em JPEG de 1200 x 630 (a API monta: foto
 * em PNG ficaria pesada demais para o WhatsApp mostrar). Fica no domínio do site, e não no da API.
 */
export async function GET(_request: Request, { params }: RouteContext<"/[slug]/produto/[produto]/previa.jpg">) {
  const { slug, produto } = await params;
  const lookup = await getStorefront(slug.toLowerCase());
  if (lookup.kind !== "found") return new Response(null, { status: 404 });

  const image = await getProductShareImage(lookup.storefront.slug, produto, storeThemeVars(lookup.storefront)["--store-bg"]);
  if (!image) return new Response(null, { status: 404 });

  return new Response(Buffer.from(image, "base64"), {
    headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
