/** Formato das respostas da API (/api/v1). Fonte da verdade: OpenAPI em http://localhost:8000/docs/api. */

export type FieldErrors = Record<string, string[]>;

export interface Problem {
  title: string;
  status: number;
  detail?: string;
  errors?: FieldErrors;
}

export interface AuctioneerUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: "owner";
  email_verified: boolean;
}

export interface Auctioneer {
  id: string;
  company_name: string;
  display_name: string;
  slug: string;
  store_url: string;
  document_type: "cpf" | "cnpj";
  document_masked: string;
  status: "pending" | "active" | "suspended";
  slug_changed_at: string | null;
  next_slug_change_at: string | null;
}

export interface Me {
  user: AuctioneerUser;
  auctioneer: Auctioneer;
}

export interface SessionResponse extends Me {
  token: string;
  expires_at: string;
}

export type OnboardingStepKey = "company" | "products" | "payment" | "auction";
export type CompanyMissing = "email" | "contact_phone" | "template";

export interface OnboardingStep {
  key: OnboardingStepKey;
  done: boolean;
  available: boolean;
  blocked: boolean;
  /** O que falta antes deste passo: o leilão pede produto e cartão (D-55). */
  blocked_by: OnboardingStepKey[];
  missing: CompanyMissing[];
}

export interface Onboarding {
  visible: boolean;
  completed: boolean;
  done_count: number;
  total: number;
  next: OnboardingStepKey | null;
  store_url: string;
  steps: OnboardingStep[];
}

export type SocialKey = "instagram" | "facebook" | "tiktok" | "youtube" | "website";

export interface Storefront {
  template: "watches" | "fashion" | "electronics" | null;
  primary_color: string | null;
  accent_color: string | null;
  background: string | null;
  heading_font: string | null;
  logo: { kind: "svg" | "png" | "none"; url: string | null };
  display_name: string;
  contact_phone: string | null;
  contact_email: string | null;
  socials: Partial<Record<SocialKey, string>>;
  /** De onde a loja envia os produtos. Só no painel. */
  address: Address | null;
  store_url: string;
  is_public: boolean;
}

/** Endereço para envio de produtos (loja e participante). `postal_code` vem com hífen: 01310-100. */
export interface Address {
  postal_code: string;
  street: string;
  number: string;
  complement: string | null;
  district: string;
  city: string;
  state: string;
}

/** GET /postal-codes/{cep}. CEP geral de cidade vem com `street` e `district` vazios. */
export type PostalCodeResult = Pick<Address, "postal_code" | "street" | "district" | "city" | "state">;

export interface SlugAvailability {
  slug: string;
  available: boolean;
  reason: "invalid" | "reserved" | "taken" | null;
  message: string | null;
  store_url: string;
}

export interface Suggestion {
  slug: string | null;
  display_name: string | null;
}

export interface AppNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  url: string;
  read: boolean;
  created_at: string;
}

export interface NotificationPage {
  data: AppNotification[];
  unread_count: number;
  next_cursor: string | null;
}

export interface StoreBanner {
  id: string;
  title: string;
  link_url: string | null;
  image_mobile_url: string;
  image_desktop_url: string | null;
  position: number;
  starts_at: string | null;
  ends_at: string | null;
  active: boolean;
  showing_now: boolean;
}

export interface StoreCategory {
  id: string;
  name: string;
  slug: string;
  position: number;
  image_url: string | null;
}

export interface PublicStorefront {
  id: string;
  slug: string;
  display_name: string;
  store_url: string;
  logo: { kind: "svg" | "webp" | "none"; url: string | null };
  theme: {
    template: "watches" | "fashion" | "electronics";
    primary_color: string;
    accent_color: string;
    background: string;
    heading_font: string;
  };
  contact: {
    whatsapp: string | null;
    whatsapp_url: string | null;
    email: string | null;
    socials: Partial<Record<SocialKey, string>>;
  };
  banners: StoreBanner[];
  categories: StoreCategory[];
  /** CSS customizado do leiloeiro (D-66), já validado pela API. Nulo: sem CSS. */
  custom_css: string | null;
}

export type ProductStatus = "draft" | "available" | "in_auction" | "sold" | "unsold";

export interface ProductPhoto {
  id: string;
  status: "processing" | "ready" | "failed";
  position: number;
  width: number | null;
  height: number | null;
  thumb: string | null;
  card: { webp: string | null; avif: string | null };
  zoom: { webp: string | null; avif: string | null };
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  category: { id: string; name: string; slug: string } | null;
  reference_price_cents: number | null;
  starting_price_cents: number;
  increment_cents: number;
  youtube_video_id: string | null;
  youtube_url: string | null;
  attributes: { name: string; value: string }[];
  status: ProductStatus;
  views_count: number;
  photos: ProductPhoto[];
  created_at?: string;
  /** Loja pública, página do produto: o leilão agendado ou ao vivo em que ele está (null fora de leilão). */
  auction?: ProductAuction | null;
}

export interface ProductAuction {
  slug: string;
  name: string;
  status: "scheduled" | "live";
  starts_at: string;
}

export interface ProductPage {
  data: Product[];
  total: number;
  page: number;
  last_page: number;
  counts?: Partial<Record<ProductStatus, number>>;
  category?: { id: string; name: string; slug: string } | null;
}

export interface Bidder {
  id: string;
  name: string;
  nickname: string;
  email: string;
  phone: string;
  cpf_masked: string;
  photo_url: string | null;
  avatar_key: string | null;
  alert_minutes: number | null;
  /** Para onde o leiloeiro envia os arremates (opcional). */
  address: Address | null;
  email_verified: boolean;
  /** Cadastro completo (nome, CPF e celular). O e-mail confirmado só conta nos lotes que exigem (D-56). */
  eligible: boolean;
  missing: ("name" | "cpf" | "phone" | "email")[];
}

export interface BidderSession {
  token: string;
  expires_at: string;
  bidder: Bidder;
}

export interface Consignment {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  whatsapp_url: string | null;
  description: string;
  photos: string[];
  status: "new" | "read" | "archived";
  from_bidder: boolean;
  created_at: string;
}

/* ---------- Leilão (Fase 3) ---------- */

export type AuctionStatus = "draft" | "scheduled" | "live" | "finished" | "cancelled";
export type ItemStatus = "queued" | "open" | "paused" | "closed_sold" | "closed_unsold" | "skipped";

export interface AuctionSettings {
  item_duration_s: number;
  extend_window_s: number;
  extend_by_s: number;
  gap_s: number;
  chat_enabled: boolean;
  chat_visibility: "everyone" | "logged_in";
  chat_write: "logged_in" | "eligible";
  /** Quem arca com a taxa dos itens arrematados (D-54). O débito é sempre no cartão do leiloeiro. */
  fee_payer: FeePayer;
  /** Só quem confirmou o e-mail dá lances neste lote (D-56). Padrão: não exige. */
  require_verified_email: boolean;
}

export type FeePayer = "auctioneer" | "bidder";

export interface AuctionItem {
  id: string;
  position: number;
  title: string;
  status: ItemStatus;
  starting_price_cents: number;
  increment_cents: number;
  current_price_cents: number | null;
  next_minimum_cents: number;
  bids_count: number;
  leader: { id: string; nickname: string } | null;
  opened_at: string | null;
  ends_at: string | null;
  paused_remaining_ms: number | null;
  closed_at: string | null;
  sequence: number;
  product: Product | null;
}

export interface Auction {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  status: AuctionStatus;
  starts_at: string;
  started_at: string | null;
  finished_at: string | null;
  settings: Partial<AuctionSettings>;
  items_count: number;
  /** `custom`: capa enviada pelo leiloeiro. Sem ela, é a 1ª foto do 1º item. */
  cover: { thumb: string | null; card: { webp: string | null; avif: string | null }; custom?: boolean } | null;
  current_item_id: string | null;
  items?: AuctionItem[];
  participants_count?: number;
  /** Só no painel. Lote encerrado pode sair do histórico da loja. */
  visible_in_store?: boolean;
  /** Só na página do lote (painel): faixas da taxa repassada a quem arrematou (D-59). */
  fee?: AuctionFee | null;
  created_at?: string;
  /** Categoria da plataforma na página Ao vivo (D-69). Nulo: Outros. */
  market_category?: MarketCategoryKey | null;
  /** Só na página do lote (painel): o plano de destaque escolhido (D-71). */
  sponsorship?: AuctionSponsorship | null;
  /** Só na página do lote (painel): a loja aparece na página Ao vivo e os cliques vindos dela (RF-V15). */
  discovery?: { listed: boolean; clicks: { sponsored: number; organic: number } };
}

export interface AuctionList {
  data: Auction[];
  counts?: Partial<Record<AuctionStatus, number>>;
  defaults?: AuctionSettings;
}

export interface RecentBid {
  id: string;
  amount_cents: number;
  type: "manual" | "auto";
  placed_at: string;
  bidder: { id: string; nickname: string; name?: string };
}

export interface AuctionLive {
  auction: Auction;
  running_item_id: string | null;
  recent_bids: RecentBid[];
  log: { action: string; actor: string; item_title: string | null; payload: Record<string, unknown>; at: string }[];
  server_now: string;
  /** Faixas da taxa quando ela é repassada a quem arrematou (D-59). */
  fee: AuctionFee | null;
}

export interface PublicAuction {
  auction: Auction;
  recent_bids: RecentBid[];
  server_now: string;
  /** Só quando a taxa é repassada a quem arrematou (D-54, D-58). */
  fee: AuctionFee | null;
}

export interface AuctionFeeTier {
  min_cents: number;
  max_cents: number | null;
  /** Pontos-base: 750 = 7,5%. */
  rate_bps: number;
}

export interface AuctionFee {
  payer: "bidder";
  tiers: AuctionFeeTier[];
}

export interface AuctionState {
  status: AuctionStatus;
  current_item_id: string | null;
  items: AuctionItem[];
  recent_bids: RecentBid[];
  server_now: string;
}

/** Situação do participante logado num leilão (GET /bidders/me/auctions/{a}). */
export interface BidderAuctionSituation {
  bidder_id: string;
  nickname: string;
  participating: boolean;
  /** Pode dar lances neste lote: inclui o e-mail confirmado quando o lote exige (D-56). */
  eligible: boolean;
  missing: ("name" | "cpf" | "phone" | "email")[];
  email_verified: boolean;
  requires_verified_email: boolean;
  banned: boolean;
  auto_bids: Record<string, number>;
}

/* ---------- Pós-leilão (Fase 5) ---------- */

export type AwardStatus = "awaiting_contact" | "negotiating" | "paid" | "delivered" | "withdrawn";

export interface WinnerMessage {
  id: string;
  body: string;
  channels: ("email" | "whatsapp")[];
  sent_at: string;
}

/** Taxa repassada a quem arrematou, pronta (D-59): nulo quando o leiloeiro assume. */
export interface AwardFee {
  rate_bps: number;
  fee_cents: number;
  total_cents: number;
}

export interface Award {
  id: string;
  amount_cents: number;
  fee: AwardFee | null;
  /** Só na resposta de marcar desistência: a taxa da Dole Leilão do item foi devolvida? (até 30 dias depois do leilão, D-79) */
  platform_fee_refunded?: boolean;
  awarded_at: string;
  status: AwardStatus;
  status_label: string;
  notes: string | null;
  item: { id: string; title: string; position: number; thumb: string | null };
  auction: { id: string; name: string; slug: string };
  bidder: { id: string; name: string; nickname: string; email: string; phone: string; cpf_masked: string; email_verified: boolean; banned: boolean };
  /** Só na desistência: quem deu o maior lance no item, fora o desistente (para oferecer o item). */
  runner_up: AwardRunnerUp | null;
  messages: WinnerMessage[];
}

export interface AwardRunnerUp {
  id: string;
  name: string;
  nickname: string;
  phone: string;
  /** `https://wa.me/55…`, sem texto: o leiloeiro escreve a oferta. */
  whatsapp_url: string;
  email: string;
  amount_cents: number;
  placed_at: string;
  banned: boolean;
}

export interface AwardList {
  data: Award[];
  counts: Partial<Record<AwardStatus, number>>;
  auctions: { id: string; name: string; starts_at: string }[];
  statuses: { value: AwardStatus; label: string }[];
}

export interface WinnerTemplate {
  template: string;
  is_default: boolean;
  fields: { key: string; label: string }[];
}

/** Arrematação vista pelo participante ("Minha conta"). */
export interface BidderAward {
  id: string;
  amount_cents: number;
  fee: AwardFee | null;
  awarded_at: string;
  status: AwardStatus;
  status_label: string;
  item: { title: string; thumb: string | null; product_slug: string | null };
  auction: { name: string; slug: string };
  messages: WinnerMessage[];
}

export interface UpcomingAuction {
  auction: Auction;
  participating: boolean;
  has_favorites: boolean;
}

/** Passagem do produto por um lote (histórico na tela do produto). */
export interface ProductHistoryEntry {
  auction: { id: string; name: string; slug: string; status: AuctionStatus; starts_at: string };
  item: {
    id: string;
    position: number;
    status: ItemStatus;
    starting_price_cents: number;
    increment_cents: number;
    current_price_cents: number | null;
    bids_count: number;
    closed_at: string | null;
  };
  award: {
    id: string;
    amount_cents: number;
    fee: AwardFee | null;
    awarded_at: string;
    status: AwardStatus;
    status_label: string;
    notes: string | null;
    bidder: { name: string; nickname: string; email: string; phone: string };
  } | null;
  bids: {
    id: string;
    amount_cents: number;
    type: "manual" | "auto";
    placed_at: string;
    voided: boolean;
    void_reason: string | null;
    bidder: { name: string; nickname: string };
  }[];
}

/** Termos de uso da loja no painel (GET/PUT /auctioneer/storefront/terms). */
export interface StoreTermsSettings {
  terms: string;
  default: string;
  is_default: boolean;
  updated_at: string | null;
  max: number;
  fields: { key: string; label: string }[];
}

/** Configurações → CSS customizado (D-66). `css` vazio: a loja sem CSS próprio. */
export interface CustomCssSettings {
  css: string;
  updated_at: string | null;
  max: number;
}

/* ---------- Cobrança: Configurações → Pagamento (D-47, D-54, D-77) ---------- */

export type CardBrand = "visa" | "mastercard" | "elo" | "amex" | "hipercard" | "diners" | "other";

/** O cartão salvo (cadastrado pela Stripe): só a bandeira, os 4 últimos dígitos, o nome e a validade. */
export interface PaymentCard {
  brand: CardBrand;
  brand_label: string;
  last4: string;
  holder_name: string;
  exp_month: number;
  exp_year: number;
}

export interface FeeTier {
  min_cents: number;
  /** Nulo: sem teto ("acima de"). */
  max_cents: number | null;
  /** Pontos-base: 750 = 7,5%. */
  rate_bps: number;
  valid_from: string;
}

export interface BillingSettings {
  card: PaymentCard | null;
  /** Cartão cadastrado antes da Stripe: precisa ser cadastrado de novo para cobrar (D-54). */
  legacy_card: PaymentCard | null;
  /** Taxas recusadas e não pagas: bloqueiam agendar e patrocinar (D-78). */
  overdue_count: number;
  /** Stripe em modo de teste (STRIPE_MODE=test): nada é cobrado de verdade. */
  test_mode: boolean;
  fees_start_at: string | null;
  /** Falso no período gratuito (D-47: até 30/11/2026). */
  fees_started: boolean;
  /** Isento da taxa por item arrematado pela equipe Dole Leilão (D-83): agenda sem cartão. */
  fee_exempt: boolean;
  fee_tiers: FeeTier[];
}

/* ---------- Cobranças (D-77, D-78, D-80) ---------- */

export type PaymentKind = "auction_fee" | "sponsorship";

/** `refunded` e `partially_refunded` são cobranças pagas com estorno (desistência, troca de plano). */
export type PaymentStatus = "pending" | "awaiting_pix" | "paid" | "failed" | "canceled" | "refunded" | "partially_refunded";

/** QR code do Pix avulso. */
export interface PixCode {
  copy_paste: string;
  image_url: string;
  /** Página da Stripe com as instruções (no modo de teste, simula o pagamento). */
  instructions_url: string | null;
  expires_at: string;
}

export interface PaymentLine {
  item_title: string;
  base_cents: number;
  rate_bps: number;
  fee_cents: number;
  /** Estornada pela desistência do arremate (D-79). */
  refunded: boolean;
}

export interface BillingPayment {
  id: string;
  kind: PaymentKind;
  description: string;
  /** `id` nulo: o lote foi apagado (fica o nome). */
  auction: { id: string | null; name: string };
  amount_cents: number;
  refunded_cents: number;
  status: PaymentStatus;
  method: "card" | "pix" | null;
  card: SponsorshipCard | null;
  failure_message: string | null;
  next_attempt_at: string | null;
  attempts: number;
  /** Taxa em aberto: dá para pagar agora com o cartão ou com Pix. */
  can_pay: boolean;
  pix: PixCode | null;
  paid_at: string | null;
  created_at: string;
  /** Só no detalhe: a taxa de cada item. */
  lines?: PaymentLine[];
}

/** Modo da Stripe em uso e a chave publicável dele (vem da API: trocar o modo não exige novo build). */
export interface PaymentGatewayInfo {
  mode: "test" | "live";
  publishable_key: string;
}

export interface PaymentList {
  data: BillingPayment[];
  test_mode: boolean;
  meta: { page: number; last_page: number; total: number };
  summary: { paid_this_month_cents: number; open_cents: number; open_count: number; overdue_count: number };
  counts: { all: number; open: number; paid: number; refunded: number };
}

/** Pagar uma cobrança com o cartão: o banco pode pedir confirmação na tela (3DS). */
export interface PaymentAttempt {
  payment: BillingPayment;
  requires_action: { client_secret: string } | null;
}

/** Patrocínio esperando pagamento (202): confirmação do banco ou Pix. */
export interface PendingSponsorshipPayment {
  id: string;
  amount_cents: number;
  status: PaymentStatus;
  requires_action: { client_secret: string } | null;
  pix: PixCode | null;
}

/* ---------- Página Ao vivo e destaques (D-67 a D-72, specs/11-pagina-ao-vivo.md) ---------- */

export type MarketCategoryKey =
  | "relogios"
  | "celulares-eletronicos"
  | "roupas-calcados"
  | "joias"
  | "casa-decoracao"
  | "ferramentas"
  | "veiculos-pecas"
  | "colecionaveis"
  | "arte-antiguidades"
  | "esportes"
  | "brinquedos-games"
  | "outros";

export type SponsorshipTier = "diamond" | "gold" | "silver";

/** O leiloeiro na página Ao vivo: selo calculado e histórico (D-68). */
export interface DiscoveryStore {
  slug: string;
  name: string;
  logo: { kind: "none" | "svg" | "webp"; url: string | null };
  verified: boolean;
  auctions_held: number;
  items_sold: number;
  /** "2026-11" */
  member_since: string;
  /** "Curitiba/PR", só com "Mostrar minha cidade" ligado. */
  city: string | null;
}

/** Card do leilão (RF-V05). */
export interface DiscoveryAuction {
  id: string;
  slug: string;
  name: string;
  status: "scheduled" | "live";
  starts_at: string;
  items_count: number;
  current_position: number | null;
  category: { key: MarketCategoryKey; name: string };
  sponsorship: SponsorshipTier | null;
  cover: { url: string; thumb: string } | null;
  store: DiscoveryStore;
}

export interface DiscoveryAuctioneer extends DiscoveryStore {
  live: boolean;
  next_starts_at: string | null;
}

export interface DiscoveryItem {
  id: string;
  title: string;
  product_slug: string | null;
  thumb: string | null;
  auction: DiscoveryAuction;
}

export interface DiscoverySummary {
  counts: { live: number; today: number; week: number; total: number };
  categories: { key: MarketCategoryKey; name: string; count: number }[];
  next: DiscoveryAuction | null;
}

export interface DiscoveryPage<T> {
  data: T[];
  total: number;
  next_cursor: string | null;
}

export interface DiscoveryResults {
  items: DiscoveryItem[];
  auctions: DiscoveryAuction[];
  auctioneers: DiscoveryAuctioneer[];
}

/** "Procurados por você": o que ainda está agendado ou ao vivo (T-45). */
export interface SeenFound {
  kind: "auction" | "product";
  store: string;
  id: string;
  title: string;
  thumb: string | null;
  auction: DiscoveryAuction;
}

/** Plano do modal "Patrocinar leilão" (RF-S03), lido da tabela `sponsorship_plans`. */
export interface SponsorshipPlan {
  key: SponsorshipTier;
  name: string;
  price_cents: number;
  installments: number;
  installment_cents: number;
  recommended: boolean;
  sold_out: boolean;
  summary: string[];
  details: { title: string; body: string }[];
}

export interface AuctionSponsorship {
  plan: SponsorshipTier;
  plan_name: string;
  /** Congelado na hora em que foi salvo. */
  price_cents: number;
  installments: number;
  chosen_at: string;
  /** O que já foi debitado por este destaque (soma dos débitos não estornados), D-73. */
  paid: SponsorshipPaid | null;
}

/** Cartão onde o destaque é debitado. */
export interface SponsorshipCard {
  brand_label: string;
  last4: string;
}

export interface SponsorshipPaid {
  amount_cents: number;
  /** Nulo: pago com Pix. */
  card: SponsorshipCard | null;
  paid_at: string;
}

/** Configurações → Página Ao vivo (RF-V03). */
export interface DiscoverySettings {
  listed_in_discovery: boolean;
  show_city: boolean;
  city: string | null;
  active_sponsorships: number;
  is_public: boolean;
}
