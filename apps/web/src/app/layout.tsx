import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { fontVariables } from "@/lib/fonts";
import { restoreSidebarScript } from "@/lib/panel-menu";
import { SITE_URL } from "@/lib/site-url";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Dole Leilão",
    template: "%s · Dole Leilão",
  },
  description: "Faça o leilão dos seus itens ao vivo, pelo celular, com lance automático, chat e cronômetro igual para todos.",
  // Padrão da prévia do link (WhatsApp, redes): a loja (`[slug]/opengraph-image.tsx`) e o produto trocam a imagem.
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Dole Leilão",
    images: [{ url: "/share.jpg", width: 1200, height: 630, alt: "Dole Leilão: leilão ao vivo pelo celular" }],
  },
  twitter: { card: "summary_large_image" },
};

export const viewport: Viewport = {
  themeColor: "#F6F5F2",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: o script abaixo pode marcar <html data-sidebar> antes da hidratação.
    <html lang="pt-BR" className={`${fontVariables} h-full antialiased`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col font-sans">
        {children}
        <Script id="dl-painel-menu" strategy="beforeInteractive">
          {restoreSidebarScript}
        </Script>
      </body>
    </html>
  );
}
