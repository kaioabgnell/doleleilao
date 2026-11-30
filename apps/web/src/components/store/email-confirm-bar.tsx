"use client";

import { useActionState } from "react";
import { MailWarning } from "lucide-react";
import { resendBidderVerification, type StoreFormState } from "@/app/[slug]/acoes";
import { StoreSubmit } from "./store-ui";

/** Faixa "Confirme seu e-mail" com o reenvio do link (sem sair da página). */
export function EmailConfirmBar({ email }: { email: string }) {
  const [state, action] = useActionState<StoreFormState>(resendBidderVerification, {});
  const feedback = state.success ?? state.message;

  return (
    <aside aria-labelledby="confirme-email" className="border-b border-store-border bg-store-surface">
      <form action={action} className="mx-auto flex w-full max-w-[80rem] flex-col gap-3 px-4 py-3 @3xl:flex-row @3xl:items-center @3xl:gap-5 @3xl:px-6">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <MailWarning aria-hidden className="mt-0.5 size-5 shrink-0 text-store-link" />
          <p className="text-sm">
            <strong id="confirme-email" className="font-semibold">Confirme seu e‑mail.</strong>{" "}
            <span className="text-store-text-muted" aria-live="polite">
              {feedback ?? <>Mandamos um link para <span className="text-store-text wrap-anywhere">{email}</span>. Alguns leilões só aceitam lances depois da confirmação.</>}
            </span>
          </p>
        </div>
        {state.success ? null : <StoreSubmit pending="Enviando…">Reenviar link</StoreSubmit>}
      </form>
    </aside>
  );
}
