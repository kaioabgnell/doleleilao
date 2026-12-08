import { NextResponse, type NextRequest } from "next/server";
import type { SeenFound } from "@/lib/api-types";
import { api } from "@/lib/api";
import { isSameOrigin } from "@/lib/same-origin";

/**
 * "Procurados por você" (T-45): recebe os endereços guardados no aparelho e devolve só os que ainda
 * estão agendados ou ao vivo. Nada é gravado.
 */
export async function POST(request: NextRequest) {
  if (!isSameOrigin(request)) return NextResponse.json({ data: [] }, { status: 403 });
  const body = (await request.json().catch(() => null)) as { refs?: unknown } | null;
  const refs = Array.isArray(body?.refs)
    ? body.refs
        .filter((r): r is { kind: string; store: string; id: string } => !!r && typeof r === "object")
        .map((r) => ({ kind: r.kind === "product" ? "product" : "auction", store: String(r.store), id: String(r.id) }))
        .filter((r) => /^[a-z0-9-]{1,60}$/.test(r.store) && /^[a-z0-9-]{1,140}$/.test(r.id))
        .slice(0, 20)
    : [];
  if (refs.length === 0) return NextResponse.json({ data: [] });

  const result = await api<{ data: SeenFound[] }>("/discovery/lookup", { method: "POST", body: { refs } });
  return NextResponse.json(result.ok ? result.data : { data: [] }, { headers: { "Cache-Control": "private, no-store" } });
}
