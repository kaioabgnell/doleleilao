import type { BillingPayment } from "./api-types";

/* ---------- Painel do dono da plataforma (`/admin`, D-81) ---------- */

export interface PlatformAdmin {
  name: string;
  email: string;
}

/** O banimento (D-82) é o status `suspended` da API, chamado de "banido" no painel. */
export type AuctioneerAccountStatus = "pending" | "active" | "banned";

export interface PlatformAuctioneerRow {
  id: string;
  display_name: string;
  company_name: string;
  slug: string;
  owner_email: string | null;
  status: AuctioneerAccountStatus;
  fee_exempt: boolean;
  live_count: number;
  scheduled_count: number;
  paid_cents: number;
  created_at: string | null;
}

export interface PlatformAuctioneerList {
  data: PlatformAuctioneerRow[];
  meta: { page: number; last_page: number; total: number };
  counts: { all: number; active: number; pending: number; banned: number; exempt: number };
}

export interface PlatformAuctioneer {
  id: string;
  display_name: string;
  company_name: string;
  slug: string;
  status: AuctioneerAccountStatus;
  created_at: string | null;
  owner: { name: string; email: string; phone: string | null; email_verified: boolean } | null;
  fee_exemption: { since: string | null; reason: string | null } | null;
  summary: {
    paid_cents: number;
    paid_fees_cents: number;
    paid_sponsorships_cents: number;
    refunded_cents: number;
    open_cents: number;
    overdue_count: number;
  };
  auctions: { live: number; scheduled: number; draft: number; finished: number; cancelled: number };
  upcoming: { id: string; name: string; url: string; status: "live" | "scheduled"; starts_at: string | null; items_count: number }[];
  actions: { action: string; label: string; reason: string | null; admin: string | null; at: string | null }[];
}

export interface PlatformPaymentList {
  data: BillingPayment[];
  meta: { page: number; last_page: number; total: number };
  counts: { all: number; open: number; paid: number; refunded: number };
}
