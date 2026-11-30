import { getBidder } from "@/lib/bidder-session";
import { EmailConfirmBar } from "./email-confirm-bar";

/**
 * Participante logado sem o e-mail confirmado: aviso logo abaixo do topo, em todas as páginas da
 * loja. Ele já navega e dá lances nos leilões que não exigem a confirmação (D-56).
 */
export async function EmailConfirmBanner() {
  const bidder = await getBidder();
  if (!bidder || bidder.email_verified) return null;
  return <EmailConfirmBar email={bidder.email} />;
}
