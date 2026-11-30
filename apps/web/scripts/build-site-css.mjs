#!/usr/bin/env node
/*
  Site institucional (public/index.html): junta o CSS da página num arquivo só, minificado, em
  public/assets/site.min.css, e atualiza o ?v= (hash do conteúdo) no <link> de index.html e credits.html.

  Por quê: 16 folhas de estilo separadas bloqueavam a primeira pintura (PageSpeed, "render-blocking"). Um pacote
  só, pequeno e com cache longo, carrega numa ida. Os arquivos de origem continuam onde estão (o kit da
  taste-skill em assets/, a página em assets/site/): edite-os e rode  npm run site:css  (o build também roda).

  A minificação é conservadora: tira comentários e espaços repetidos, e os espaços em volta de { } ; , fora de
  strings. Não mexe em + - * / (o calc() precisa deles) nem nos seletores.
*/
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const PUBLIC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../public');
const ASSETS = path.join(PUBLIC, 'assets');
const OUT = path.join(ASSETS, 'site.min.css');

// Na ordem em que a página carregava as folhas (a ordem decide a cascata).
const FILES = [
  'fonts/fonts.css',
  'system.css',
  'ui/cards.css',
  'motion/motion.css',
  'backgrounds/backgrounds.css',
  'layout/layout.css',
  'site/palette.css',
  'ui/base.css',
  'ui/notify/fragment.css',
  'ui/toggles/fragment.css',
  'ui/checklist/fragment.css',
  'ui/slider/fragment.css',
  'site/site.css',
  'site/hero.css',
  'site/auditorio.css',
  'site/passos-fatias.css',
];
const PAGES = ['index.html', 'credits.html'];

// url(relativo) de cada arquivo passa a valer a partir da pasta do pacote
function rebase(css, fromDir) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, u) => {
    if (/^(data:|#|%23|https?:|\/)/.test(u)) return m; // %23: referência interna de um SVG embutido
    const rel = path.relative(path.dirname(OUT), path.resolve(fromDir, u)).split(path.sep).join('/');
    return `url(${q}${rel}${q})`;
  });
}

function minify(css) {
  let out = '', i = 0, quote = null, space = false;
  while (i < css.length) {
    const c = css[i];
    if (quote) { out += c; if (c === '\\') { out += css[i + 1] ?? ''; i += 2; continue; } if (c === quote) quote = null; i++; continue; }
    if (c === '"' || c === "'") { if (space) { out += ' '; space = false; } quote = c; out += c; i++; continue; }
    if (c === '/' && css[i + 1] === '*') { const end = css.indexOf('*/', i + 2); i = end < 0 ? css.length : end + 2; continue; }
    if (/\s/.test(c)) { space = true; i++; continue; }
    if ('{};,'.includes(c)) { out = out.replace(/ $/, ''); out += c; space = false; i++; continue; }
    if (space) { if (out && !'{};,'.includes(out[out.length - 1])) out += ' '; space = false; }
    out += c; i++;
  }
  return out.replace(/;}/g, '}').trim();
}

const parts = FILES.map((f) => {
  const file = path.join(ASSETS, f);
  if (!fs.existsSync(file)) throw new Error(`faltou ${f}`);
  return `/* ${f} */\n` + rebase(fs.readFileSync(file, 'utf8'), path.dirname(file));
});
const css = minify(parts.join('\n')) + '\n';
fs.writeFileSync(OUT, css);
const hash = crypto.createHash('sha256').update(css).digest('hex').slice(0, 10);

for (const page of PAGES) {
  const file = path.join(PUBLIC, page);
  const html = fs.readFileSync(file, 'utf8');
  const next = html.replace(/assets\/site\.min\.css(\?v=[0-9a-f]*)?/g, `assets/site.min.css?v=${hash}`);
  if (next !== html) fs.writeFileSync(file, next);
}
const kb = (n) => (n / 1024).toFixed(1);
const before = FILES.reduce((s, f) => s + fs.statSync(path.join(ASSETS, f)).size, 0);
console.log(`site.min.css: ${FILES.length} arquivos, ${kb(before)} KB -> ${kb(css.length)} KB (v=${hash})`);
