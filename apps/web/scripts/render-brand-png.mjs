#!/usr/bin/env node
/*
  Marca Dole Leilão: gera os PNGs que não podem ser SVG (e-mail, logo da organização para o Google, ícone do iPhone)
  a partir das logos de public/brand/, rasterizadas no Chrome do sistema (headless, via CDP), sem pacotes.

  Uso: node scripts/render-brand-png.mjs        (depois de scripts/build-brand.mjs)
*/
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BRAND = path.join(WEB, 'public/brand');
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

// [saída, svg, largura, altura, fundo (null = transparente), respiro em % do menor lado]
const JOBS = [
  [path.join(BRAND, 'dole-leilao-email.png'), 'dole-leilao-horizontal.svg', 369, 120, null, 0],
  [path.join(BRAND, 'dole-leilao-512.png'), 'dole-leilao-vertical.svg', 512, 512, '#ffffff', 12],
  [path.join(WEB, 'src/app/apple-icon.png'), 'dole-leilao-simbolo.svg', 180, 180, '#faf9f6', 18],
  [path.join(BRAND, 'dole-leilao-apple-icon.png'), 'dole-leilao-simbolo.svg', 180, 180, '#faf9f6', 18],
];

const port = 9600 + Math.floor(Math.random() * 90);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-'));
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, '--no-first-run', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ws;
for (let i = 0; i < 60 && !ws; i++) {
  try { const t = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const p = t.find((x) => x.type === 'page'); if (p) ws = new WebSocket(p.webSocketDebuggerUrl); } catch { /* o Chrome ainda está abrindo */ }
  if (!ws) await sleep(200);
}
if (!ws) throw new Error('o Chrome não abriu');
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const events = [];
ws.addEventListener('message', (e) => { const m = JSON.parse(e.data); if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); } else events.forEach((f) => f(m)); });
const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
await send('Page.enable');

try {
  for (const [out, svg, w, h, bg, pad] of JOBS) {
    const data = `data:image/svg+xml;base64,${fs.readFileSync(path.join(BRAND, svg)).toString('base64')}`;
    const p = Math.round((Math.min(w, h) * pad) / 100);
    const html = `<!doctype html><html><body style="margin:0;width:${w}px;height:${h}px;background:${bg || 'transparent'};display:grid;place-items:center">`
      + `<img src="${data}" style="display:block;max-width:${w - 2 * p}px;max-height:${h - 2 * p}px;width:100%;height:100%;object-fit:contain"></body></html>`;
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await send('Emulation.setDefaultBackgroundColorOverride', bg ? {} : { color: { r: 0, g: 0, b: 0, a: 0 } });
    const loaded = new Promise((r) => events.push((m) => m.method === 'Page.loadEventFired' && r()));
    await send('Page.navigate', { url: `data:text/html;base64,${Buffer.from(html).toString('base64')}` });
    await loaded; await sleep(150);
    const shot = await send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: w, height: h, scale: 1 }, captureBeyondViewport: false });
    fs.writeFileSync(out, Buffer.from(shot.result.data, 'base64'));
    console.log(`${path.relative(WEB, out).padEnd(44)} ${w}x${h} ${(fs.statSync(out).size / 1024).toFixed(1)} KB`);
  }
} finally {
  ws.close(); chrome.kill('SIGKILL'); fs.rmSync(prof, { recursive: true, force: true });
}
