import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/support";

export const metadata: Metadata = { title: "Loja indisponível", robots: { index: false } };

/** Loja banida pela equipe Dole Leilão (D-82): o proxy mostra esta página em todos os endereços da loja. */
export default function StoreUnavailablePage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-16 text-center">
      <Image src="/brand/dole-leilao-simbolo.svg" alt="" width={48} height={48} priority />
      <h1 className="font-brand text-2xl font-bold text-dl-ink">Esta loja está indisponível</h1>
      <p className="text-dl-ink-muted">
        A loja foi retirada do ar pela Dole Leilão e os leilões dela foram cancelados. Se você tem dúvidas sobre um
        leilão ou um item, fale com a gente.
      </p>
      <a
        href={`mailto:${SUPPORT_EMAIL}`}
        className="rounded-field font-semibold text-dl-copper underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-dl-copper"
      >
        {SUPPORT_EMAIL}
      </a>
      <Link href="/" className="text-sm text-dl-ink-muted underline-offset-4 hover:text-dl-ink hover:underline">
        Ir para o Dole Leilão
      </Link>
    </main>
  );
}
