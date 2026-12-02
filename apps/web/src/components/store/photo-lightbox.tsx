"use client";

import { useLayoutEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { ProductPhoto } from "@/lib/api-types";

/** Miniatura que escolhe a foto (na galeria clara ou, com `dark`, na tela cheia). */
export function PhotoThumb({ photo, active, label, onClick, dark = false }: { photo: ProductPhoto; active: boolean; label: string; onClick: () => void; dark?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-current={active}
      className={`block overflow-hidden rounded-field border-2 transition-[border-color,opacity] duration-150 focus-visible:outline-2 focus-visible:outline-store-primary ${
        active ? "border-store-primary" : dark ? "border-transparent opacity-60 hover:opacity-100" : "border-store-border hover:border-store-text-muted"
      }`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura */}
      <img src={photo.thumb ?? photo.zoom.webp ?? ""} alt="" width={64} height={64} loading="lazy" className="aspect-square w-full bg-store-surface object-cover" />
    </button>
  );
}

/**
 * Foto em tela cheia, por cima da página: setas, teclado e deslizar passam as fotos; X, Esc ou
 * tocar fora voltam. Quem abre guarda o índice, então ao fechar a galeria fica na mesma foto.
 */
export function PhotoLightbox({
  photos,
  index,
  title,
  closeLabel,
  onIndex,
  onClose,
}: {
  photos: ProductPhoto[];
  index: number;
  title: string;
  /** Rótulo do X para leitores de tela, ex.: "Fechar e voltar ao produto". */
  closeLabel: string;
  onIndex: (i: number) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const touchX = useRef<number | null>(null);
  const count = photos.length;
  const photo = photos[index];
  const go = (step: number) => onIndex((index + step + count) % count);

  // Antes da pintura: o diálogo já nasce na camada de cima, sem piscar no meio da página.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const opener = document.activeElement as HTMLElement | null;
    dialog.showModal();
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = overflow;
      opener?.focus();
    };
  }, []);

  if (!photo) return null;

  return (
    <dialog
      ref={ref}
      aria-label={`Fotos de ${title}`}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onKeyDown={(e) => {
        if (count < 2) return;
        if (e.key === "ArrowRight") go(1);
        if (e.key === "ArrowLeft") go(-1);
      }}
      className="fixed inset-0 m-0 flex h-dvh max-h-none w-screen max-w-none flex-col bg-transparent p-0 text-white backdrop:bg-black/90 motion-safe:animate-[dl-fade-in_180ms_ease-out]"
    >
      <div className="flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-2">
        <p className="min-w-0 truncate text-sm font-medium text-white/80">
          {title} <span className="tabular text-white/60">· {index + 1} de {count}</span>
        </p>
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="flex size-11 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white"
          aria-label={closeLabel}
        >
          <X aria-hidden className="size-6" />
        </button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-16"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        onTouchStart={(e) => {
          touchX.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const start = touchX.current;
          const end = e.changedTouches[0]?.clientX;
          touchX.current = null;
          if (count < 2 || start === null || end === undefined || Math.abs(end - start) < 40) return;
          go(end < start ? 1 : -1);
        }}
      >
        <picture key={photo.id} className="contents">
          {photo.zoom.avif ? <source type="image/avif" srcSet={photo.zoom.avif} /> : null}
          <img src={photo.zoom.webp!} alt={`${title}, foto ${index + 1} de ${count}`} className="max-h-full max-w-full rounded-field object-contain motion-safe:animate-[dl-fade-in_200ms_ease-out]" />
        </picture>
        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Foto anterior"
              className="absolute top-1/2 left-2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white sm:left-4"
            >
              <ChevronLeft aria-hidden className="size-7" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Próxima foto"
              className="absolute top-1/2 right-2 flex size-12 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition-colors hover:bg-white/20 focus-visible:outline-2 focus-visible:outline-white sm:right-4"
            >
              <ChevronRight aria-hidden className="size-7" />
            </button>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        <ul className="flex justify-center gap-2 overflow-x-auto px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]" aria-label="Fotos">
          {photos.map((p, i) => (
            <li key={p.id} className="w-14 shrink-0 sm:w-16">
              <PhotoThumb photo={p} active={i === index} label={`Ver foto ${i + 1}`} onClick={() => onIndex(i)} dark />
            </li>
          ))}
        </ul>
      ) : null}
    </dialog>
  );
}
