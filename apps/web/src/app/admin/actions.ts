"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api } from "@/lib/api";
import { adminApi } from "@/lib/admin";
import { clearAdminSession, getAdminToken, setAdminSession } from "@/lib/admin-session";
import type { BillingPayment, FieldErrors } from "@/lib/api-types";

export interface AdminFormState {
  errors?: FieldErrors;
  message?: string;
  values?: Record<string, string>;
}

export interface AdminActionResult {
  ok: boolean;
  message?: string;
}

function text(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

export async function adminLogin(_: AdminFormState, form: FormData): Promise<AdminFormState> {
  const email = text(form, "email");
  const result = await api<{ token: string; expires_at: string }>("/platform/sessions", {
    method: "POST",
    body: { email, password: text(form, "password") },
  });
  if (!result.ok) {
    return { errors: result.problem.errors, message: result.problem.errors ? undefined : result.problem.detail, values: { email } };
  }

  await setAdminSession(result.data.token, result.data.expires_at);
  redirect("/admin");
}

async function act(path: string, method: "POST" | "PUT", body: unknown, publicId: string): Promise<AdminActionResult> {
  const result = await adminApi(path, { method, body });
  revalidatePath(`/admin/leiloeiros/${publicId}`);
  revalidatePath("/admin");
  if (!result.ok) {
    const first = result.problem.errors ? Object.values(result.problem.errors)[0]?.[0] : undefined;
    return { ok: false, message: first ?? result.problem.detail ?? "Não foi possível concluir. Tente de novo." };
  }
  return { ok: true };
}

/** Banir (D-82): tira a loja e o painel do ar e cancela os leilões em andamento e agendados. */
export async function banAuctioneer(publicId: string, reason: string): Promise<AdminActionResult> {
  return act(`/auctioneers/${encodeURIComponent(publicId)}/ban`, "POST", { reason }, publicId);
}

export async function reactivateAuctioneer(publicId: string): Promise<AdminActionResult> {
  return act(`/auctioneers/${encodeURIComponent(publicId)}/reactivate`, "POST", {}, publicId);
}

/** Isenção da taxa por item arrematado (D-83). O patrocínio continua cobrado. */
export async function setFeeExemption(publicId: string, exempt: boolean, reason: string): Promise<AdminActionResult> {
  return act(`/auctioneers/${encodeURIComponent(publicId)}/fee-exemption`, "PUT", { exempt, reason: reason || null }, publicId);
}

/** Itens de uma cobrança (a taxa de cada item), abertos na linha do histórico. */
export async function paymentLines(publicId: string, paymentId: string): Promise<BillingPayment["lines"] | null> {
  const result = await adminApi<{ payment: BillingPayment }>(`/auctioneers/${encodeURIComponent(publicId)}/payments/${encodeURIComponent(paymentId)}`);
  return result.ok ? (result.data.payment.lines ?? []) : null;
}

/** Sair: revoga o token na API, apaga o cookie e volta ao login. */
export async function adminLogout(): Promise<void> {
  const token = await getAdminToken();
  if (token) await api("/platform/sessions/current", { method: "DELETE", token });
  await clearAdminSession();
  redirect("/admin/entrar?motivo=saiu");
}
