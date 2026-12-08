import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { FavoriteButton } from "@/components/store/favorite-button";
import { ProductAuctionCta } from "@/components/store/product-auction-cta";
import { ViewCounter } from "@/components/store/view-counter";
import { SeenRecorder } from "@/components/aovivo/seen-recorder";
import { ProductDetailLayout } from "@/components/store/templates/product-detail";
import type { BidderAuctionSituation } from "@/lib/api-types";
import { bidderApi, getBidder, getFavoriteIds } from "@/lib/bidder-session";
import { formatCents } from "@/lib/money";
import { getProduct, getStorefront } from "@/lib/storefront";

export async function generateMetadata({ params }: PageProps<"/[slug]/produto/[produto]">): Promise<Metadata> {
  const { slug, produto } = await params;
  const [product, lookup] = await Promise.all([getProduct(slug, produto), getStorefront(slug)]);
  if (!product) return { title: "Produto não encontrado" };
  // Prévia do link: a foto em JPEG de 1200 x 630 (./previa.jpg). O ?v= muda com a foto, para o WhatsApp não
  // ficar com a antiga. Sem foto pronta, nada aqui: a página herda a prévia da loja (logo de quem anuncia).
  const photo = product.photos.find((p) => p.status === "ready");
  const store = lookup.kind === "found" ? lookup.storefront.display_name : undefined;
  return {
    title: product.title,
    description: product.description?.slice(0, 160) ?? `Lance inicial ${formatCents(product.starting_price_cents)}.`,
    alternates: { canonical: `/${slug}/produto/${produto}` },
    openGraph: photo
      ? {
          type: "website",
          locale: "pt_BR",
          siteName: store,
          images: [{ url: `/${slug}/produto/${produto}/previa.jpg?v=${photo.id}`, width: 1200, height: 630, type: "image/jpeg", alt: product.title }],
        }
      : undefined,
  };
}

export default function ProductPage(props: PageProps<"/[slug]/produto/[produto]">) {
  return (
    <Suspense fallback={<div className="mx-auto h-[32rem] w-full max-w-6xl animate-pulse" aria-busy="true" />}>
      <ProductDetail params={props.params} />
    </Suspense>
  );
}

async function ProductDetail({ params }: Pick<PageProps<"/[slug]/produto/[produto]">, "params">) {
  const { slug, produto } = await params;
  const [product, bidder, favorites, lookup] = await Promise.all([getProduct(slug, produto), getBidder(), getFavoriteIds(), getStorefront(slug)]);
  if (!product || lookup.kind !== "found") notFound();
  const favorite = favorites.includes(product.id);
  const auction = product.status === "in_auction" ? (product.auction ?? null) : null;
  // "Começa hoje/amanhã às 20h" usa a hora atual: com leilão, renderiza na hora da requisição.
  if (auction) await connection();
  const situation = auction && bidder ? await bidderApi<BidderAuctionSituation>(`/bidders/me/auctions/${encodeURIComponent(auction.slug)}`) : null;

  const notice = auction ? (
    <ProductAuctionCta slug={slug} auction={auction} loggedIn={bidder !== null} participating={situation?.ok ? situation.data.participating : false} />
  ) : product.status === "in_auction" ? (
      <p className="rounded-card border border-state-live/30 bg-state-live/5 p-4 text-sm">
        Este produto está num leilão.{" "}
        <Link href={`/${slug}/leiloes`} className="font-semibold text-store-link underline-offset-4 hover:underline">
          Ver os leilões
        </Link>
      </p>
    ) : product.status === "sold" ? (
      <p className="rounded-card border border-store-border bg-store-surface p-4 text-sm text-store-text-muted">Este produto já foi arrematado.</p>
    ) : (
      <p className="rounded-card border border-store-border bg-store-surface p-4 text-sm text-store-text-muted">
        Este produto ainda não está num leilão. {bidder ? "Favorite para acompanhar." : "Cadastre-se na loja para dar lances quando ele entrar num leilão."}
      </p>
    );

  return (
    <>
      {/* "Procurados por você" na página Ao vivo (RF-V11): só no aparelho, e só produto em leilão. */}
      {auction ? <SeenRecorder kind="product" store={slug} id={product.slug} /> : null}
      <ProductDetailLayout
      template={lookup.storefront.theme.template}
      slug={slug}
      product={product}
      favorite={<FavoriteButton key={`${product.id}-${favorite}`} slug={slug} productId={product.id} initial={favorite} loggedIn={bidder !== null} className="shrink-0 border border-store-border" />}
      views={<ViewCounter slug={slug} productSlug={product.slug} initial={product.views_count} />}
      notice={notice}
      />
    </>
  );
}
