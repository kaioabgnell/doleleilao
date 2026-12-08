"use client";

/**
 * Stripe no navegador (D-77): os campos do cartão e a confirmação do banco (3DS). A chave
 * publicável vem da API (`billing/gateway`), do modo em uso (STRIPE_MODE=test ou live): trocar o
 * modo no servidor não exige reconstruir o site.
 */
import { loadStripe, type Stripe, type StripeCardNumberElementOptions } from "@stripe/stripe-js";
import type { PaymentGatewayInfo } from "./api-types";
import { panelRequest } from "./panel-client";

let gateway: Promise<PaymentGatewayInfo | null> | null = null;
let stripe: Promise<Stripe | null> | null = null;

/** Modo e chave publicável, pedidos uma vez por visita. Nulo se a API não tem a chave. */
export function loadGateway(): Promise<PaymentGatewayInfo | null> {
  gateway ??= panelRequest<PaymentGatewayInfo>("billing/gateway").then((r) => {
    if (r.ok && r.data?.publishable_key) return r.data;
    gateway = null; // tenta de novo na próxima vez (sessão caiu, API fora do ar)
    return null;
  });
  return gateway;
}

export function getStripe(): Promise<Stripe | null> {
  stripe ??= loadGateway().then((info) => {
    if (info) return loadStripe(info.publishable_key, { locale: "pt-BR" });
    stripe = null;
    return null;
  });
  return stripe;
}

/**
 * Estilo dos campos da Stripe, que ficam em iframes e não enxergam as variáveis do CSS: as cores
 * do tema são lidas na hora, das mesmas variáveis das classes `dl-*` e `state-*`.
 */
export function stripeFieldStyle(): StripeCardNumberElementOptions["style"] {
  const css = getComputedStyle(document.documentElement);
  const token = (name: string) => css.getPropertyValue(name).trim() || undefined;
  return {
    base: {
      color: token("--color-dl-ink"),
      fontFamily: getComputedStyle(document.body).fontFamily,
      fontSize: "16px",
      lineHeight: "24px",
      "::placeholder": { color: token("--color-dl-ink-muted") },
    },
    invalid: { color: token("--color-state-outbid"), iconColor: token("--color-state-outbid") },
  };
}

/**
 * O banco pediu confirmação (3DS): abre a janela dele por cima da página. Devolve a mensagem de
 * erro, ou null se o cliente confirmou (a API ainda confere o pagamento pelo gateway).
 */
export async function confirmWithBank(clientSecret: string): Promise<string | null> {
  const client = await getStripe();
  if (!client) return "O pagamento com cartão está indisponível agora. Tente com Pix.";
  const { error } = await client.handleNextAction({ clientSecret });
  return error ? (error.message ?? "O banco não confirmou o pagamento.") : null;
}
