/* Hero "multidão dando lances": a multidão anda pela metade de baixo; alguém é escolhido, o balão mostra o lance,
   a fichinha voa da pessoa até o item em pregão, o valor sobe, o leiloeiro fala e, no Dole 3, o item é arrematado.
   Porta do ColdEmailCrowdHero (React + motion) em JS puro, com a Web Animations API. Ilustrações: Open Peeps (CC0).
   Desempenho: o fundo é CSS (hero.css); as pessoas vêm de uma folha só (peeps-sprite.webp), pintadas uma vez em
   três faixas de profundidade; por quadro só drawImage, sem filtro nem sombra, a no máximo 30 quadros por segundo.
   Nada roda antes do load: o texto do hero (o LCP) não espera este arquivo. */

const SHEET = 'assets/img/peeps/peeps-sprite.webp'; // peep-02 a 16, 18 e 19 (sem 01, 17 e 20: rosto "Monster")
const BOX_W = 396; // a caixa de cada pessoa na folha: 396 x 535 (o SVG de 240 x 324 a 1,65x)
// recorte de cada pessoa na folha: [n, x, y, largura, altura, x dentro da caixa, y dentro da caixa]
const SHEET_MAP = new Map([
  [2, 0, 0, 264, 401, 61, 72], [3, 266, 0, 297, 406, 45, 80], [4, 565, 0, 289, 417, 53, 68], [5, 856, 0, 281, 422, 58, 63],
  [6, 1139, 0, 383, 420, 0, 55], [7, 1524, 0, 286, 419, 51, 57], [8, 0, 424, 282, 462, 57, 15], [9, 284, 424, 289, 402, 58, 76],
  [10, 575, 424, 382, 418, 14, 51], [11, 959, 424, 281, 423, 58, 62], [12, 1242, 424, 264, 395, 61, 78], [13, 1508, 424, 382, 397, 14, 72],
  [14, 0, 888, 293, 412, 50, 69], [15, 295, 888, 274, 396, 61, 80], [16, 571, 888, 289, 412, 53, 73], [18, 862, 888, 281, 443, 58, 42],
  [19, 1145, 888, 273, 398, 55, 79],
].map((r) => [r[0], r.slice(1)]));
const BIDDER_IDS = new Set([8, 15]); // 08 segura um cartão (plaquinha), 15 olha o celular
/* três faixas de profundidade (d de 0, ao fundo, a 1, na frente). O contraste e o brilho do original equivalem a
   lavar o desenho de branco: a = quanto do traço fica. Atrás entram todas as pessoas; no meio e na frente, os dois
   que dão lance e seis outros (menos bitmaps na memória). */
const BANDS = [
  { lo: 0, top: 0.3, blur: 0.8, ids: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 19] },
  { lo: 0.3, top: 0.65, blur: 0, ids: [8, 15, 2, 4, 6, 9, 11, 13] },
  { lo: 0.65, top: 1, blur: 0, ids: [8, 15, 3, 5, 7, 10, 16, 19] },
].map((b) => { const d = (b.lo + b.top) / 2; return { ...b, a: (0.36 + 0.3 * d) / (0.68 + 0.15 * d) }; });
const POOLS = BANDS.map((b, i) => (i ? [...b.ids, 8, 15] : b.ids)); // no meio e na frente, quem dá lance aparece mais
const bandOf = (d) => (d < BANDS[1].lo ? 0 : d < BANDS[2].lo ? 1 : 2);

/* o roteiro de cada item: lances crescentes e coerentes; valores em centavos */
const LOTS = [
  { name: 'Relógio de pulso bicolor', img: 'assets/img/photo-f131189124-240.webp', start: 50000, winner: 'carla.m', turns: [
    { kind: 'bid', text: 'Dou R$ 500,00', amount: 50000 },
    { kind: 'chat', text: 'Só produto bom e barato|no leilão' },
    { kind: 'bid', text: 'Eu quero esse produto!|Dou R$ 1.000,00', amount: 100000 },
    { kind: 'auto', text: 'Cubro até R$ 1.200,00', amount: 105000 },
  ] },
  { name: 'Smartphone vermelho', img: 'assets/img/photo-f122684471-500.webp', start: 80000, winner: 'joao.p', turns: [
    { kind: 'bid', text: 'Dou R$ 800,00', amount: 80000 },
    { kind: 'bid', text: 'R$ 900,00 e é meu!', amount: 90000 },
    { kind: 'chat', text: 'Tá barato demais, vou levar' },
    { kind: 'bid', text: 'Dou R$ 1.100,00', amount: 110000 },
  ] },
  { name: 'Fone de ouvido branco', img: 'assets/img/photo-f67459331-500.webp', start: 15000, winner: 'bia.lima', turns: [
    { kind: 'bid', text: 'Dou R$ 150,00', amount: 15000 },
    { kind: 'chat', text: 'Esse ninguém tira de mim' },
    { kind: 'bid', text: 'Dou R$ 220,00', amount: 22000 },
    { kind: 'auto', text: 'Cubro até R$ 300,00', amount: 23000 },
  ] },
  { name: 'Câmera fotográfica preta', img: 'assets/img/photo-f128788290-500.webp', fit: 'contain', start: 200000, winner: 'rafa.foto', turns: [
    { kind: 'bid', text: 'Dou R$ 2.000,00', amount: 200000 },
    { kind: 'chat', text: 'Que achado!' },
    { kind: 'bid', text: 'Dou R$ 2.400,00', amount: 240000 },
    { kind: 'bid', text: 'Fecho em R$ 2.600,00', amount: 260000 },
  ] },
  { name: 'Par de tênis cinza', img: 'assets/img/photo-f137337566-500.webp', fit: 'contain', start: 30000, winner: 'lu.santos', turns: [
    { kind: 'bid', text: 'Dou R$ 300,00', amount: 30000 },
    { kind: 'bid', text: 'Dou R$ 350,00', amount: 35000 },
    { kind: 'chat', text: 'É o meu número!' },
    { kind: 'auto', text: 'Cubro até R$ 500,00', amount: 40000 },
  ] },
  { name: 'Controle de videogame', img: 'assets/img/photo-f61803234-500.webp', fit: 'contain', start: 20000, winner: 'davi.g', turns: [
    { kind: 'bid', text: 'Dou R$ 200,00', amount: 20000 },
    { kind: 'chat', text: 'Bora, galera, dá lance!' },
    { kind: 'bid', text: 'Dou R$ 280,00', amount: 28000 },
    { kind: 'bid', text: 'Levo por R$ 320,00', amount: 32000 },
  ] },
];

const TAGS = { bid: ['bid', 'Lance'], auto: ['auto', 'Lance automático'], chat: ['chat', 'Chat'], lead: ['lead', 'Na frente'], out: ['out', 'Superado'], won: ['won', 'Arrematou'] };
const ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4.25" y="3.25" width="2.75" height="9.5" rx="0.9"/><rect x="9" y="3.25" width="2.75" height="9.5" rx="0.9"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.25 3.7v8.6c0 .62.68 1 1.2.66l6.5-4.3c.47-.31.47-1 0-1.32l-6.5-4.3c-.52-.34-1.2.04-1.2.66Z"/></svg>';
const CONFETTI = ['#8A5A38', '#C98B5E', '#1F5F43', '#E0B354', '#D9CBB5', '#C0362C'];
const CHIP_FONT = '600 11.5px "Host Grotesk", system-ui, sans-serif';
const TAU = 6.2832;

const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const moneyShort = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
const brl = (cents) => money.format(cents / 100).replace(/\s/g, ' ');
const brlShort = (cents) => moneyShort.format(cents / 100).replace(/\s/g, ' ');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (k) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
const easeOut = (k) => 1 - Math.pow(1 - k, 3);
const POP = 'cubic-bezier(.3, 1.5, .5, 1)';
const warn = (e) => console.warn('hero.js', e);

const hero = document.querySelector('.hero--crowd');
if (hero) {
  // espera o load e uma folga do navegador: o primeiro carregamento é só do texto e do fundo em CSS
  const go = () => { try { crowdHero(hero); } catch (e) { warn(e); } };
  const idle = () => (window.requestIdleCallback ? requestIdleCallback(go, { timeout: 1500 }) : setTimeout(go, 300));
  if (document.readyState === 'complete') idle(); else addEventListener('load', idle, { once: true });
}

function crowdHero(hero) {
  const $ = (s) => hero.querySelector(s);
  // o canvas (multidão, arcos, confete) fica atrás do texto e só cobre a cena; cartão e balões ficam no .wrap
  const fx = $('.hc-canvas'), g = fx.getContext('2d'), wrap = $(':scope > .wrap'), proof = $('.hc-proof'), scene = $('.hc-scene');
  const podium = $('.hc-podium'), card = $('.hc-lot__card'), crierText = $('.hc-crier__txt');
  const pauseBtn = $('.hc-pause');
  const marks = { bid: $('.hc-ph--bid'), won: $('.hc-ph--won') };
  const canBlur = 'filter' in g;

  const live = new URLSearchParams(location.search).get('motion') === 'live' || document.documentElement.dataset.motion === 'live';
  const reducedQ = matchMedia('(prefers-reduced-motion: reduce)');
  // reduzir movimento sempre vence; ?motion=live só liga a animação numa captura automática (testes)
  const wantsStill = () => reducedQ.matches || (!live && (navigator.webdriver === true || /HeadlessChrome/.test(navigator.userAgent)));
  let still = wantsStill();
  // medição (só com ?motion=live): ms de cada quadro desenhado
  const perf = live ? (window.__hc = { frames: [], people: 0 }) : null;

  /* sorteio com semente: o quadro parado é sempre o mesmo */
  let seed = 11;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const COL = 'rgb(138, 90, 56)', al = (o) => `rgba(138, 90, 56, ${o})`;
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const drop = (c) => { if (c) c.width = c.height = 0; };

  /* ---------- medidas: só no início e no resize. Primeiro todas as leituras, depois as escritas */
  const M = { W: 0, H: 0, SH: 0, top: 0, left: 0, wrapL: 0, wrapR: 0, wrapT: 0, k: 1, yBack: 0, yFront: 0, phone: false, card: null, pod: null, pause: null, dpr: 1, cvTop: 0 };
  const SAY = LOTS.flatMap((lot) => lot.turns.map((t) => sayHtml(t)));
  const tipSize = new Map();
  function measure() {
    // os balões do roteiro entram escondidos e são medidos junto: nenhuma leitura de layout no meio da animação
    const probe = document.createElement('div');
    probe.setAttribute('aria-hidden', 'true'); probe.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none';
    probe.innerHTML = SAY.map((h) => `<div class="hc-tip"><div class="hc-tip__cen"><div class="hc-tip__box" style="transform:none">${h}</div></div></div>`).join('');
    scene.appendChild(probe);
    const hr = hero.getBoundingClientRect(), wr = wrap.getBoundingClientRect(), pr = proof.getBoundingClientRect();
    const W = hero.clientWidth, H = hero.clientHeight;
    const pw = podium.offsetWidth, ph = podium.offsetHeight, pt = podium.offsetTop, cw = card.offsetWidth, ch = card.offsetHeight;
    probe.querySelectorAll('.hc-tip__box').forEach((b, i) => tipSize.set(SAY[i], [b.offsetWidth, b.offsetHeight]));
    probe.remove();

    M.W = W; M.H = H; M.left = hr.left; M.phone = W < 640;
    M.wrapL = wr.left - hr.left; M.wrapR = wr.right - hr.left; M.wrapT = wr.top - hr.top;
    M.top = Math.round(pr.bottom - hr.top + (M.phone ? 18 : 24));
    M.SH = Math.max(160, H - M.top);
    M.k = clamp((W / 1440 + M.SH / 400) / 2 * 0.9, 0.58, 0.92);
    const pl = W / 2 - pw / 2;
    M.card = { l: W / 2 - cw / 2, r: W / 2 + cw / 2, t: pt, b: pt + ch };
    M.pod = { l: pl, r: pl + pw, t: pt, b: pt + ph };
    M.pause = pauseBtn ? { l: M.wrapR - 40, r: M.wrapR + 4, t: M.SH - 72, b: M.SH - 28 } : null;
    const hBack = 1.35 * 146 * M.k, hFront = 1.35 * 288 * M.k;
    M.yBack = (M.card.t + M.card.b) / 2 + 0.2 * hBack;
    M.yFront = M.SH - 0.14 * hFront;
    if (M.yFront - M.yBack < 110) M.yBack = M.yFront - 110;
    M.dpr = M.phone ? 1 : Math.min(devicePixelRatio || 1, 1.5);
    M.cvTop = Math.max(0, M.top - 48); // folga para os arcos e o confete que sobem um pouco acima da cena

    hero.style.setProperty('--hc-scene-top', `${M.top - M.wrapT}px`); hero.style.setProperty('--hc-scene-h', `${M.SH}px`);
    fx.style.top = `${M.cvTop}px`; fx.style.height = `${H - M.cvTop}px`;
    hero.style.setProperty('--hc-dome-y', `${Math.round(M.top + 64 - 0.56 * H)}px`);
    const bw = Math.round(W * M.dpr), bh = Math.round((H - M.cvTop) * M.dpr);
    if (fx.width !== bw || fx.height !== bh) { fx.width = bw; fx.height = bh; }
  }

  /* ---------- as pessoas: a folha é decodificada só para pintar as faixas e logo solta */
  let sheetBlob = null, bands = null, bandsFor = null, building = null;
  async function decodeSheet() {
    if (!sheetBlob) { const r = await fetch(SHEET); if (!r.ok) throw new Error(`${SHEET}: ${r.status}`); sheetBlob = await r.blob(); }
    if (window.createImageBitmap) return createImageBitmap(sheetBlob);
    const im = new Image(), url = URL.createObjectURL(sheetBlob); im.src = url;
    try { await im.decode(); } finally { URL.revokeObjectURL(url); }
    return im;
  }
  function buildBand(src, b, k, dpr, phone) {
    const B = BANDS[b], blur = canBlur && !phone ? B.blur : 0, s = blur ? 1 : dpr; // a faixa desfocada não precisa de 1,5x
    const f = ((146 + 142 * B.top) * k * s) / BOX_W; // px do sprite por unidade da folha (a maior pessoa da faixa)
    const pad = blur ? Math.ceil(blur * 3) : 1;
    const out = new Map();
    for (const n of B.ids) {
      const [sx, sy, sw, sh, x0, y0] = SHEET_MAP.get(n);
      const w = Math.ceil(sw * f) + 2 * pad, h = Math.ceil(sh * f) + 2 * pad;
      const c = mk(w, h), x = c.getContext('2d');
      x.imageSmoothingQuality = 'high';
      if (blur) x.filter = `blur(${blur}px)`;
      x.drawImage(src, sx, sy, sw, sh, pad, pad, sw * f, sh * f);
      x.filter = 'none'; x.globalCompositeOperation = 'source-atop';
      x.fillStyle = `rgba(255, 255, 255, ${(1 - B.a).toFixed(3)})`; x.fillRect(0, 0, w, h);
      out.set(n, { c, f, px: s, ox: x0 - pad / f, oy: y0 - pad / f, ow: w / f, oh: h / f, glow: null });
    }
    return out;
  }
  function freeSprites() {
    if (!bands) return;
    for (const b of bands) for (const s of b.values()) { drop(s.c); drop(s.glow?.c); }
    bands = null; bandsFor = null;
  }
  // refaz as faixas só quando o tamanho muda de verdade (mais de 8%) ou muda a densidade da tela
  const fresh = () => bands && bandsFor.phone === M.phone && bandsFor.dpr === M.dpr && Math.abs(M.k / bandsFor.k - 1) < 0.08;
  function ensureSprites() {
    if (fresh()) return Promise.resolve();
    if (!building) {
      const want = { k: M.k, dpr: M.dpr, phone: M.phone };
      building = (async () => {
        const src = await decodeSheet();
        try {
          const next = [];
          for (let b = 0; b < BANDS.length; b++) { next.push(buildBand(src, b, want.k, want.dpr, want.phone)); await new Promise((r) => setTimeout(r, 0)); }
          freeSprites(); bands = next; bandsFor = want;
        } finally { src.close?.(); }
      })().finally(() => { building = null; });
    }
    return building.then(() => (fresh() ? undefined : ensureSprites()));
  }
  // o brilho cobre de quem deu lance: a silhueta desfocada, feita uma vez em resolução baixa
  function glowOf(sp) {
    if (sp.glow) return sp.glow;
    const q = 0.25, B = 12 * sp.px * q, m = Math.ceil(B * 1.5);
    const w = Math.ceil(sp.c.width * q) + 2 * m, h = Math.ceil(sp.c.height * q) + 2 * m;
    const c = mk(w, h), x = c.getContext('2d');
    x.shadowColor = al(0.6); x.shadowBlur = B; x.shadowOffsetX = 9999;
    x.drawImage(sp.c, m - 9999, m, sp.c.width * q, sp.c.height * q);
    const u = 1 / (sp.f * q);
    return (sp.glow = { c, ox: sp.ox - m * u, oy: sp.oy - m * u, ow: w * u, oh: h * u });
  }
  // o pontinho do chat, com o halo, pintado uma vez
  let dot = null;
  function dotSprite() {
    const D = M.dpr; if (dot && dot.D === D) return dot;
    drop(dot?.c);
    const c = mk(Math.ceil(48 * D), Math.ceil(48 * D)), x = c.getContext('2d');
    x.setTransform(D, 0, 0, D, 24 * D, 24 * D);
    x.shadowColor = al(0.8); x.shadowBlur = 12 * D; x.fillStyle = COL; x.beginPath(); x.arc(0, 0, 6, 0, TAU); x.fill();
    x.shadowBlur = 0; x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, 2.4, 0, TAU); x.fill();
    return (dot = { c, D });
  }
  // a fichinha do lance, com a sombra, pintada uma vez por lance
  function chipSprite(label) {
    const D = M.dpr; g.font = CHIP_FONT;
    const w = Math.ceil(g.measureText(label).width) + 18, m = 22;
    const c = mk(Math.ceil((w + 2 * m) * D), Math.ceil((22 + 2 * m) * D)), x = c.getContext('2d');
    x.setTransform(D, 0, 0, D, (m + w / 2) * D, (m + 11) * D);
    x.shadowColor = al(0.55); x.shadowBlur = 14 * D; x.fillStyle = COL;
    x.beginPath(); x.roundRect(-w / 2, -11, w, 22, 11); x.fill(); x.shadowBlur = 0;
    x.lineWidth = 1.5; x.strokeStyle = 'rgba(255, 255, 255, .9)'; x.stroke();
    x.font = CHIP_FONT; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(label, 0, 0.5);
    return { c, w: w + 2 * m, h: 22 + 2 * m };
  }

  /* ---------- a multidão */
  const people = [];
  function size(p) {
    p.w = (146 + 142 * p.d) * M.k; p.h = p.w * 1.35;
    p.y = M.yBack + (M.yFront - M.yBack) * p.d;
  }
  function place(p, anywhere) {
    // no celular, poucas pessoas e só nas fileiras da frente, abaixo do cartão: o texto, o item e o balão ficam à vista
    p.d = M.phone ? 0.45 + 0.55 * rnd() : rnd(); p.dir = rnd() < 0.5 ? 1 : -1; p.speed = 108 / (12 + rnd() * 26);
    p.x = anywhere ? -4 + rnd() * 108 : p.dir > 0 ? -10 : 110;
    p.v = 1; p.state = 'walk'; p.cool = 0; p.ph = rnd() * 6.283; p.f = 1.5 + p.speed * 0.22; p.bob = 0; p.px = (p.x / 100) * M.W;
    p.band = bandOf(p.d); const pool = POOLS[p.band];
    p.peep = pool[(rnd() * pool.length) | 0];
    // ink: 0 = apagada pela distância, 1 = traço cheio (quem foi escolhido); glow: brilho cobre; won: selo verde
    p.sel = false; p.ink = 0; p.inkT = 0; p.glow = 0; p.glowT = 0; p.sc = 1; p.hop0 = -9; p.hopY = 0; p.won0 = -9; p.won = false; p.s = 0;
    size(p);
  }
  function addPerson() { const p = { on: true }; place(p, true); people.push(p); }
  const headcount = () => (M.phone ? 6 : Math.round(clamp((M.W / 1440) * 24 * clamp(M.SH / 380, 1, 1.1), 14, 26)));
  function syncCrowd() {
    const n = headcount();
    while (people.length < n) addPerson();
    people.forEach((p, i) => { p.on = i < n || p.state !== 'walk'; size(p); });
  }
  const head = (p) => [p.px, p.y - 0.2 * p.h + p.bob + p.hopY];

  /* ---------- balões (até 3 no ar) */
  const tips = [0, 1, 2].map(() => {
    const tip = document.createElement('div');
    tip.className = 'hc-tip'; tip.setAttribute('aria-hidden', 'true');
    tip.innerHTML = '<div class="hc-tip__cen"><div class="hc-tip__box"></div></div>';
    scene.appendChild(tip);
    return { tip, box: tip.querySelector('.hc-tip__box'), turn: null };
  });
  function pop(el, on) {
    el.style.transform = `scale(${on ? 1 : 0})`; el.style.opacity = on ? '1' : '0';
    if (!still) el.animate(on ? [{ transform: 'scale(0)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }] : [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.6)', opacity: 0 }],
      on ? { duration: 440, easing: POP } : { duration: 200, easing: 'ease-in' });
  }
  function flip(turn, key, cents) {
    const t = turn.tipObj, set = () => { if (t.turn !== turn) return; t.box.classList.add('is-result'); t.box.innerHTML = resultHtml(key, cents); };
    turn.result = key;
    if (still) return set();
    t.box.animate([{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(0.86)', opacity: 0 }], { duration: 130, easing: 'ease-in' }).finished.then(() => {
      set(); if (t.turn === turn) t.box.animate([{ transform: 'scale(0.86)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 300, easing: POP });
    }, set);
  }
  const hop = (p) => { if (!still) p.hop0 = A.now; };
  const bump = (k) => { if (!still) card.animate([{ transform: 'scale(1)' }, { transform: `scale(${k})` }, { transform: 'scale(1)' }], { duration: 450, easing: 'cubic-bezier(.3, 0, .2, 1)' }); };
  const mark = (which) => {
    const el = marks[which];
    if (!el || still) return;
    // reinicia o grifo no quadro seguinte, sem forçar layout
    el.classList.remove('is-hit'); requestAnimationFrame(() => el.classList.add('is-hit'));
  };

  /* ---------- o cartão do item (duas faces para o crossfade) */
  const faces = [card.querySelector('.hc-lot__face')];
  faces.push(faces[0].cloneNode(true)); faces[1].classList.remove('is-on'); card.appendChild(faces[1]);
  const refs = (f) => ({ pic: f.querySelector('.hc-lot__pic'), img: f.querySelector('img'), chip: f.querySelector('.hc-chip'), timer: f.querySelector('.hc-lot__timer'), name: f.querySelector('.hc-lot__name'), label: f.querySelector('.hc-lot__label'), value: f.querySelector('.hc-lot__value') });
  let face = 0, R = refs(faces[0]);
  function fillFace(r, lot) {
    r.img.src = lot.img; r.pic.classList.toggle('is-contain', lot.fit === 'contain');
    r.name.textContent = lot.name; r.chip.className = 'hc-chip hc-chip--live'; r.chip.textContent = 'Ao vivo';
    r.label.textContent = 'Lance inicial'; r.value.textContent = brl(lot.start); r.timer.textContent = '00:14';
  }
  function showLot(first) {
    const lot = LOTS[A.lot];
    if (first) { fillFace(R, lot); return; }
    const out = faces[face]; face = 1 - face; const inn = faces[face];
    R = refs(inn); fillFace(R, lot);
    out.classList.remove('is-on'); inn.classList.add('is-on');
    if (!still) {
      out.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 380, easing: 'ease-out' });
      inn.animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 460, delay: 120, easing: 'cubic-bezier(.22, 1, .36, 1)', fill: 'backwards' });
    }
    const next = LOTS[(A.lot + 1) % LOTS.length]; const pre = new Image(); pre.decoding = 'async'; pre.src = next.img;
  }

  /* ---------- a fala do leiloeiro, digitada */
  const say = { text: '', t0: 0, n: -1, from: 0 };
  function type(text, now, append = false) {
    say.from = append ? say.text.length : 0; say.text = append ? say.text + text : text; say.t0 = now; say.n = -1;
  }

  /* ---------- o pregão: um item por vez, com os turnos do roteiro */
  const A = { lot: 0, t0: 0, idx: 0, nextAt: 0, closeAt: 0, phase: 'bidding', leader: null, landed: 0, bids: 0, dole: 0, value: 0, vFrom: 0, vTo: 0, vT0: -9, soldSaid: false };
  const turns = [];
  let confetti = [], side = 1;
  function openLot(now, first) {
    const lot = LOTS[A.lot];
    Object.assign(A, { t0: now, idx: 0, nextAt: now + 1.2, closeAt: now + 14, phase: 'bidding', leader: null, landed: 0, dole: 0, vFrom: lot.start, vTo: lot.start, vT0: -9, soldSaid: false, waitFrom: null });
    A.bids = lot.turns.filter((t) => t.kind !== 'chat').length;
    showLot(first);
    type(`Abrindo em ${brl(lot.start)}`, now);
  }
  const maxActive = () => (M.W >= 1100 ? 3 : M.phone ? 1 : 2); // no celular, um balão por vez
  const hit = (a, b, m, my = m) => a.l < b.r + m && a.r > b.l - m && a.t < b.b + my && a.b > b.t - my;

  function pick(spec, t) {
    const html = sayHtml(spec);
    t.box.className = 'hc-tip__box'; t.box.innerHTML = html;
    const [bw, bh] = tipSize.get(html) || [180, 36];
    const busy = turns.filter((x) => x.rect && x.st < 9).map((x) => x.rect);
    const heads = turns.filter((x) => x.st < 9).map((x) => { const [hx, hy] = head(x.p); return { l: hx - 0.22 * x.p.w, r: hx + 0.22 * x.p.w, t: hy - 0.3 * x.p.h, b: hy + 0.12 * x.p.h }; });
    const keep = [M.pod, M.pause].filter(Boolean), gap = M.phone ? 14 : 26;
    const lift = M.phone ? 0.08 : 0.21;
    const ok = [];
    for (const p of people) {
      if (!p.on || p.state !== 'walk' || p.d < (M.phone ? 0.45 : 0.3) || p.cool > A.now) continue;
      // escolhida, a pessoa para em ~0,2 s: o balão é medido onde ela vai parar
      const hx = p.px + p.dir * p.speed * M.W / 100 / 6, hy = head(p)[1];
      const edge = M.phone ? 0.04 : 0.08;
      if (hx < M.W * edge || hx > M.W * (1 - edge)) continue;
      const cx = clamp(hx, M.wrapL + bw / 2, M.wrapR - bw / 2), bottom = hy - lift * p.h - 10;
      if (Math.abs(hx - cx) > bw / 2 - 18) continue; // a ponta do balão continua sobre a pessoa
      const rect = { l: cx - bw / 2, r: cx + bw / 2, t: bottom - bh, b: bottom };
      if (rect.t < 4 || keep.some((k) => hit(rect, k, 10)) || busy.some((k) => hit(rect, k, gap, gap * 1.6)) || heads.some((k) => hit(rect, k, 6))) continue;
      const me = { l: hx - 0.22 * p.w, r: hx + 0.22 * p.w, t: hy - 0.3 * p.h, b: hy + 0.12 * p.h };
      if (busy.some((k) => hit(me, k, 6))) continue; // a cabeça não fica embaixo de outro balão
      if (hx > M.pod.l - 8 && hx < M.pod.r + 8 && hy < M.pod.b + 16) continue; // a cabeça não some atrás do cartão
      ok.push({ p, rect, cx: cx - hx, bw, bh });
    }
    if (!ok.length) return null;
    // o lado com menos balões abertos; empate, alterna
    const n = (sgn) => turns.filter((x) => x.st < 9 && (x.p.px - M.W / 2) * sgn > 0).length;
    const want = n(1) === n(-1) ? side : n(1) < n(-1) ? 1 : -1;
    let c = ok.filter((o) => (o.p.px - M.W / 2) * want > 0); if (!c.length) c = ok;
    if (spec.kind !== 'chat') { const b = c.filter((o) => BIDDER_IDS.has(o.p.peep)); if (b.length && rnd() < 0.7) c = b; }
    side = -side;
    return c[(rnd() * c.length) | 0];
  }
  function startTurn(now) {
    const lot = LOTS[A.lot], spec = lot.turns[A.idx];
    const t = tips.find((x) => !x.turn);
    if (!t || turns.length >= maxActive()) { A.nextAt = now + 0.25; return; }
    const o = pick(spec, t);
    if (!o) {
      A.waitFrom ??= now;
      if (now - A.waitFrom > 1.2) for (const x of turns) if (x.st >= 3 && x.st < 9 && (x.kind === 'chat' || x.result)) x.end = now;
      A.nextAt = now + 0.3; return;
    }
    A.waitFrom = null;
    const p = o.p;
    const turn = { ...spec, p, tipObj: t, t0: now, st: 0, end: Infinity, rect: o.rect, shift: o.cx, bw: o.bw, bh: o.bh, lot: A.lot, idx: A.idx, last: A.idx === lot.turns.length - 1, chip: null };
    t.turn = turn; t.box.style.setProperty('--hc-tail', `${(-o.cx).toFixed(1)}px`);
    turns.push(turn); if (perf) perf.turns = (perf.turns || 0) + 1;
    A.idx++; A.nextAt = now + 2.4;
    p.state = 'locked'; p.sel = true; p.inkT = 1;
  }
  function land(turn, now) {
    const lead = A.leader;
    if (lead && lead !== turn && lead.st < 9) { flip(lead, 'out', lead.amount); lead.end = now + 1.6; }
    A.leader = turn; A.landed++;
    A.vFrom = A.value; A.vTo = turn.amount; A.vT0 = now;
    R.label.textContent = 'Lance atual';
    bump(1.06); mark('bid');
    type(turn.kind === 'auto' ? `Sistema cobre: ${brl(turn.amount)}` : `Lance de ${brl(turn.amount)} aceito`, now);
    if (A.closeAt - now < 4) A.closeAt = now + 4; // prorrogação
  }
  function release(turn, now) {
    const p = turn.p;
    turn.st = 9; pop(turn.tipObj.box, false);
    p.state = 'walk'; p.cool = now + (M.phone ? 4 : 6); p.sel = false; p.won = false; p.glowT = 0.45; // segue com o traço cheio até sair
  }

  function director(now) {
    const lot = LOTS[A.lot];
    if (A.phase === 'bidding') {
      if (A.idx < lot.turns.length) {
        if (now >= A.nextAt) startTurn(now);
        if (A.closeAt - now < 4) A.closeAt = now + 4; // ainda há quem queira dar lance
      } else if (A.landed >= A.bids) {
        A.phase = 'closing';
        const lastLand = turns.filter((t) => t.lot === A.lot && t.st >= 3).reduce((m, t) => Math.max(m, t.t0 + 2), now);
        A.closeAt = Math.max(A.closeAt, lastLand + 3.6);
      }
    }
    if (A.phase === 'closing') {
      const left = A.closeAt - now;
      if (A.dole < 1 && left <= 3) { A.dole = 1; type('Dole 1…', now); }
      if (A.dole < 2 && left <= 2) { A.dole = 2; type(' Dole 2…', now, true); }
      if (A.dole < 3 && left <= 1) { A.dole = 3; type(' Dole 3!', now, true); }
      if (left <= 0) {
        A.phase = 'sold'; A.soldAt = now;
        R.chip.className = 'hc-chip hc-chip--sold'; R.chip.textContent = 'Vendido'; R.label.textContent = 'Lance final'; R.timer.textContent = '00:00';
        bump(1.08); mark('won'); burst(now);
        const w = A.leader;
        if (w && w.st < 9) { flip(w, 'won', w.amount); w.end = now + 2.6; w.p.won = true; w.p.won0 = now; w.p.glowT = 1; }
      }
    }
    if (A.phase === 'sold') {
      if (!A.soldSaid && now - A.soldAt >= 0.6) { A.soldSaid = true; type(`Arrematado por ${lot.winner}`, now); }
      if (now - A.soldAt >= 3.2) { A.lot = (A.lot + 1) % LOTS.length; openLot(now, false); }
    }
  }

  /* ---------- desenho no canvas (em coordenadas da cena; sem filtro e sem sombra por quadro) */
  function path(turn, hx, bottom) {
    const c = M.card, cy = (c.t + c.b) / 2, l = hx + turn.shift - turn.bw / 2, r = l + turn.bw, mid = bottom - turn.bh / 2;
    if (r < c.l) return c.l - r < 90 ? [r - turn.bw * 0.22, bottom - turn.bh - 2, c.l - 3, cy, true] : [r + 2, mid, c.l - 3, cy, true];
    if (l > c.r) return l - c.r < 90 ? [l + turn.bw * 0.22, bottom - turn.bh - 2, c.r + 3, cy, true] : [l - 2, mid, c.r + 3, cy, true];
    const x0 = hx + turn.shift;
    return [x0, bottom - turn.bh - 2, clamp(x0, M.pod.l + 34, M.pod.r - 34), M.pod.b + 3, false];
  }
  function drawTurn(turn, a, now, hx, hy, bottom) {
    const p = turn.p, [x0, y0, ax, ay, beside] = path(turn, hx, bottom);
    const cx = beside ? (x0 + ax) / 2 : (x0 + ax) / 2 + (x0 < M.W / 2 ? -36 : 36);
    const cy = beside ? Math.min(y0, ay) - (26 + Math.abs(ax - x0) * 0.07) : (y0 + ay) / 2;
    const B = (u) => { const v = 1 - u; return [v * v * x0 + 2 * v * u * cx + u * u * ax, v * v * y0 + 2 * v * u * cy + u * u * ay]; };
    const seg = (u0, u1, n) => { g.beginPath(); for (let i = 0; i <= n; i++) { const q = B(u0 + ((u1 - u0) * i) / n); i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]); } g.stroke(); };
    g.strokeStyle = COL; g.lineCap = 'round';
    if (a < 2) { // o anel trava na cabeça
      const R0 = p.w * 0.27, k = Math.min(1, a / 0.5), e = easeOut(k);
      g.save(); g.translate(hx, hy); g.rotate(now * 1.2); g.globalAlpha = 0.9 * k * (a > 1.7 ? (2 - a) / 0.3 : 1); g.lineWidth = 2; g.setLineDash([R0 * 0.5, R0 * 0.285]);
      g.beginPath(); g.arc(0, 0, R0 * (2.2 - 1.2 * e), 0, TAU); g.stroke(); g.restore();
    }
    if (a < 2.8) { // a linha: tracejada enquanto o lance vai, cheia e sumindo depois que ele chega
      g.save(); g.lineWidth = 1.2;
      if (a < 2) { g.globalAlpha = 0.55; g.setLineDash([3, 6]); g.lineDashOffset = -now * 24; seg(0, Math.min(1, a / 0.6), 28); }
      else { g.globalAlpha = 0.35 * Math.max(0, (2.8 - a) / 0.8); seg(0, 1, 28); }
      g.restore();
    }
    if (a >= 1.2 && a < 2) {
      const u = ease((a - 1.2) / 0.8);
      if (turn.kind === 'chat') { // no chat não voa lance: só um pontinho de fala
        g.save();
        for (let i = 0; i < 8; i++) { const u1 = u - (0.2 * i) / 8, u0 = u - (0.2 * (i + 1)) / 8; if (u1 <= 0) break; g.globalAlpha = (1 - i / 8) * 0.6; g.lineWidth = 3 * (1 - i / 10); seg(Math.max(0, u0), u1, 3); }
        g.restore();
        const q = B(u), d = dotSprite(); g.drawImage(d.c, q[0] - 24, q[1] - 24, 48, 48);
      } else { // a fichinha do lance, com rastro (o halo é um traço largo e fraco, sem sombra)
        g.save();
        for (let i = 0; i < 14; i++) {
          const u1 = u - (0.46 * i) / 14, u0 = u - (0.46 * (i + 1)) / 14; if (u1 <= 0) break; const f = 1 - i / 14, a0 = Math.max(0, u0);
          g.globalAlpha = f * 0.07; g.lineWidth = 30 * f; seg(a0, u1, 3);
          g.globalAlpha = f * 0.2; g.lineWidth = 16 * f; seg(a0, u1, 3);
          g.globalAlpha = f * 0.9; g.lineWidth = 5 * f + 1; seg(a0, u1, 3);
        }
        g.restore();
        const q = B(u), q2 = B(Math.min(1, u + 0.02)), dx = q2[0] - q[0];
        turn.chip ??= chipSprite(brlShort(turn.amount));
        chip(turn.chip, q[0], q[1], Math.atan2(q2[1] - q[1], Math.abs(dx) || 1e-6) * (dx >= 0 ? 1 : -1) * 0.25, Math.min(1, (a - 1.2) / 0.15));
      }
    }
    if (a >= 2 && a < 2.65) { // chegou ao item
      const k = (a - 2) / 0.65, e = easeOut(k), r0 = turn.kind === 'chat' ? 8 : 12;
      g.save(); g.globalAlpha = 1 - k; g.lineWidth = 2; g.beginPath(); g.arc(ax, ay, r0 + e * 22, 0, TAU); g.stroke();
      if (turn.kind !== 'chat') {
        g.beginPath();
        for (let i = 0; i < 10; i++) { const an = (i / 10) * TAU + turn.t0, a0 = r0 + 6 + e * 18, a1 = a0 + 10 * (1 - k); g.moveTo(ax + Math.cos(an) * a0, ay + Math.sin(an) * a0); g.lineTo(ax + Math.cos(an) * a1, ay + Math.sin(an) * a1); }
        g.stroke();
      }
      g.restore();
    }
  }
  function chip(c, x, y, rot, sc) {
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc);
    g.drawImage(c.c, -c.w / 2, -c.h / 2, c.w, c.h); g.restore();
  }
  function burst(now) {
    // sai pelas laterais do cartão (por cima dele o canvas não aparece) e cai sobre a multidão
    const c = M.card, my = (c.t + c.b) / 2, k = M.phone ? 0.6 : 1;
    confetti = [];
    for (let i = 0; i < 36; i++) {
      const s = i % 2 ? 1 : -1;
      confetti.push({ x: s > 0 ? c.r - 4 : c.l + 4, y: my + (rnd() - 0.5) * (c.b - c.t) * 0.7, vx: s * (110 + rnd() * 260) * k, vy: -(60 + rnd() * 200), r: rnd() * 6.28, vr: (rnd() - 0.5) * 12, w: 4 + rnd() * 3, h: 7 + rnd() * 4, c: CONFETTI[i % CONFETTI.length], t0: now });
    }
  }
  function drawConfetti(now) {
    if (!confetti.length) return;
    const D = M.dpr, oy = M.top - M.cvTop;
    for (const q of confetti) {
      const t = now - q.t0; if (t > 1.7) continue;
      const x = q.x + q.vx * t * (1 - t * 0.25), y = q.y + q.vy * t + 300 * t * t, an = q.r + q.vr * t, co = Math.cos(an), si = Math.sin(an);
      g.globalAlpha = t > 1.2 ? (1.7 - t) / 0.5 : 1; g.setTransform(D * co, D * si, -D * si, D * co, D * x, D * (y + oy));
      g.fillStyle = q.c; g.fillRect(-q.w / 2, -q.h / 2, q.w, q.h);
    }
    g.globalAlpha = 1; g.setTransform(D, 0, 0, D, 0, D * oy);
    if (now - confetti[0].t0 > 1.7) confetti = [];
  }

  /* ---------- a pintura: multidão (de trás para a frente), arcos, confete; os balões acompanham as cabeças */
  const order = [];
  function drawPerson(p, fade) {
    const sp = bands && bands[p.band].get(p.peep); if (!sp) return;
    const w = p.w * p.sc * (1 + 0.06 * Math.max(0, -p.hopY / (24 * M.k))), h = w * 1.35, f = w / BOX_W;
    const cy = M.top + p.y + p.bob + p.hopY, D = M.dpr;
    // balanço de no máximo 0,4° em volta do quadril; espelhada conforme o sentido
    const r = still ? 0 : (p.s * 0.4 * p.v * Math.PI) / 180, co = Math.cos(r), si = Math.sin(r);
    g.setTransform(D * co * p.dir, D * si * p.dir, -D * si, D * co, D * (p.px + 0.38 * h * si), D * (cy + 0.38 * h * (1 - co) - M.cvTop));
    if (p.glow > 0.02) { const gl = glowOf(sp); g.globalAlpha = fade * Math.min(1, p.glow); g.drawImage(gl.c, -w / 2 + gl.ox * f, -h / 2 + gl.oy * f, gl.ow * f, gl.oh * f); }
    const x = -w / 2 + sp.ox * f, y = -h / 2 + sp.oy * f, ww = sp.ow * f, hh = sp.oh * f;
    g.globalAlpha = fade; g.drawImage(sp.c, x, y, ww, hh);
    // quem foi escolhida ganha o traço cheio: o mesmo sprite multiplicado escurece o traço e deixa o branco
    if (p.ink > 0.02) { g.globalCompositeOperation = 'multiply'; g.globalAlpha = fade * Math.min(1, p.ink); g.drawImage(sp.c, x, y, ww, hh); g.globalCompositeOperation = 'source-over'; }
    if (p.won0 > -9 && p.won) { // o selo verde de quem arrematou
      const u = clamp((A.now - p.won0) / 0.45, 0, 1), sc = still ? 1 : 1 + 2.7 * Math.pow(u - 1, 3) + 1.7 * Math.pow(u - 1, 2);
      const bx = p.px - w / 2 + 0.64 * w + 12, by = cy - h / 2 + 0.07 * h + 12;
      g.globalAlpha = 1; g.setTransform(D * sc, 0, 0, D * sc, D * bx, D * (by - M.cvTop));
      g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 14.5, 0, TAU); g.fill();
      g.fillStyle = 'rgba(23, 103, 63, .2)'; g.beginPath(); g.arc(0, 4, 13, 0, TAU); g.fill(); // a sombra, sem shadowBlur
      g.fillStyle = '#17673F'; g.beginPath(); g.arc(0, 0, 12, 0, TAU); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.lineCap = 'round'; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(-5.5, 0.4); g.lineTo(-1.8, 4.1); g.lineTo(5.8, -3.6); g.stroke();
    }
  }
  function paint(now) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, fx.width, fx.height);
    order.length = 0; for (const p of people) if (p.on) order.push(p);
    order.sort((a, b) => (a.sel ? 2 : a.d) - (b.sel ? 2 : b.d));
    const fade = still ? 1 : clamp(now / 0.9, 0, 1);
    for (const p of order) drawPerson(p, fade);
    g.globalAlpha = 1; g.setTransform(M.dpr, 0, 0, M.dpr, 0, M.dpr * (M.top - M.cvTop));
    for (const turn of turns) {
      const p = turn.p, [hx, hy] = head(p), bottom = hy - (M.phone ? 0.08 : 0.21) * p.h - 10;
      turn.tipObj.tip.style.transform = `translate(${(hx + turn.shift - M.wrapL).toFixed(1)}px,${bottom.toFixed(1)}px)`;
      if (turn.st < 9) drawTurn(turn, now - turn.t0, now, hx, hy, bottom);
    }
    drawConfetti(now);
    if (perf) perf.people = order.length;
  }

  /* ---------- um quadro */
  let mx = 0, tmx = 0;
  const pad2 = (n) => String(n).padStart(2, '0');
  function tick(now, dt, draw) {
    A.now = now;
    mx += (tmx - mx) * Math.min(1, dt * 4);
    const ek = Math.min(1, dt * 6);
    for (const p of people) {
      if (!p.on) continue;
      const tv = p.state === 'walk' ? 1 : 0; p.v += (tv - p.v) * ek;
      p.x += p.dir * p.speed * p.v * dt;
      if ((p.x > 111 || p.x < -11) && p.state === 'walk') { if (people.indexOf(p) >= headcount()) { p.on = false; continue; } place(p, false); }
      p.s = Math.sin(now * Math.PI * p.f + p.ph);
      p.bob = -Math.abs(p.s) * (1.5 + 2.5 * p.d) * p.v * M.k;
      p.px = (p.x / 100) * M.W - mx * p.d * M.W * 0.02;
      p.ink += (p.inkT - p.ink) * ek; p.glow += (p.glowT - p.glow) * ek; p.sc += ((p.sel ? 1.07 : 1) - p.sc) * Math.min(1, dt * 8);
      const hk = (now - p.hop0) / 0.6; p.hopY = hk > 0 && hk < 1 ? -24 * M.k * Math.sin(Math.PI * ease(hk)) : 0;
    }
    director(now);
    for (let i = turns.length - 1; i >= 0; i--) {
      const turn = turns[i], a = now - turn.t0, p = turn.p, box = turn.tipObj.box;
      if (turn.st < 1 && a >= 0.45) { turn.st = 1; pop(box, true); }
      if (turn.st < 2 && a >= 1.2) { turn.st = 2; p.state = 'read'; hop(p); }
      if (turn.st < 3 && a >= 2) {
        turn.st = 3;
        if (turn.kind === 'chat') { bump(1.03); turn.end = turn.t0 + 4.6; } else land(turn, now);
      }
      if (turn.st < 4 && a >= 2.6) { turn.st = 4; if (turn.kind !== 'chat' && A.leader === turn && !turn.result) flip(turn, 'lead', turn.amount); }
      if (turn.st < 9 && now >= turn.end) release(turn, now);
      if (turn.st === 9 && now >= turn.end + 0.35) { turn.tipObj.turn = null; drop(turn.chip?.c); turns.splice(i, 1); if (A.leader === turn) A.leader = null; }
    }
    if (draw) paint(now);
    // o valor sobe contando; o cronômetro desce
    const vk = clamp((now - A.vT0) / 0.6, 0, 1), val = Math.round(A.vFrom + (A.vTo - A.vFrom) * easeOut(vk));
    if (val !== A.value) { A.value = val; R.value.textContent = brl(Math.round(val / 100) * 100); }
    if (A.phase !== 'sold') { const sLeft = Math.max(0, Math.ceil(A.closeAt - now)); const txt = `00:${pad2(Math.min(59, sLeft))}`; if (R.timer.textContent !== txt) R.timer.textContent = txt; }
    if (say.text) {
      const len = say.text.length, n = Math.min(len, say.from + Math.ceil(Math.min(1, (now - say.t0) / Math.max(0.25, (len - say.from) / 34)) * (len - say.from)));
      if (n !== say.n) { say.n = n; crierText.textContent = say.text.slice(0, n); }
    }
  }

  /* ---------- montar, rodar, parar, dormir */
  let raf = 0, running = false, clock = 0, last = 0, built = false, booted = false, asleep = false, waking = null, napT = 0;
  let userPaused = false, inView = false, pageVisible = !document.hidden;
  function reset() {
    seed = still ? 11 : (Math.random() * 1e9) | 0;
    turns.splice(0).forEach((t) => drop(t.chip?.c)); tips.forEach((t) => { t.turn = null; t.box.style.transform = 'scale(0)'; t.box.style.opacity = '0'; });
    confetti = []; side = 1; mx = 0; tmx = 0; A.lot = 0; A.value = LOTS[0].start; clock = 0;
    face = 0; faces[0].classList.add('is-on'); faces[1].classList.remove('is-on'); R = refs(faces[0]);
    people.length = 0;
    measure(); syncCrowd(); openLot(0, true);
  }
  function buildStill() {
    still = true; stop(); hero.classList.add('hc-still'); if (pauseBtn) pauseBtn.hidden = true;
    // anda até um lance do 1o item estar no ar (de preferência com dois balões abertos) e segura esse quadro
    const at = M.phone ? [1.44, 1.5] : [1.56, 1.62];
    let best = -1, one = -1;
    reset();
    for (let i = 0; i < 1800 && best < 0 && A.lot === 0; i++) {
      tick(i / 60, 1 / 60, false);
      const flying = turns.find((t) => t.kind !== 'chat' && t.lot === 0 && t.idx >= 1 && i / 60 - t.t0 > at[0] && i / 60 - t.t0 < at[1]);
      if (!flying) continue;
      const open = turns.filter((t) => t.st >= 1 && t.st < 9).length;
      if (open >= 2 && flying.idx >= 2) best = i; else if (one < 0) one = i;
    }
    const freezeAt = best >= 0 ? best : one >= 0 ? one : 420;
    reset();
    for (let i = 0; i < freezeAt; i++) tick(i / 60, 1 / 60, false);
    tick(freezeAt / 60, 0, true);
    if (marks.bid) marks.bid.classList.add('is-lit');
    built = true;
  }
  // quadro parado: pinta e solta as faixas (só voltam num resize)
  const renderStill = () => ensureSprites().then(() => { buildStill(); hero.classList.add('hc-live'); freeSprites(); });
  function frame(ms) {
    raf = requestAnimationFrame(frame);
    const el = ms - last;
    if (el < 29) return; // no máximo ~30 quadros por segundo
    last = ms; clock += Math.min(0.25, el / 1000);
    const t0 = perf ? performance.now() : 0;
    tick(clock, Math.min(0.25, el / 1000), true);
    if (perf) { perf.frames.push([t0, performance.now() - t0]); if (perf.frames.length > 900) perf.frames.splice(0, 300); }
  }
  function play() { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); hero.classList.remove('is-paused'); scene.getAnimations({ subtree: true }).forEach((a) => { if (a.playState === 'paused') a.play(); }); }
  function stop() { if (!running) return; running = false; cancelAnimationFrame(raf); hero.classList.add('is-paused'); scene.getAnimations({ subtree: true }).forEach((a) => { if (a.playState === 'running' && !(a instanceof CSSAnimation)) a.pause(); }); }
  // fora da tela (ou com a aba oculta) por 20 s: solta o canvas e as faixas; voltam quando o hero aparecer
  function nap() {
    if (!built || (inView && pageVisible)) return;
    stop(); freeSprites(); drop(dot?.c); dot = null; fx.width = fx.height = 0; hero.classList.remove('hc-live'); asleep = true;
  }
  function wake() {
    if (waking) return;
    waking = (async () => {
      if (still) { await renderStill(); asleep = false; return; }
      measure(); syncCrowd(); await ensureSprites(); asleep = false; paint(clock); hero.classList.add('hc-live');
    })().catch(warn).finally(() => { waking = null; update(); });
  }
  function update() {
    if (!built) return;
    clearTimeout(napT);
    const shown = inView && pageVisible;
    if (!shown) napT = setTimeout(nap, 20000);
    if (asleep) { if (shown) wake(); return; }
    if (waking || still) return;
    (!userPaused && shown) ? play() : stop();
  }
  async function boot() {
    booted = true;
    await document.fonts?.ready;
    measure();
    if (still) await renderStill();
    else {
      await ensureSprites();
      reset(); built = true; if (pauseBtn) pauseBtn.hidden = false;
      paint(0); hero.classList.add('hc-live'); // a cena entra com um fade curto (hero.css)
    }
    update();
  }

  if (pauseBtn) {
    const show = () => {
      pauseBtn.innerHTML = userPaused ? ICON_PLAY : ICON_PAUSE;
      const label = userPaused ? 'Retomar animação' : 'Pausar animação';
      pauseBtn.setAttribute('aria-label', label); pauseBtn.title = label;
      pauseBtn.setAttribute('aria-pressed', String(userPaused)); pauseBtn.classList.toggle('is-paused', userPaused);
    };
    pauseBtn.addEventListener('click', () => { userPaused = !userPaused; show(); update(); });
    show();
  }
  // só monta e anima com pelo menos 8% do hero na tela: encostado na borda (a seção seguinte no topo) ele para,
  // em vez de seguir desenhando fora da vista (medido: dobrava o custo da seção do auditório)
  new IntersectionObserver((es) => {
    const e = es[es.length - 1];
    inView = e.isIntersecting && e.intersectionRatio >= 0.08;
    if (inView && !booted) boot().catch(warn); else update();
  }, { threshold: [0, 0.08, 0.2] }).observe(hero);
  document.addEventListener('visibilitychange', () => { pageVisible = !document.hidden; update(); });
  reducedQ.addEventListener('change', () => { if (built && wantsStill() && !still) renderStill().catch(warn); });
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') tmx = (e.clientX - M.left) / (M.W || 1) - 0.5; }, { passive: true });

  let pending = 0, lastW = hero.clientWidth, lastH = hero.clientHeight;
  new ResizeObserver(() => {
    if (pending) return;
    pending = requestAnimationFrame(() => {
      pending = 0;
      const w = hero.clientWidth, h = hero.clientHeight;
      if (!built || asleep || (w === lastW && h === lastH)) { lastW = w; lastH = h; return; }
      lastW = w; lastH = h;
      if (still) renderStill().catch(warn);
      else { measure(); syncCrowd(); if (!running) paint(clock); ensureSprites().then(() => { if (!running) paint(clock); }, warn); }
    });
  }).observe(hero);
}

function tagHtml(key) { return `<span class="hc-tag hc-tag--${TAGS[key][0]}">${TAGS[key][1]}</span>`; }
function sayHtml(turn) { const t = turn.text.replace(/R\$ /g, 'R$ ').replace('|', '<br>'); return `${tagHtml(turn.kind)}<span class="hc-tip__txt">${turn.kind === 'chat' ? `“${t}”` : t}</span>`; }
function resultHtml(key, cents) { return `${tagHtml(key)}<span class="hc-tip__val">${brl(cents)}</span>`; }
