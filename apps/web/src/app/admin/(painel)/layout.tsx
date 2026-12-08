import Image from "next/image";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { connection } from "next/server";
import { Suspense } from "react";
import { adminLogout } from "@/app/admin/actions";
import { ConfirmProvider } from "@/components/ui/dialog";
import { getAdmin } from "@/lib/admin";

/** Painel do dono da plataforma (D-81): leiloeiros, banimento, isenção e pagamentos. */
export default function AdminPanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <header className="bg-dl-topbar">
        <div className="mx-auto flex min-h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Link href="/admin" className="flex items-center gap-3 rounded-field focus-visible:outline-2 focus-visible:outline-dl-on-topbar">
            <Image src="/brand/dole-leilao-simbolo.svg" alt="" width={32} height={32} priority />
            <span className="font-brand text-base font-bold text-dl-on-topbar">
              Dole Leilão <span className="font-medium text-dl-on-topbar-muted">· Administração</span>
            </span>
          </Link>
          <Suspense fallback={<span className="h-4 w-32 animate-pulse rounded-full bg-dl-topbar-hover" />}>
            <AdminMenu />
          </Suspense>
        </div>
      </header>
      <main id="conteudo" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        <ConfirmProvider>{children}</ConfirmProvider>
      </main>
    </>
  );
}

async function AdminMenu() {
  await connection();
  const admin = await getAdmin();
  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="hidden max-w-56 truncate text-sm text-dl-on-topbar-muted sm:inline" title={admin.email}>
        {admin.email}
      </span>
      <form action={adminLogout}>
        <button
          type="submit"
          aria-label="Sair"
          title="Sair"
          className="flex size-11 items-center justify-center rounded-field text-dl-on-topbar-muted hover:bg-dl-topbar-hover hover:text-dl-on-topbar focus-visible:outline-2 focus-visible:outline-dl-on-topbar"
        >
          <LogOut aria-hidden className="size-5" />
        </button>
      </form>
    </div>
  );
}
