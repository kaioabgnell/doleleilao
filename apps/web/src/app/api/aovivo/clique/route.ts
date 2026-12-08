import { NextResponse, type NextRequest } from "next/server";
import { isSameOrigin } from "@/lib/same-origin";
import { ipFromHeaders, visitorIpHeaders } from "@/lib/visitor-ip";

const API_URL = process.env.API_URL ?? "http://127.0.0.1:8000/api/v1";

/**
 * Clique num card da página Ao vivo (RF-V13, T-46), enviado por `sendBeacon`. A chave anônima `dl_v`
 * (D-60) desduplica: 1 por visitante e leilão a cada 30 min. Sem UTM no endereço da loja.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return new NextResponse(null, { status: 204 });
  const body = (await request.json().catch(() => null)) as { auction?: unknown; source?: unknown } | null;
  const auction = typeof body?.auction === "string" && /^[0-9a-z]{26}$/.test(body.auction) ? body.auction : null;
  if (!auction) return new NextResponse(null, { status: 204 });

  const viewer = request.cookies.get("dl_v")?.value ?? crypto.randomUUID();
  await fetch(`${API_URL}/discovery/clicks`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", "X-Viewer-Key": viewer, ...visitorIpHeaders(ipFromHeaders(request.headers)) },
    body: JSON.stringify({ auction, source: body?.source === "sponsored" ? "sponsored" : "organic" }),
    cache: "no-store",
  }).catch(() => null);

  const response = new NextResponse(null, { status: 204 });
  if (!request.cookies.has("dl_v")) {
    response.cookies.set("dl_v", viewer, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 365, secure: process.env.NODE_ENV === "production" });
  }
  return response;
}
