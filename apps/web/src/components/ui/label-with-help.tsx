"use client";

import { useId, useState, type ReactNode } from "react";
import { CircleHelp, X } from "lucide-react";

/**
 * Rótulo de campo com um "?" ao lado: tocar abre a explicação logo abaixo do rótulo (sem cobrir o
 * campo, também dentro de modal e no celular); tocar de novo, no X ou Esc fecha.
 */
export function LabelWithHelp({ htmlFor, label, helpTitle, children }: { htmlFor: string; label: string; helpTitle: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  return (
    <>
      <div className="flex items-center gap-1">
        <label htmlFor={htmlFor} className="text-sm font-medium text-dl-ink">
          {label}
        </label>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={helpTitle}
          title={helpTitle}
          onClick={() => setOpen((v) => !v)}
          className="-my-2 flex size-9 items-center justify-center rounded-full text-dl-ink-muted hover:text-dl-copper focus-visible:outline-2 focus-visible:outline-dl-copper aria-expanded:text-dl-copper"
        >
          <CircleHelp aria-hidden className="size-4" />
        </button>
      </div>
      {open ? (
        <div
          id={panelId}
          role="note"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              setOpen(false);
            }
          }}
          className="relative rounded-field border border-dl-line bg-dl-page p-3 pr-10 text-sm text-dl-ink-muted"
        >
          <p className="mb-1 font-semibold text-dl-ink">{helpTitle}</p>
          {children}
          <button
            type="button"
            aria-label="Fechar explicação"
            onClick={() => setOpen(false)}
            className="absolute top-1 right-1 flex size-9 items-center justify-center rounded-full text-dl-ink-muted hover:text-dl-ink focus-visible:outline-2 focus-visible:outline-dl-copper"
          >
            <X aria-hidden className="size-4" />
          </button>
        </div>
      ) : null}
    </>
  );
}
