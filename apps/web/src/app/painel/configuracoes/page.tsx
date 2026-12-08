import { redirect } from "next/navigation";

/** Configurações abre na primeira página do grupo: Pagamento (as outras são Página Ao vivo e CSS customizado). */
export default function SettingsPage() {
  redirect("/painel/configuracoes/pagamento");
}
