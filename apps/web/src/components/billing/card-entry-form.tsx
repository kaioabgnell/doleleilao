"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { FlaskConical, Lock } from "lucide-react";
import { CardCvcElement, CardExpiryElement, CardNumberElement, Elements, useElements, useStripe } from "@stripe/react-stripe-js";
import type { StripeCardNumberElementOptions } from "@stripe/stripe-js";
import { Alert } from "@/components/ui/alert";
import { describedBy, Field, inputClass } from "@/components/ui/field";
import { LabelWithHelp } from "@/components/ui/label-with-help";
import type { BillingSettings, FieldErrors, PaymentCard, PaymentGatewayInfo } from "@/lib/api-types";
import { panelRequest } from "@/lib/panel-client";
import { getStripe, loadGateway, stripeFieldStyle } from "@/lib/stripe";

type Props = {
  id: string;
  onSaved: (card: PaymentCard) => void;
  onBusy?: (busy: boolean) => void;
  actions?: ReactNode;
};

/**
 * Campos do cartão do leiloeiro (D-54, D-77), usados em Configurações → Pagamento e no modal que pede o
 * cartão ao patrocinar (D-73). Número, validade e CVC são campos da Stripe (iframes): o número nunca
 * passa pelo nosso site nem pela API. O banco confere o cartão na hora (SetupIntent), e a API guarda
 * só a referência da Stripe, a bandeira, os 4 últimos dígitos, o nome e a validade.
 *
 * Os botões ficam com quem usa (`actions`); o de enviar usa `type="submit"` e `form={id}`.
 */
export function CardEntryForm(props: Props) {
  // undefined: carregando; null: a API está sem a chave da Stripe.
  const [gateway, setGateway] = useState<PaymentGatewayInfo | null | undefined>(undefined);
  useEffect(() => {
    let active = true;
    void loadGateway().then((info) => active && setGateway(info));
    return () => {
      active = false;
    };
  }, []);

  if (gateway === undefined) {
    return (
      <div className="flex flex-col gap-4" aria-busy="true">
        <div className="h-56 animate-pulse rounded-field bg-dl-page" />
        {props.actions}
      </div>
    );
  }
  if (gateway === null) {
    return (
      <div className="flex flex-col gap-4">
        <Alert tone="error" title="O cadastro de cartão está indisponível agora. Tente de novo mais tarde." />
        {props.actions}
      </div>
    );
  }
  return (
    <Elements stripe={getStripe()} options={{ locale: "pt-BR" }}>
      <StripeCardForm {...props} testMode={gateway.mode === "test"} />
    </Elements>
  );
}

/** Classes do contêiner dos campos da Stripe: o mesmo visual do `inputClass`, com foco e erro pelas classes que ela aplica. */
const stripeBox =
  "flex min-h-11 w-full flex-col justify-center rounded-field border border-dl-line bg-dl-card px-3 [&.StripeElement--focus]:border-dl-copper [&.StripeElement--focus]:outline-2 [&.StripeElement--focus]:outline-dl-copper/30 [&.StripeElement--invalid]:border-state-outbid";

type StripeField = "number" | "expiry" | "cvc";

function StripeCardForm({ id, onSaved, onBusy, actions, testMode }: Props & { testMode: boolean }) {
  const router = useRouter();
  const stripe = useStripe();
  const elements = useElements();
  const [holder, setHolder] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<StripeField, string>>>({});
  const [message, setMessage] = useState<string | null>(null);
  // Os campos da Stripe não enxergam o CSS da página: as cores do tema vão por aqui.
  const [style] = useState(() => (typeof document === "undefined" ? undefined : stripeFieldStyle()));
  const options = (placeholder?: string): StripeCardNumberElementOptions => ({
    style,
    ...(placeholder ? { placeholder } : {}),
  });

  const err = (key: string) => errors[key]?.[0];
  const onField = (field: StripeField) => (e: { error?: { message: string } }) => setFieldErrors((prev) => ({ ...prev, [field]: e.error?.message }));

  async function onSubmit() {
    const card = elements?.getElement(CardNumberElement);
    if (!stripe || !card) return;
    setErrors({});
    setMessage(null);
    if (holder.trim().length < 3) {
      setErrors({
        holder_name: ["Informe o nome como está impresso no cartão."],
      });
      return;
    }

    onBusy?.(true);
    const setup = await panelRequest<{ client_secret: string }>("billing/card/setup", { method: "POST" });
    if (!setup.ok || !setup.data) {
      onBusy?.(false);
      setMessage(setup.message ?? "Não foi possível falar com o banco. Tente de novo.");
      if (setup.status === 401) router.refresh();
      return;
    }

    // O banco confere o cartão aqui (e pode pedir a confirmação no app dele, o 3DS).
    const confirmed = await stripe.confirmCardSetup(setup.data.client_secret, {
      payment_method: { card, billing_details: { name: holder.trim() } },
    });
    if (confirmed.error || !confirmed.setupIntent) {
      onBusy?.(false);
      setMessage(confirmed.error?.message ?? "O banco não confirmou este cartão. Confira os dados ou use outro cartão.");
      return;
    }

    const result = await panelRequest<BillingSettings>("billing/card", {
      method: "PUT",
      body: { setup_intent_id: confirmed.setupIntent.id },
    });
    onBusy?.(false);
    if (!result.ok || !result.data?.card) {
      setErrors(result.errors ?? {});
      setMessage(result.errors?.card?.[0] ?? result.message ?? "Não foi possível salvar o cartão.");
      if (result.status === 401) router.refresh();
      return;
    }
    setHolder("");
    card.clear();
    elements?.getElement(CardExpiryElement)?.clear();
    elements?.getElement(CardCvcElement)?.clear();
    onSaved(result.data.card);
  }

  return (
    <form
      id={id}
      className="flex flex-col gap-4"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        // No modal do patrocínio, este formulário fica (na árvore do React) dentro do formulário do lote.
        e.stopPropagation();
        void onSubmit();
      }}
    >
      {message ? <Alert tone="error" title={message} /> : null}

      {testMode ? (
        <Alert tone="info" title="Modo de teste: nada é cobrado de verdade">
          <span className="inline-flex items-start gap-1.5">
            <FlaskConical aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span>
              Use o cartão <span className="font-medium text-dl-ink tabular">4242 4242 4242 4242</span>, qualquer validade futura e qualquer CVV. Cartão de
              verdade é recusado.
            </span>
          </span>
        </Alert>
      ) : null}

      {/* Como o Field, com o "?" que explica o botão "Usar" (o Link da Stripe) dentro do campo. */}
      <div className="flex flex-col gap-1.5">
        <LabelWithHelp htmlFor={`${id}-number`} label="Número do cartão" helpTitle="O que é o botão “Usar” no campo do cartão?">
          <p>
            É o <strong className="font-medium text-dl-ink">Link</strong>, a carteira da Stripe, empresa que processa os pagamentos da Dole Leilão. Se você já
            guardou um cartão no Link (em qualquer site que usa a Stripe), toque em “Usar”: chega um código por SMS no seu celular e o cartão é preenchido sozinho.
          </p>
          <p className="mt-2">Não é obrigatório: você pode ignorar o botão e digitar o cartão normalmente. A cobrança é a mesma nos dois casos.</p>
        </LabelWithHelp>
        <CardNumberElement
          id={`${id}-number`}
          className={stripeBox}
          options={{ ...options("0000 0000 0000 0000"), showIcon: true }}
          onChange={onField("number")}
        />
        {fieldErrors.number ? (
          <p role="alert" className="text-sm font-medium text-state-outbid">
            {fieldErrors.number}
          </p>
        ) : (
          <p className="text-sm text-dl-ink-muted">Visa, Mastercard, Elo, American Express, Hipercard ou Diners</p>
        )}
      </div>

      <Field id={`${id}-holder`} label="Nome impresso no cartão" error={err("holder_name")}>
        <input
          id={`${id}-holder`}
          className={`${inputClass} uppercase`}
          autoComplete="cc-name"
          autoCapitalize="characters"
          spellCheck={false}
          value={holder}
          onChange={(e) => setHolder(e.target.value)}
          maxLength={60}
          required
          aria-invalid={!!err("holder_name")}
          aria-describedby={describedBy(`${id}-holder`, err("holder_name"))}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field id={`${id}-expiry`} label="Validade" hint="Mês e ano: MM/AA" error={fieldErrors.expiry}>
          <CardExpiryElement id={`${id}-expiry`} className={stripeBox} options={options("MM/AA")} onChange={onField("expiry")} />
        </Field>
        <Field id={`${id}-cvc`} label="Código de segurança (CVV)" hint="3 ou 4 dígitos, no verso ou na frente do cartão" error={fieldErrors.cvc}>
          <CardCvcElement id={`${id}-cvc`} className={stripeBox} options={options("CVV")} onChange={onField("cvc")} />
        </Field>
      </div>

      <p className="flex items-start gap-2 text-sm text-dl-ink-muted">
        <Lock aria-hidden className="mt-0.5 size-4 shrink-0" />O banco confere o cartão na hora. Os dados vão direto para a Stripe, que processa os pagamentos:
        guardamos só a bandeira, os 4 últimos dígitos, o nome e a validade.
      </p>

      {actions}
    </form>
  );
}
