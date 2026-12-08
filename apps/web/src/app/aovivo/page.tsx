import type { Metadata } from "next";
import { AovivoSections } from "@/components/aovivo/aovivo-sections";
import { AovivoHero } from "@/components/aovivo/hero";

export const metadata: Metadata = {
  title: { absolute: "Leilões ao vivo e próximos leilões | Dole Leilão" },
  description: "Veja os leilões que estão acontecendo agora e os próximos, de várias lojas. Escolha um item, entre no leilão e dê seu lance pelo celular.",
  alternates: { canonical: "/aovivo" },
  openGraph: { title: "Leilões ao vivo e próximos leilões", url: "/aovivo" },
};

export default function AovivoPage({ searchParams }: PageProps<"/aovivo">) {
  return (
    <AovivoSections
      title="Leilões ao vivo"
      intro="O que está acontecendo agora e os próximos leilões. Escolha, entre e dê seu lance pelo celular."
      hero={<AovivoHero />}
      category={null}
      searchParams={searchParams}
    />
  );
}
