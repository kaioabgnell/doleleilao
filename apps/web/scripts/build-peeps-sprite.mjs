#!/usr/bin/env node
/*
  Site institucional: gera a folha de sprites das pessoas do hero (public/assets/img/peeps/peeps-sprite.webp)
  a partir dos SVGs Open Peeps (CC0) em public/assets/img/peeps/peep-NN.svg. Uma imagem só no lugar de 17 SVGs
  (desempenho, 29/11/2026). Rasteriza no Chrome do sistema (headless, via CDP), sem pacotes.

  Uso (com o site servido em algum endereço local, ex.: npm run dev em :3000):
    node scripts/build-peeps-sprite.mjs http://localhost:3000 1.65 /tmp/peeps.png /tmp/peeps.json
    cwebp -q 80 -m 6 -alpha_q 90 /tmp/peeps.png -o public/assets/img/peeps/peeps-sprite.webp
  Se a lista de pessoas (IDS) ou a escala mudar, confira o mapa de recortes que o hero.js usa com o .json gerado.
*/
// Uso: node gen-sprite.mjs <origem http> <escala> <saida.png> <saida.json>
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const [origin, scaleArg, outPng, outJson] = process.argv.slice(2);
const SCALE = Number(scaleArg);
const IDS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 19];
const port = 9500 + Math.floor(Math.random() * 90);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'gs-'));
const chrome = spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 50; i++) {
  try { const t = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = t.find((x) => x.type === 'page'); if (p) { ws = new WebSocket(p.webSocketDebuggerUrl); break; } } catch {}
  await sleep(200);
}
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const ls = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else ls.forEach((l) => l(m)); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');
const loaded = new Promise((r) => ls.push((m) => m.method === 'Page.loadEventFired' && r()));
await send('Page.navigate', { url: `${origin}/assets/img/peeps/peep-02.svg` });
await loaded;
const r = await send('Runtime.evaluate', { awaitPromise: true, returnByValue: true, expression: `(async () => {
  const S = ${SCALE}, ids = ${JSON.stringify(IDS)}, bw = Math.round(240 * S), bh = Math.round(324 * S);
  const cells = [];
  for (const n of ids) {
    const im = new Image(); im.src = '/assets/img/peeps/peep-' + String(n).padStart(2, '0') + '.svg'; await im.decode();
    const c = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas'); c.width = bw; c.height = bh; const g = c.getContext('2d'); g.drawImage(im, 0, 0, bw, bh);
    const d = g.getImageData(0, 0, bw, bh).data; let x0 = bw, y0 = bh, x1 = 0, y1 = 0;
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) if (d[(y * bw + x) * 4 + 3] > 2) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    x0 = Math.max(0, x0 - 1); y0 = Math.max(0, y0 - 1); x1 = Math.min(bw - 1, x1 + 1); y1 = Math.min(bh - 1, y1 + 1);
    cells.push({ n, c, x0, y0, w: x1 - x0 + 1, h: y1 - y0 + 1 });
  }
  // empacota em linhas de até ~2048 px
  const MAXW = 2048; let x = 0, y = 0, rowH = 0, W = 0;
  for (const k of cells) { if (x + k.w > MAXW) { x = 0; y += rowH + 2; rowH = 0; } k.sx = x; k.sy = y; x += k.w + 2; rowH = Math.max(rowH, k.h); W = Math.max(W, x); }
  const H = y + rowH;
  const sheet = document.createElementNS('http://www.w3.org/1999/xhtml', 'canvas'); sheet.width = W; sheet.height = H; const sg = sheet.getContext('2d');
  for (const k of cells) sg.drawImage(k.c, k.x0, k.y0, k.w, k.h, k.sx, k.sy, k.w, k.h);
  return { W, H, box: [bw, bh], png: sheet.toDataURL('image/png'), webp: sheet.toDataURL('image/webp', 0.8),
    map: cells.map((k) => [k.n, k.sx, k.sy, k.w, k.h, k.x0, k.y0]) };
})()` });
const v = r.result.result.value;
if (!v) { console.log(JSON.stringify(r).slice(0, 800)); process.exit(1); }
fs.writeFileSync(outPng, Buffer.from(v.png.split(',')[1], 'base64'));
fs.writeFileSync(outPng.replace(/\.png$/, '-chrome.webp'), Buffer.from(v.webp.split(',')[1], 'base64'));
fs.writeFileSync(outJson, JSON.stringify({ W: v.W, H: v.H, box: v.box, map: v.map }));
console.log(JSON.stringify({ W: v.W, H: v.H, box: v.box, cells: v.map.length, area: v.map.reduce((p, m) => p + m[3] * m[4], 0) }));
ws.close(); chrome.kill('SIGKILL'); fs.rmSync(prof, { recursive: true, force: true });
process.exit(0);
