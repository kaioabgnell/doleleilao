import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { Alert } from "@/components/ui/alert";
import { AdminLoginForm } from "./login-form";

export const metadata: Metadata = { title: "Entrar" };

const notices: Record<string, { tone: "info"; title: string }> = {
  expirou: { tone: "info", title: "Sua sessão terminou. Entre de novo." },
  saiu: { tone: "info", title: "Você saiu do painel." },
};

/** Login da equipe Dole Leilão (D-81). Sem cadastro nem "esqueci a senha": a conta vem do comando `platform:admin`. */
export default function AdminLoginPage(props: PageProps<"/admin/entrar">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 px-5 py-16">
      <div className="flex flex-col items-start gap-4">
        <Image src="/brand/dole-leilao-horizontal.svg" alt="Dole Leilão" width={172} height={56} priority />
        <div>
          <p className="font-code text-[12px] tracking-[0.14em] text-dl-copper uppercase">Administração</p>
          <h1 className="mt-1 font-brand text-2xl font-bold text-dl-ink">Painel da plataforma</h1>
        </div>
      </div>
      <Suspense fallback={null}>
        <Notice searchParams={props.searchParams} />
      </Suspense>
      <AdminLoginForm />
    </main>
  );
}

async function Notice({ searchParams }: Pick<PageProps<"/admin/entrar">, "searchParams">) {
  const motivo = (await searchParams).motivo;
  const notice = typeof motivo === "string" ? notices[motivo] : undefined;
  return notice ? <Alert tone={notice.tone} title={notice.title} /> : null;
}
