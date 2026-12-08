import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { api, type ApiResult } from "./api";
import { getAdminToken } from "./admin-session";
import type { PlatformAdmin } from "./admin-types";

/**
 * Acesso a dados do painel do dono da plataforma (`/admin`, D-81). Toda leitura confere a sessão na
 * API; sessão vencida vai para /admin/sair, que apaga o cookie.
 */
export async function adminApi<T>(
  path: string,
  init: { method?: "GET" | "POST" | "PATCH" | "PUT" | "DELETE"; body?: unknown } = {},
): Promise<ApiResult<T>> {
  const token = await getAdminToken();
  if (!token) redirect("/admin/entrar");

  const result = await api<T>(`/platform${path}`, { ...init, token });
  if (!result.ok && (result.status === 401 || result.status === 403)) redirect("/admin/sair?motivo=expirou");
  return result;
}

/** Quem está logado. Deduplicado por requisição. */
export const getAdmin = cache(async (): Promise<PlatformAdmin> => {
  const result = await adminApi<{ admin: PlatformAdmin }>("/me");
  if (!result.ok) throw new Error(result.problem.detail ?? "Não foi possível carregar sua conta.");
  return result.data.admin;
});
