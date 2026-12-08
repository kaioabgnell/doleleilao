import Script from "next/script";
import { ClickTracker } from "@/components/aovivo/click-tracker";
import { LiveRefresh } from "@/components/aovivo/live-refresh";
import { AovivoFooter, AovivoHeader } from "@/components/aovivo/site-chrome";
import { siteFontVariables } from "@/lib/fonts-site";
import { seenHeadScript } from "@/lib/seen";

/**
 * Página Ao vivo (D-67, specs/11-pagina-ao-vivo.md): junta os leilões de todas as lojas. Marca do
 * site institucional (D-72): Host Grotesk e JetBrains Mono, papel e cobre; grafite só em "Ao vivo agora".
 */
export default function AovivoLayout({ children }: LayoutProps<"/aovivo">) {
  return (
    <div className={`${siteFontVariables} flex flex-1 flex-col bg-dl-page font-display text-dl-ink`}>
      <Script id="dl-aovivo-seen" strategy="beforeInteractive">
        {seenHeadScript}
      </Script>
      <a href="#conteudo" className="sr-only z-50 rounded-field bg-dl-card px-4 py-2 focus:not-sr-only focus:fixed focus:top-2 focus:left-2">
        Pular para o conteúdo
      </a>
      <AovivoHeader />
      <main id="conteudo" className="flex flex-1 flex-col">
        {children}
      </main>
      <AovivoFooter />
      <ClickTracker />
      <LiveRefresh />
    </div>
  );
}
