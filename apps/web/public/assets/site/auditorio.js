/*
  Dole Leilão, site institucional: a seção do auditório (#auditorio).
  Uma réplica da tela real de quem dá lance (auditorium.tsx), no computador e no celular, contando um item do
  pregão até a arrematação: lances de outras pessoas, "Você" dá lance pelo celular, é superado, liga o lance
  automático (cobre com o mínimo e prorroga +15 s), chat, "Dole 1, 2, 3" (closing-call.tsx) e a janela
  "Você é o ganhador!" com o confete de lib/celebration.ts (mesmas cores, física e duração), só dentro das telas.

  Como em components/login/story.ts, tudo sai do tempo `t` do ciclo: o mesmo `t` desenha sempre o mesmo quadro.
  O cronômetro da demonstração anda 1,67x (um segundo = 600 ms), para o ciclo caber em 20 s com a prorrogação de 15 s;
  as chamadas "Dole" duram 1 s cada, como no produto.
  Pausa: botão do kit (.loop-pause), fora da tela e com a aba oculta. "Reduzir movimento": o quadro do ganhador, parado.
  Testes: ?aud=bid|outbid|call|winner congela o quadro desse momento.
*/
const root = document.querySelector('[data-au-root]');
if (root) init(root);

function init(root) {
  const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const money = (cents) => brl.format(cents / 100);
  const plain = (cents) => money(cents).replace(/^R\$\s?/, '');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

  /* ---------- roteiro ---------- */
  const ME = 'me';
  const STORE = 'Casa do Relógio';
  const ITEM = 'Relógio de pulso bicolor';
  const TICK = 600;                 // um segundo do cronômetro, na demonstração
  const START_S = 20;               // o item começa o roteiro com 00:20
  const EXT_WINDOW_S = 15;          // lance nos últimos 15 s...
  const EXT_BY_S = 15;              // ...leva o tempo para 15 s (specs/03-dominio.md, prorrogação)
  const INC = 5_000;
  const AUTO_MAX = 300_000;
  const CALL_STEP = 1_000;          // closing-call.tsx: CALL_STEP_MS
  const RESULT_HOLD = 3_000;        // closing-call.tsx: RESULT_HOLD_MS
  const WIN_HOLD = 3_600;           // a janela do ganhador fica na tela antes de recomeçar
  const BIDS_BEFORE = 11;
  const TAP_MS = 450;

  // lances que já estavam lá (do mais novo para o mais antigo)
  const BEFORE = [
    { id: 'b11', who: 'joao.r', cents: 230_000, at: '20:41:12' },
    { id: 'b10', who: 'ana.souza', cents: 225_000, at: '20:41:05' },
    { id: 'b9', who: 'carla.m', cents: 220_000, at: '20:40:58', auto: true },
    { id: 'b8', who: 'joao.r', cents: 215_000, at: '20:40:51' },
    { id: 'b7', who: 'marina.s', cents: 210_000, at: '20:40:44' },
  ];
  const BIDS = [
    { t: 700, id: 'b12', who: 'carla.m', cents: 235_000, at: '20:41:19' },
    { t: 2_400, id: 'b13', who: ME, cents: 240_000, at: '20:41:22' },
    { t: 4_000, id: 'b14', who: 'marina.s', cents: 245_000, at: '20:41:25' },
    { t: 6_200, id: 'b15', who: ME, cents: 250_000, at: '20:41:29', auto: true },
  ];
  const CHAT = [
    { t: -4, who: 'carla.m', text: 'Boa noite, pessoal!', at: '20:39' },
    { t: -3, who: 'joao.r', text: 'Esse bicolor é lindo demais', at: '20:40' },
    { t: -2, staff: true, text: 'Mínimo agora: R$ 2.350,00. Quem dá mais?', at: '20:41' },
    { t: -1, who: 'marina.s', text: 'Funciona certinho?', at: '20:41' },
    { t: 1_400, who: 'ana.souza', text: 'Eu quero esse!', at: '20:41' },
    { t: 3_200, staff: true, text: 'Peça revisada, com caixa.', at: '20:41' },
    { t: 7_000, who: 'joao.r', text: 'Só produto bom e barato no leilão', at: '20:41' },
    { t: 8_800, who: 'marina.s', text: 'Esse eu deixo passar', at: '20:41' },
    { t: 10_600, staff: true, text: 'Vai encerrar! Última chance.', at: '20:41' },
  ];
  const TAP_BID = 2_000;            // toque em "Dar lance" no celular; o lance chega 400 ms depois
  const TAP_AUTO = 4_900;           // toque em "Automático"
  const SHEET_OPEN = 5_050;
  const TYPE_AT = 5_250;            // digita 300000 (a máscara vai formando 3.000,00)
  const TYPE_STEP = 90;
  const TAP_GO = 5_850;             // "Ativar"
  const SHEET_CLOSE = 6_100;
  const TOAST_FROM = 6_100;         // auditorium.tsx: o aviso some em 5 s
  const TOAST_TO = TOAST_FROM + 5_000;

  // o fim do item, lance a lance (prorrogação)
  const ENDS = [{ t: 0, endsAt: START_S * TICK, ext: 0 }];
  for (const b of BIDS) {
    const cur = ENDS[ENDS.length - 1];
    if (cur.endsAt - b.t < EXT_WINDOW_S * TICK) ENDS.push({ t: b.t, endsAt: b.t + EXT_BY_S * TICK, ext: cur.ext + 1 });
  }
  const END_AT = ENDS[ENDS.length - 1].endsAt;
  const CALL_AT = END_AT - 3 * TICK;        // as chamadas começam 3 s antes do fim (CALL_LEAD_MS)
  const SOLD_AT = CALL_AT + 3 * CALL_STEP;  // e o vencedor aparece depois do "Dole 3"
  const LOOP = SOLD_AT + WIN_HOLD;
  const DIM_MS = 280;

  function frameAt(t) {
    const news = BIDS.filter((b) => b.t <= t);
    const list = news.slice().reverse().concat(BEFORE);
    const top = list[0];
    const sold = t >= SOLD_AT;
    const closing = t >= CALL_AT && !sold;
    let end = ENDS[0];
    for (const e of ENDS) if (e.t <= t) end = e;
    const secs = sold ? 0 : closing ? 3 - Math.floor((t - CALL_AT) / CALL_STEP) : Math.max(0, Math.ceil((end.endsAt - t) / TICK));
    const mine = top.who === ME;
    const typed = t >= TYPE_AT ? Math.min(6, Math.floor((t - TYPE_AT) / TYPE_STEP) + 1) : 0;
    return {
      bids: list.slice(0, 5),
      count: BIDS_BEFORE + news.length,
      price: top.cents,
      next: top.cents + INC,
      leader: top.who,
      mine,
      pill: mine ? (sold ? 'won' : 'win') : news.some((b) => b.who === ME) ? 'out' : '',
      secs,
      urgent: !sold && secs < 15,
      ext: end.ext,
      extOn: end.ext > 0 && t - end.t < 1_600,
      sold,
      call: closing ? Math.min(3, Math.floor((t - CALL_AT) / CALL_STEP) + 1) : 0,
      result: sold && t < SOLD_AT + RESULT_HOLD,
      tapBid: t >= TAP_BID && t < TAP_BID + TAP_MS,
      tapAuto: t >= TAP_AUTO && t < TAP_AUTO + TAP_MS,
      tapGo: t >= TAP_GO && t < TAP_GO + TAP_MS,
      sheet: t >= SHEET_OPEN && t < SHEET_CLOSE ? (typed ? plain(Number('300000'.slice(0, typed))) : '') : null,
      auto: t >= SHEET_CLOSE,
      toast: t >= TOAST_FROM && t < TOAST_TO ? `Lance automático de até ${money(AUTO_MAX)} ativo.` : '',
      chat: CHAT.filter((m) => m.t <= t),
    };
  }

  /* ---------- telas ---------- */
  const els = {};
  const q = (k) => (els[k] ??= [...root.querySelectorAll(`[data-au="${k}"]`)]);
  const devices = [...root.querySelectorAll('[data-au-view]')].map((view) => ({
    view,
    page: view.querySelector('.au-page'),
    canvas: view.querySelector('[data-au-fx]'),
    fx: null,
  }));

  function fit() {
    for (const d of devices) {
      const w = d.view.clientWidth;
      const h = d.view.clientHeight;
      if (!w || !h) continue;
      d.nw = Number(getComputedStyle(d.view).getPropertyValue('--nw')) || 1360;
      d.k = w / d.nw;
      d.nh = h / d.k;
      d.view.style.setProperty('--k', d.k.toFixed(5));
      d.view.style.setProperty('--nh', `${d.nh.toFixed(2)}px`);
    }
  }
  // o chat fica no alto enquanto cabe; quando enche, a mensagem mais nova encosta embaixo (como a lista que rola)
  function anchorChat() {
    for (const ol of q('chat')) ol.classList.toggle('is-full', ol.offsetHeight > ol.parentElement.clientHeight);
  }

  fit();
  const ro = new ResizeObserver(() => { fit(); anchorChat(); });
  devices.forEach((d) => ro.observe(d.view));

  const restart = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const ZAP = '<svg aria-hidden="true"><use href="#au-zap"/></svg>';
  const GAVEL = '<svg aria-hidden="true"><use href="#au-gavel"/></svg>';
  const nick = (who) => (who === ME ? 'Você' : who);

  let prev = null;

  function render(f, animate) {
    const p = prev ?? {};
    const first = !prev;

    if (first || p.price !== f.price) for (const el of q('price')) { el.textContent = money(f.price); if (animate) restart(el, 'is-roll'); }
    if (first || p.price !== f.price || p.sold !== f.sold || p.count !== f.count) {
      const who = f.mine ? 'você' : f.leader;
      const html = `${f.sold ? 'Arrematado por ' : 'por '}<strong>${esc(who)}</strong> · <span class="au-num">${f.count} lances</span>`;
      for (const el of q('by')) el.innerHTML = html;
      for (const el of q('total')) el.textContent = `${f.count} no total`;
    }
    if (first || p.sold !== f.sold) {
      for (const el of q('timeLabel')) el.textContent = f.sold ? 'Encerrado' : 'Tempo';
      for (const el of q('priceLabel')) el.textContent = f.sold ? 'Resultado' : 'Lance atual';
      for (const el of q('badge')) { el.textContent = f.sold ? 'Arrematado' : 'Em pregão'; el.classList.toggle('is-sold', f.sold); }
      for (const el of q('bidPanel')) el.hidden = f.sold;
    }
    if (first || p.secs !== f.secs || p.urgent !== f.urgent) {
      const text = `00:${String(f.secs).padStart(2, '0')}`;
      for (const el of q('clock')) { el.textContent = text; el.parentElement.classList.toggle('is-urgent', f.urgent); }
    }
    if (first || p.ext !== f.ext || p.extOn !== f.extOn) {
      for (const el of q('ext')) {
        el.textContent = `+${EXT_BY_S} s`;
        if (f.extOn && (p.ext !== f.ext || !p.extOn)) { el.classList.remove('is-off'); if (animate) restart(el, 'is-on'); else el.classList.add('is-on'); }
        else if (!f.extOn) { el.classList.remove('is-on'); el.classList.toggle('is-off', !first); }
      }
    }
    if (first || p.pill !== f.pill) {
      const label = { win: 'Você está ganhando', out: 'Você foi superado', won: 'Você arrematou!' }[f.pill] ?? '';
      for (const el of q('pill')) {
        el.hidden = !label;
        el.classList.toggle('is-out', f.pill === 'out');
        el.innerHTML = label ? `<span${animate ? ' class="is-roll"' : ''}>${label}</span>` : '';
      }
      for (const el of q('card')) { el.classList.toggle('is-win', f.pill === 'win' || f.pill === 'won'); el.classList.toggle('is-out', f.pill === 'out'); }
    }
    if (first || p.mine !== f.mine || p.next !== f.next) {
      const html = f.mine ? 'Você está na frente' : `Dar lance <span class="au-num">${money(f.next)}</span>`;
      for (const el of q('bidText')) el.innerHTML = html;
      for (const el of q('bidBtn')) el.classList.toggle('is-off', f.mine);
      for (const el of q('free')) el.classList.toggle('is-off', f.mine);
      for (const el of q('sugg')) {
        el.hidden = f.mine;
        el.innerHTML = f.mine ? '' : [f.price + 2 * INC, f.price + 5 * INC].map((c) => `<span class="au-btn au-btn--out au-num">${money(c)}</span>`).join('');
      }
    }
    if (first || p.auto !== f.auto) {
      for (const el of q('autoBtn')) el.classList.toggle('is-on', f.auto);
      for (const el of q('autoText')) el.innerHTML = f.auto ? `Até <span class="au-num">${money(AUTO_MAX)}</span>` : 'Automático';
    }
    tap('tapBid', 'bidBtn', f.tapBid, p.tapBid, animate);
    tap('tapAuto', 'autoBtn', f.tapAuto, p.tapAuto, animate);

    // últimos lances (computador): a linha nova entra por cima (dl-row-in)
    if (first || p.bids?.[0].id !== f.bids[0].id) {
      const html = f.bids.map((b, i) => `<li${i === 0 && animate && !first ? ' class="is-new"' : ''}><span class="au-hist__who">${esc(nick(b.who))}${b.auto ? ZAP : ''}</span><time>${b.at}</time><span class="au-hist__amt au-num">${money(b.cents)}</span></li>`).join('');
      for (const el of q('bids')) el.innerHTML = html;
    }

    // chat, destaque do leiloeiro (computador) e a última mensagem na barra do celular
    if (first || p.chat?.length !== f.chat.length) {
      const fresh = animate && !first;
      const rows = f.chat.slice(-9).map((m, i, all) => {
        const isNew = fresh && i === all.length - 1;
        const who = m.staff ? `<span class="au-staff">${GAVEL}Leiloeiro</span><span class="au-chat__nick">${STORE}</span>` : `<span class="au-chat__nick">${esc(nick(m.who))}</span>`;
        return `<li class="${m.staff ? 'is-staff' : ''}${isNew ? ' is-new' : ''}"><p>${who}<span class="au-muted">: </span>${esc(m.text)}<time class="au-time">${m.at}</time></p></li>`;
      }).join('');
      for (const el of q('chat')) el.innerHTML = rows;
      const staff = f.chat.filter((m) => m.staff).reverse();
      const hlNew = fresh && f.chat[f.chat.length - 1].staff;
      const hl = staff.map((m, i) => `<li${i === 0 && hlNew ? ' class="is-new"' : ''}><p>${esc(m.text)}<time class="au-time">${m.at}</time></p></li>`).join('');
      for (const el of q('hl')) el.innerHTML = hl;
      const last = f.chat[f.chat.length - 1];
      const dock = `<strong>${esc(last.staff ? STORE : nick(last.who))}:</strong> ${esc(last.text)}`;
      for (const el of q('dock')) el.innerHTML = dock;
      anchorChat();
    }

    renderTop(f, p, animate);
    renderSheet(f, p, animate);

    // "Você é o ganhador!" (auditorium.tsx), com o confete de celebration.ts
    if (first || p.sold !== f.sold) {
      for (const el of q('won')) {
        el.hidden = !f.sold;
        el.innerHTML = f.sold
          ? `<div class="au-won"><span class="au-won__cup"><svg aria-hidden="true"><use href="#au-trophy"/></svg></span><p class="au-won__h">Você é o ganhador!</p><p>Você arrematou <strong>${ITEM}</strong> por <strong class="au-num">${money(f.price)}</strong>. O leiloeiro vai entrar em contato.</p><span class="au-btn">Continuar no leilão</span><span class="au-won__link">Ver minhas arrematações</span></div>`
          : '';
      }
      if (f.sold && animate) devices.forEach((d) => fireConfetti(d));
      if (!f.sold) devices.forEach((d) => stopConfetti(d));
    }
    prev = f;
  }

  function tap(ring, button, on, was, animate) {
    if (on === was) return;
    for (const el of q(button)) el.classList.toggle('is-press', !!on);
    for (const el of q(ring)) { if (on && animate) restart(el, 'is-on'); else el.classList.remove('is-on'); }
  }

  // faixa do topo (closing-call.tsx e os avisos): a faixa entra uma vez; cada "Dole" e o vencedor entram com dl-call-in
  function renderTop(f, p, animate) {
    const showCall = f.call > 0 || f.result;
    for (const layer of q('top')) {
      let bar = layer.querySelector('.au-call');
      if (!showCall && bar) bar.remove();
      if (showCall) {
        if (!bar) {
          bar = document.createElement('div');
          bar.className = `au-call${animate ? ' au-call-in' : ''}`;
          bar.innerHTML = `<span class="au-call__ico">${GAVEL}</span><div class="au-call__body"></div>`;
          layer.prepend(bar);
        }
        const body = bar.querySelector('.au-call__body');
        const key = f.result ? 'r' : `c${f.call}`;
        if (body.dataset.key !== key) {
          body.dataset.key = key;
          bar.querySelector('.au-call__ico').classList.toggle('is-win', f.result);
          const cls = animate ? ' au-call-in' : '';
          body.innerHTML = f.result
            ? `<div class="au-call__res${cls}"><b>Vencedor</b><span><b>Você</b> · <b class="au-num">${money(f.price)}</b></span></div>`
            : `<p class="au-call__step au-num${cls}">Dole ${f.call}</p><span class="au-call__dots">${[1, 2, 3].map((n) => `<i${n <= f.call ? ' class="is-on"' : ''}></i>`).join('')}</span><p class="au-call__title">${ITEM}</p>`;
        }
      }
      let toast = layer.querySelector('.au-toast');
      if (!f.toast && toast) toast.remove();
      if (f.toast && !toast) {
        toast = document.createElement('div');
        toast.className = 'au-toast';
        if (!animate) toast.style.animation = 'none';
        toast.textContent = f.toast;
        layer.append(toast);
      }
    }
  }

  // o lance automático (AutoBidDialog): no celular sobe de baixo; no computador, no meio
  function renderSheet(f, p, animate) {
    if (f.sheet === p.sheet && f.tapGo === p.tapGo && prev) return;
    for (const dlg of q('autoDlg')) {
      if (f.sheet === null) { dlg.hidden = true; dlg.innerHTML = ''; continue; }
      if (dlg.hidden || !dlg.firstChild) {
        dlg.hidden = false;
        if (!animate) dlg.style.animation = 'none'; else dlg.style.animation = '';
        dlg.innerHTML = `<div class="au-sheet"${animate ? '' : ' style="animation:none"'}><p class="au-sheet__h">Lance automático</p><p>Diga até quanto você topa pagar. O sistema cobre os outros lances por você, de incremento em incremento (${money(INC)}), só até esse valor.</p><span class="au-sheet__field">Valor máximo (R$)<span class="au-sheet__input au-num"></span></span><div class="au-sheet__acts"><span class="au-btn au-btn--out">Voltar</span><span class="au-btn au-btn--go">Ativar<i class="au-tap"></i></span></div></div>`;
      }
      const input = dlg.querySelector('.au-sheet__input');
      input.textContent = f.sheet || plain(250_000);
      input.classList.toggle('au-muted', !f.sheet);
      const go = dlg.querySelector('.au-btn--go');
      go.classList.toggle('is-press', f.tapGo);
      if (f.tapGo && !p.tapGo && animate) restart(go.querySelector('.au-tap'), 'is-on');
    }
  }

  /* ---------- confete (lib/celebration.ts: fireConfetti), dentro de cada tela ---------- */
  function confettiColors(d) {
    const s = getComputedStyle(d.page);
    const color = (name, fallback) => s.getPropertyValue(name).trim() || fallback;
    // as mesmas do auditório: --store-primary, --store-accent, --state-winning e o dourado
    return [color('--s-primary', '#8A5A38'), color('--s-accent', '#B07A4F'), color('--st-win', '#1F7A4D'), '#F2C94C'];
  }

  function fireConfetti(d, rand = Math.random, upTo = 0) {
    if (reduced.matches || !d.canvas || !d.k) return;
    const ctx = d.canvas.getContext('2d');
    if (!ctx) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = d.nw;
    const height = d.nh;
    d.canvas.width = Math.round(width * d.k * ratio);
    d.canvas.height = Math.round(height * d.k * ratio);
    ctx.setTransform(d.k * ratio, 0, 0, d.k * ratio, 0, 0);
    const colors = confettiColors(d);
    const pieces = Array.from({ length: Math.min(160, Math.round(width / 3)) }, (_, i) => ({
      x: width / 2 + (rand() - 0.5) * width * 0.3,
      y: height * 0.35,
      vx: (rand() - 0.5) * 14,
      vy: -rand() * 14 - 6,
      size: 5 + rand() * 6,
      rotation: rand() * Math.PI,
      spin: (rand() - 0.5) * 0.3,
      color: colors[i % colors.length],
    }));
    d.fx = { ctx, pieces, width, height, elapsed: 0, acc: 0 };
    d.canvas.classList.add('is-on');
    if (upTo) stepConfetti(d, upTo);
    else drawConfetti(d);
  }

  // a física do produto anda um passo por quadro (60 por segundo); aqui, em passos fixos de 1/60 s
  function stepConfetti(d, dt) {
    const fx = d.fx;
    if (!fx) return;
    fx.elapsed += dt;
    fx.acc += dt;
    while (fx.acc >= 1000 / 60) {
      fx.acc -= 1000 / 60;
      for (const p of fx.pieces) {
        p.vy += 0.35;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rotation += p.spin;
      }
    }
    if (fx.elapsed >= 2_800) stopConfetti(d);
    else drawConfetti(d);
  }

  function drawConfetti(d) {
    const { ctx, pieces, width, height, elapsed } = d.fx;
    ctx.clearRect(0, 0, width, height);
    for (const p of pieces) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - elapsed / 2_800);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      ctx.restore();
    }
  }

  function stopConfetti(d) {
    if (!d.fx) return;
    d.fx.ctx.clearRect(0, 0, d.fx.width, d.fx.height);
    d.fx = null;
    d.canvas.classList.remove('is-on');
  }

  // aleatório com semente, para o quadro congelado (?aud=winner) sair sempre igual
  function seeded(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let r = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- o relógio do ciclo: pausa, fora da tela, aba oculta, reduzir movimento ---------- */
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const JUMPS = { bid: 2_900, outbid: 4_600, call: 14_700, winner: SOLD_AT + 600 };
  const jump = JUMPS[new URLSearchParams(location.search).get('aud')];
  const STILL = SOLD_AT + 1_000;    // o quadro de "reduzir movimento": o ganhador, com o vencedor na faixa
  const btn = root.querySelector('.au-pause');
  let t = 0;
  let running = false;
  let raf = 0;
  let last = 0;
  let inView = false;
  let userPaused = false;
  let dimmed = false;

  function still() {
    prev = null;
    devices.forEach(stopConfetti);
    if (reduced.matches) { t = STILL; render(frameAt(t), false); return; }
    if (jump !== undefined) {
      root.classList.add('is-static');
      t = jump;
      render(frameAt(t), false);
      if (t >= SOLD_AT) requestAnimationFrame(() => devices.forEach((d) => fireConfetti(d, seeded(7), t - SOLD_AT)));
      return;
    }
    render(frameAt(t), false);
  }

  function frame(now) {
    raf = 0;
    if (!running) return;
    const dt = last ? Math.min(64, now - last) : 0;
    last = now;
    t += dt;
    if (!dimmed && t >= LOOP - DIM_MS) { dimmed = true; root.classList.add('is-dim'); }
    if (t >= LOOP) {
      t = 0;
      prev = null;
      devices.forEach(stopConfetti);
      render(frameAt(0), false);
      dimmed = false;
      root.classList.remove('is-dim');
    } else {
      render(frameAt(t), true);
      devices.forEach((d) => d.fx && stepConfetti(d, dt));
    }
    raf = requestAnimationFrame(frame);
  }

  function sync() {
    const go = inView && !document.hidden && !userPaused && jump === undefined && !reduced.matches;
    root.classList.toggle('is-held', !go);
    if (go && !running) { running = true; last = 0; raf = requestAnimationFrame(frame); }
    else if (!go && running) { running = false; cancelAnimationFrame(raf); raf = 0; }
  }

  const ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4.25" y="3.25" width="2.75" height="9.5" rx="0.9"/><rect x="9" y="3.25" width="2.75" height="9.5" rx="0.9"/></svg>';
  const ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.25 3.7v8.6c0 .62.68 1 1.2.66l6.5-4.3c.47-.31.47-1 0-1.32l-6.5-4.3c-.52-.34-1.2.04-1.2.66Z"/></svg>';
  btn?.addEventListener('click', () => {
    userPaused = !userPaused;
    btn.setAttribute('aria-pressed', String(userPaused));
    btn.setAttribute('aria-label', userPaused ? 'Retomar animação' : 'Pausar animação');
    btn.classList.toggle('is-paused', userPaused);
    btn.innerHTML = userPaused ? ICON_PLAY : ICON_PAUSE;
    sync();
  });

  new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); }, { threshold: 0.2 }).observe(root);
  document.addEventListener('visibilitychange', sync);
  reduced.addEventListener('change', () => { t = 0; still(); sync(); });

  still();
  sync();
}
