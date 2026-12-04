import { redirect } from "next/navigation";

/** Configurações abre na primeira página do grupo: Pagamento (a outra é CSS customizado). */
export default function SettingsPage() {
  redirect("/painel/configuracoes/pagamento");
}
