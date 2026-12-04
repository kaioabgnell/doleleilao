"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { StoreBanner } from "@/lib/api-types";

/** Mesmo desenho das setas da galeria do produto (T-42). */
const arrowLook =
  "sf-banner-arrow flex size-11 shrink-0 items-center justify-center rounded-full bg-store-surface/90 text-store-text ring-1 ring-store-border transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-store-primary active:scale-95 motion-reduce:transition-none";

/**
 * Banners da loja (RF-B06): imagem do celular (4:5) e, a partir de 768 px, a do computador (3:1).
 * Rolagem com o dedo (scroll-snap), setas e marcadores; sem troca automática (T-43). As setas dão a
 * volta (do último para o primeiro). No computador ficam sobre o banner, nas laterais; no celular,
 * ao lado dos marcadores, para não cobrir o texto do banner.
 */
export function BannerCarousel({ banners }: { banners: StoreBanner[] }) {
  const track = useRef<HTMLUListElement>(null);
  const [current, setCurrent] = useState(0);
  const many = banners.length > 1;

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setCurrent(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { root: el, threshold: 0.6 },
    );
    el.querySelectorAll("li").forEach((li) => observer.observe(li));
    return () => observer.disconnect();
  }, [banners]);

  /** Rola só a faixa dos banners (sem mexer na rolagem da página). */
  function goTo(index: number) {
    const el = track.current;
    const slide = el?.children[index];
    if (!el || !slide) return;
    setCurrent(index);
    const left = slide.getBoundingClientRect().left - el.getBoundingClientRect().left + el.scrollLeft;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  }

  const go = (step: number) => goTo((current + step + banners.length) % banners.length);

  return (
    <section aria-roledescription="carrossel" aria-label="Destaques" className="sf-banners">
      <div className="relative">
        <ul ref={track} className="flex snap-x snap-mandatory gap-3 overflow-x-auto rounded-card [scrollbar-width:none]">
          {banners.map((banner, index) => {
            const image = (
              <picture>
                {banner.image_desktop_url ? <source media="(min-width: 768px)" srcSet={banner.image_desktop_url} /> : null}
                <img
                  src={banner.image_mobile_url}
                  alt={banner.title}
                  loading={index === 0 ? "eager" : "lazy"}
                  className={`aspect-[4/5] w-full rounded-card object-cover ${banner.image_desktop_url ? "md:aspect-[3/1]" : "md:aspect-[16/9]"}`}
                />
              </picture>
            );
            return (
              <li key={banner.id} data-index={index} className="w-full shrink-0 snap-start" aria-roledescription="slide" aria-label={`${index + 1} de ${banners.length}`}>
                {banner.link_url ? <a href={banner.link_url}>{image}</a> : image}
              </li>
            );
          })}
        </ul>
        {many ? (
          <>
            <button type="button" onClick={() => go(-1)} aria-label="Destaque anterior" className={`${arrowLook} absolute top-1/2 left-2 hidden -translate-y-1/2 shadow-md md:flex`}>
              <ChevronLeft aria-hidden className="size-6" />
            </button>
            <button type="button" onClick={() => go(1)} aria-label="Próximo destaque" className={`${arrowLook} absolute top-1/2 right-2 hidden -translate-y-1/2 shadow-md md:flex`}>
              <ChevronRight aria-hidden className="size-6" />
            </button>
          </>
        ) : null}
      </div>
      {many ? (
        <div className="mt-3 flex items-center justify-center gap-1">
          <button type="button" onClick={() => go(-1)} aria-label="Destaque anterior" className={`${arrowLook} mr-2 md:hidden`}>
            <ChevronLeft aria-hidden className="size-5" />
          </button>
          {banners.map((banner, index) => (
            <button
              key={banner.id}
              type="button"
              onClick={() => goTo(index)}
              aria-label={`Ir para o destaque ${index + 1}`}
              aria-current={current === index}
              className="flex size-11 items-center justify-center"
            >
              <span className={`block h-2 rounded-full transition-all ${current === index ? "w-6 bg-store-primary" : "w-2 bg-store-border"}`} />
            </button>
          ))}
          <button type="button" onClick={() => go(1)} aria-label="Próximo destaque" className={`${arrowLook} ml-2 md:hidden`}>
            <ChevronRight aria-hidden className="size-5" />
          </button>
        </div>
      ) : null}
    </section>
  );
}
