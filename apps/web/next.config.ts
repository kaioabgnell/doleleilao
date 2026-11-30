import type { NextConfig } from "next";

/**
 * Hospedagem compartilhada (Hostinger, infra/hostinger/README.md): a conta aceita poucos processos
 * e threads ao mesmo tempo. O build usa 1 worker, e as imagens saem sem otimização (o sharp abriria
 * dezenas de threads). Ligado por `DOLE_SHARED_HOSTING=1` no build e no servidor do site.
 */
const sharedHosting = process.env.DOLE_SHARED_HOSTING === "1";

const nextConfig: NextConfig = {
  // Pacotes do monorepo publicados como TypeScript fonte.
  transpilePackages: ["@doleleilao/design-tokens", "@doleleilao/realtime-contract"],
  cacheComponents: true,
  partialPrefetching: true,
  // Site institucional (Fase 7): página estática em public/index.html, feita com o kit da taste-skill.
  async rewrites() {
    return { beforeFiles: [{ source: "/", destination: "/index.html" }], afterFiles: [], fallback: [] };
  },
  ...(sharedHosting ? { experimental: { cpus: 1 }, images: { unoptimized: true } } : {}),
};

export default nextConfig;
