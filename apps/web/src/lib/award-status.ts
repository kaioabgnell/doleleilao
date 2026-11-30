import type { AwardStatus } from "./api-types";

/** Ponto de cor ao lado do status: pendente em vermelho, andando em cobre, pago em verde, encerrado em cinza. */
export const awardStatusDot: Record<AwardStatus, string> = {
  awaiting_contact: "bg-state-outbid",
  negotiating: "bg-dl-copper",
  paid: "bg-state-winning",
  delivered: "bg-state-closed",
  withdrawn: "bg-dl-line",
};
