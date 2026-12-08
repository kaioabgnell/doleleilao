#!/usr/bin/env node
/*
  Loja modelo TickSpark: cria (ou completa) a loja pela API pública do Dole Leilão, como um
  leiloeiro faria pelo painel. Pode rodar de novo: entra na conta se ela já existir e só cria
  o que falta (categorias, produtos, fotos e banners são achados pelo nome; o CSS só entra se a
  loja ainda não tiver um, ou com CSS=substituir).

  Uso:
    LOJA_SENHA='...' node infra/loja-modelo/criar-loja-modelo.mjs
    API_URL=https://api.doleleilao.com.br/api/v1 LOJA_SENHA='...' node infra/loja-modelo/criar-loja-modelo.mjs

  Depois do cadastro a loja só fica pública com o e-mail confirmado (status "active", RF-A04):
  abra o link do e-mail "Confirme seu e-mail no Dole Leilão" enviado para o endereço da loja.
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const API = (process.env.API_URL || 'http://127.0.0.1:8000/api/v1').replace(/\/$/, '');
const PASSWORD = process.env.LOJA_SENHA;
if (!PASSWORD) {
  console.error('Defina a senha da conta em LOJA_SENHA.');
  process.exit(1);
}

const loja = JSON.parse(fs.readFileSync(path.join(DIR, 'loja.json'), 'utf8'));
const catalogo = JSON.parse(fs.readFileSync(path.join(DIR, 'produtos.json'), 'utf8'));
const leilao = JSON.parse(fs.readFileSync(path.join(DIR, 'leilao.json'), 'utf8'));
const slug = loja.cadastro.slug;
let token = null;

async function call(method, url, body, { form = false, ok = [200, 201, 204] } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body && !form) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + url, { method, headers, body: body ? (form ? body : JSON.stringify(body)) : undefined });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!ok.includes(res.status)) {
    const err = new Error(`${method} ${url} → ${res.status}: ${text.slice(0, 600)}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const one = (data) => data?.data ?? data;
const list = (data) => (Array.isArray(data) ? data : data?.data ?? []);
const file = async (rel) => {
  const full = path.join(DIR, rel);
  return [await fs.openAsBlob(full, { type: rel.endsWith('.png') ? 'image/png' : 'image/jpeg' }), path.basename(full)];
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* 1. Conta: entra; se não existir, cadastra */
try {
  token = (await call('POST', '/auctioneer/sessions', { email: loja.cadastro.email, password: PASSWORD, device_name: 'loja-modelo' })).token;
  console.log('✓ conta já existia: entrei');
} catch (e) {
  if (e.status !== 401 && e.status !== 422) throw e;
  const res = await call('POST', '/auctioneers', { ...loja.cadastro, password: PASSWORD, accept_terms: true });
  token = res.token;
  console.log(`✓ conta criada: ${loja.cadastro.email} (loja /${slug})`);
}

/* 2. Visual, contato e endereço */
await call('PATCH', '/auctioneer/storefront', loja.loja);
console.log('✓ modelo Relógios, cores, fonte, contato e endereço');

/* 3. Logo */
{
  const fd = new FormData();
  const [blob, name] = await file(loja.logo);
  fd.append('logo', blob, name);
  await call('POST', '/auctioneer/storefront/logo', fd, { form: true });
  console.log('✓ logo');
}

/* 4. Categorias */
const categorias = new Map(list(await call('GET', '/auctioneer/categories')).map((c) => [c.name, c.id]));
for (const cat of catalogo.categorias) {
  if (categorias.has(cat.nome)) continue;
  const fd = new FormData();
  fd.append('name', cat.nome);
  const [blob, name] = await file(`assets/produtos/${cat.foto}`);
  fd.append('image', blob, name);
  const created = await call('POST', '/auctioneer/categories', fd, { form: true });
  categorias.set(cat.nome, one(created).id);
  console.log(`✓ categoria ${cat.nome}`);
}

/* 5. Produtos (do lote 20 ao 01: a loja mostra os mais novos primeiro) */
async function allProducts() {
  const items = [];
  for (let page = 1; ; page++) {
    const res = await call('GET', `/auctioneer/products?page=${page}`);
    items.push(...list(res));
    if (!res.last_page || page >= res.last_page) return items;
  }
}
const existentes = new Map((await allProducts()).map((p) => [p.title, p]));
const slugPorLote = new Map();
const idPorLote = new Map();
const { incremento_centavos, acrescimo_valor_do_produto_centavos } = catalogo.regras;
for (const p of [...catalogo.produtos].sort((a, b) => b.lote - a.lote)) {
  const inicial = p.lance_inicial_reais * 100;
  const payload = {
    title: p.titulo,
    description: p.descricao,
    category_id: categorias.get(p.categoria),
    starting_price_cents: inicial,
    increment_cents: incremento_centavos,
    reference_price_cents: inicial + acrescimo_valor_do_produto_centavos,
    attributes: p.ficha.map(([name, value]) => ({ name, value })),
  };
  let produto = existentes.get(p.titulo);
  if (!produto) {
    produto = one(await call('POST', '/auctioneer/products', { ...payload, status: 'draft' }));
    console.log(`✓ produto ${String(p.lote).padStart(2, '0')} ${p.titulo}`);
  }
  if (!produto.photos?.length) {
    const fd = new FormData();
    const [blob, name] = await file(`assets/produtos/lote-${String(p.lote).padStart(2, '0')}.jpg`);
    fd.append('photos[]', blob, name);
    await call('POST', `/auctioneer/products/${produto.id}/photos`, fd, { form: true });
  }
  if (produto.status === 'draft' || produto.status === 'available') {
    produto = one(await call('PATCH', `/auctioneer/products/${produto.id}`, { ...payload, status: 'available' }));
  }
  slugPorLote.set(p.lote, produto.slug);
  idPorLote.set(p.lote, produto.id);
}
console.log(`✓ ${catalogo.produtos.length} produtos disponíveis`);

/* 6. Banners (na ordem do arquivo) */
const banners = new Set(list(await call('GET', '/auctioneer/banners')).map((b) => b.title));
for (const b of loja.banners) {
  if (banners.has(b.title)) continue;
  const link = b.link.replace('{slug}', slug).replace(/\{produto:(\d+)\}/, (_, lote) => slugPorLote.get(Number(lote)));
  const fd = new FormData();
  fd.append('title', b.title);
  fd.append('link_url', link);
  fd.append('active', '1');
  const [m, mn] = await file(b.mobile);
  const [d, dn] = await file(b.desktop);
  fd.append('image_mobile', m, mn);
  fd.append('image_desktop', d, dn);
  await call('POST', '/auctioneer/banners', fd, { form: true });
  console.log(`✓ banner ${b.title}`);
}

/* 6b. CSS customizado (D-66): só quando a loja ainda não tem; depois, quem ajusta é o painel */
const cssAtual = await call('GET', '/auctioneer/storefront/custom-css');
if (!cssAtual.css || process.env.CSS === 'substituir') {
  await call('PUT', '/auctioneer/storefront/custom-css', { css: fs.readFileSync(path.join(DIR, loja.css), 'utf8') });
  console.log(`✓ CSS customizado (${loja.css})`);
} else {
  console.log('✓ CSS customizado já existia: mantido (CSS=substituir troca pelo arquivo)');
}

/* 6c. Página Ao vivo (D-67, RF-V19): a loja modelo é demonstração e fica fora da página que junta os leilões */
await call('PUT', '/auctioneer/storefront/discovery', { listed_in_discovery: false });
console.log('✓ fora da página Ao vivo (Mostrar minha página desligado)');

/* 7. Espera as fotos (a fila gera os tamanhos) e confere a loja pública */
for (let i = 0; i < 30; i++) {
  const pendentes = (await allProducts()).filter((p) => p.photos?.some((f) => f.status !== 'ready'));
  if (!pendentes.length) break;
  if (i === 0) console.log('… esperando a fila processar as fotos');
  await sleep(2000);
}
const status = await call('GET', `/storefronts/${slug}/status`);
console.log(status?.state === 'live' ? `✓ loja no ar: /${slug}` : `! a loja ainda não está pública: confirme o e-mail ${loja.cadastro.email} (link do e-mail de cadastro)`);

/* 8. Leilão: lote com 10 itens, capa e agendamento (agendar exige o cartão em Configurações → Pagamento, D-54) */
let lote = list(await call('GET', '/auctioneer/auctions')).find((a) => a.name === leilao.name);
if (!lote) {
  lote = one(await call('POST', '/auctioneer/auctions', {
    name: leilao.name,
    description: leilao.description,
    starts_at: leilao.starts_at,
    settings: leilao.settings,
    market_category: 'relogios',
    items: leilao.lotes_do_catalogo.map((n) => ({ product_id: idPorLote.get(n) })),
  }));
  console.log(`✓ leilão ${leilao.name} (${leilao.lotes_do_catalogo.length} itens)`);
}
if (!lote.cover?.custom) {
  const fd = new FormData();
  const [blob, name] = await file(leilao.capa);
  fd.append('cover', blob, name);
  await call('POST', `/auctioneer/auctions/${lote.id}/cover`, fd, { form: true });
  console.log('✓ capa do leilão');
}
if (lote.status === 'draft') {
  try {
    await call('POST', `/auctioneer/auctions/${lote.id}/schedule`);
    console.log(`✓ leilão agendado: ${leilao.starts_at}`);
  } catch (e) {
    console.log(`! o leilão ficou em rascunho: ${e.message.slice(0, 300)}`);
  }
}

