import { NextResponse, type NextRequest } from "next/server";
import { api } from "@/lib/api";
import { clearAdminSession, getAdminToken } from "@/lib/admin-session";

/** Encerra a sessão do painel do dono: revoga o token na API, apaga o cookie e volta ao login. */
export async function GET(request: NextRequest) {
  const token = await getAdminToken();
  if (token) await api("/platform/sessions/current", { method: "DELETE", token });
  await clearAdminSession();

  const url = new URL("/admin/entrar", request.url);
  url.searchParams.set("motivo", request.nextUrl.searchParams.get("motivo") === "expirou" ? "expirou" : "saiu");
  return NextResponse.redirect(url, { status: 303 });
}
