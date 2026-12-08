import type { Metadata } from "next";

export const metadata: Metadata = {
  title: { default: "Administração", template: "%s · Administração · Dole Leilão" },
  robots: { index: false, follow: false },
};

/** Painel do dono da plataforma (D-81): fora do índice dos buscadores. */
export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return <div className="flex flex-1 flex-col bg-dl-page text-dl-ink">{children}</div>;
}
