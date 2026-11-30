/*
  Dole Leilão, site institucional: "Seu primeiro leilão em 3 passos" (#passos), o sanduíche.
  - Um passo escolhido (clique, Enter ou Espaço) troca a foto fatiada: cada faixa troca de foto uma depois da
    outra, de cima para baixo (70 ms entre elas, 600 ms cada, ease-out). A foto nova entra por um corte
    (clip-path) que corre da direita para a esquerda, deslizando um pouco; a antiga sai para a esquerda.
    Só clip-path e transform: nada gira, nada em 3D.
  - O passo ativo avança sozinho a cada 4 s no computador, enquanto a seção está na tela e a aba à vista.
    Para com o ponteiro ou o foco nos passos (volta quando saem) e para de vez quando o visitante escolhe um
    passo: aí manda o visitante. O botão de pausa do kit (.loop-pause) para e retoma.
  - Reduzir movimento: sem avanço e sem animação; todas as descrições à vista (CSS); a troca é instantânea.
  - As fotos dos passos 2 e 3 só carregam quando a seção chega perto da tela.
*/
const DWELL = 4000;     // um passo na tela
const DUR = 600;        // cada faixa
const STAGGER = 70;     // entre uma faixa e a seguinte
const EASE = 'cubic-bezier(.22, 1, .36, 1)';
const ICON_PAUSE = '<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4.25" y="3.25" width="2.75" height="9.5" rx="0.9"/><rect x="9" y="3.25" width="2.75" height="9.5" rx="0.9"/></svg>';
const ICON_PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M5.25 3.7v8.6c0 .62.68 1 1.2.66l6.5-4.3c.47-.31.47-1 0-1.32l-6.5-4.3c-.52-.34-1.2.04-1.2.66Z"/></svg>';

const section = document.getElementById('passos');
const pf = section && section.querySelector('[data-pf]');
if (pf) setup();

function setup() {
  const steps = [...pf.querySelectorAll('.pf__step')];
  const buttons = steps.map((s) => s.querySelector('.pf__btn'));
  const list = pf.querySelector('.pf__steps');
  const stage = pf.querySelector('.pf__stage');
  const pauseBtn = pf.querySelector('.loop-pause');
  const bands = [...stage.querySelectorAll('.pf__band')].map((el) => ({ el, layers: [...el.querySelectorAll('.pf__layer')], anims: [], token: 0 }));
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  const desk = matchMedia('(min-width: 1024px)');

  let cur = Math.max(0, steps.findIndex((s) => s.classList.contains('is-on')));
  let paused = false;     // o visitante assumiu (escolheu um passo ou apertou a pausa)
  let hover = false;      // ponteiro sobre os passos
  let focus = false;      // foco num passo
  let onScreen = false;   // a seção na tela
  let timer = 0;

  /* ---------- as fotos dos passos 2 e 3 carregam perto da tela ---------- */
  const load = () => section.querySelectorAll('img[data-srcset]').forEach((img) => {
    img.srcset = img.dataset.srcset; img.src = img.dataset.src;
    img.removeAttribute('data-srcset'); img.removeAttribute('data-src');
  });
  const near = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { load(); near.disconnect(); } }, { rootMargin: '100% 0px' });
  near.observe(section);

  /* ---------- a troca ---------- */
  const settle = (b, to) => {
    b.token++;
    b.anims.forEach((a) => a.cancel());
    b.anims = [];
    b.layers.forEach((l, k) => { l.classList.toggle('is-on', k === to); l.classList.remove('is-top'); });
  };
  const swap = (from, to, animate) => bands.forEach((b, n) => {
    settle(b, from);                                       // uma troca ainda no meio termina na hora
    if (!animate) { settle(b, to); return; }
    const token = b.token;
    const next = b.layers[to], prev = b.layers[from];
    next.classList.add('is-on', 'is-top');
    const o = { duration: DUR, delay: n * STAGGER, easing: EASE, fill: 'both' };
    const wipe = next.animate([{ clipPath: 'inset(0 0 0 100%)' }, { clipPath: 'inset(0 0 0 0)' }], o);
    b.anims = [
      wipe,
      next.firstElementChild.animate([{ transform: 'translateX(7%)' }, { transform: 'translateX(0)' }], o),
      prev.firstElementChild.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-5%)' }], o),
    ];
    wipe.finished.then(() => { if (b.token === token) settle(b, to); }, () => {});
  });
  // a foto nova decodificada antes de entrar (no máximo 300 ms de espera)
  const ready = (i) => {
    const img = bands[0].layers[i].firstElementChild;
    if (!img.getAttribute('src')) load();
    const wait = img.decode ? img.decode().catch(() => {}) : Promise.resolve();
    return Promise.race([wait, new Promise((r) => setTimeout(r, 300))]);
  };
  let pending = 0;
  let shown = cur;        // a foto que está nas faixas (ou entrando nelas)
  const go = async (i, animate) => {
    if (i === cur) return;
    cur = i;
    steps.forEach((s, k) => s.classList.toggle('is-on', k === i));
    buttons.forEach((btn, k) => { if (k === i) btn.setAttribute('aria-current', 'step'); else btn.removeAttribute('aria-current'); });
    stage.setAttribute('aria-label', steps[i].dataset.label);
    const run = ++pending;
    const moving = animate && !reduce.matches;
    if (moving) await ready(i);
    if (run !== pending) return;                           // outra troca chegou antes: ela troca as faixas
    const from = shown;
    shown = i;
    if (from !== i) swap(from, i, moving);
  };

  /* ---------- o avanço automático ---------- */
  const canRun = () => desk.matches && !reduce.matches && !paused && !hover && !focus && onScreen && !document.hidden;
  const tick = () => { timer = 0; go((cur + 1) % steps.length, true); update(); };
  const update = () => {
    const ok = canRun();
    if (ok && !timer) timer = setTimeout(tick, DWELL);
    else if (!ok && timer) { clearTimeout(timer); timer = 0; }
  };
  const showPause = () => {
    if (!pauseBtn) return;
    const label = paused ? 'Retomar animação' : 'Pausar animação';
    pauseBtn.innerHTML = paused ? ICON_PLAY : ICON_PAUSE;
    pauseBtn.setAttribute('aria-label', label);
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.title = label;
    pauseBtn.classList.toggle('is-paused', paused);
  };
  const motion = () => { pf.classList.toggle('is-motion', !reduce.matches); update(); };

  buttons.forEach((btn, i) => btn.addEventListener('click', () => {
    paused = true; showPause();                            // o visitante assume: o avanço para
    go(i, true); update();
  }));
  if (pauseBtn) pauseBtn.addEventListener('click', () => { paused = !paused; showPause(); update(); });
  list.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') { hover = true; update(); } });
  list.addEventListener('pointerleave', () => { hover = false; update(); });
  list.addEventListener('focusin', () => { focus = true; update(); });
  list.addEventListener('focusout', (e) => { if (!list.contains(e.relatedTarget)) { focus = false; update(); } });
  new IntersectionObserver(([e]) => { onScreen = e.isIntersecting && e.intersectionRatio >= 0.35; update(); }, { threshold: [0, 0.35, 0.7] }).observe(stage);
  document.addEventListener('visibilitychange', update);
  reduce.addEventListener('change', motion);
  desk.addEventListener('change', update);

  pf.classList.add('is-live');
  showPause();
  motion();
}
