import { NextResponse, type NextRequest } from "next/server";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000/api/v1";

/**
 * Sinal "estou com a loja aberta" (RF-G03 simplificado, D-60). Usa a mesma chave anônima das
 * visualizações (cookie `dl_v`, sem dado pessoal); a API guarda só o resumo dela, no Redis.
 */
export async function POST(request: NextRequest, { params }: RouteContext<"/[slug]/api/presenca">) {
  const { slug } = await params;
  const viewer = request.cookies.get("dl_v")?.value ?? crypto.randomUUID();

  await fetch(`${API_URL}/storefronts/${encodeURIComponent(slug)}/presence`, {
    method: "POST",
    headers: { Accept: "application/json", "X-Viewer-Key": viewer },
    cache: "no-store",
  }).catch(() => null);

  const res = new NextResponse(null, { status: 204 });
  if (!request.cookies.has("dl_v")) {
    res.cookies.set("dl_v", viewer, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365, secure: process.env.NODE_ENV === "production" });
  }
  return res;
}
