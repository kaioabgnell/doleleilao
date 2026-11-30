#!/usr/bin/env node
/*
  Marca Dole Leilão: copia as logos oficiais (refs/logo-provisoria/dole-leilao-*.svg, entregues em 30/11/2026)
  para apps/web/public/brand/, prontas para a web, e deriva duas variações sem redesenhar nada:
    - dole-leilao-simbolo.svg: só o "D" com as setas (recortado da horizontal), para favicon, ícone e menu recolhido;
    - dole-leilao-horizontal-negativo-sem-fundo.svg: a negativa sem o retângulo de fundo, para faixas escuras.
  Nas cópias sai o bloco <metadata> (o manifesto C2PA, ~7 KB por arquivo); o desenho fica idêntico. Os originais
  em refs/ não mudam.

  Uso: node scripts/build-brand.mjs   (rode de novo se o designer trocar algum arquivo em refs/logo-provisoria)
*/
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.resolve(WEB, '../../refs/logo-provisoria');
const OUT = path.join(WEB, 'public/brand');
const NAMES = ['horizontal', 'horizontal-negativo', 'vertical', 'linha', 'logotipo'];

const clean = (svg) => svg
  .replace(/<metadata>[\s\S]*?<\/metadata>/g, '')
  .replace(/\s+xmlns:c2pa="[^"]*"/g, '')
  .replace(/\n\s*/g, '\n')
  .trim() + '\n';

fs.mkdirSync(OUT, { recursive: true });
const files = {};
for (const n of NAMES) {
  const src = path.join(SRC, `dole-leilao-${n}.svg`);
  if (!fs.existsSync(src)) throw new Error(`faltou ${src}`);
  files[n] = clean(fs.readFileSync(src, 'utf8'));
  fs.writeFileSync(path.join(OUT, `dole-leilao-${n}.svg`), files[n]);
}

// negativa sem o retângulo de fundo (o creme e o cobre claro sobre o fundo da própria página)
const noBg = files['horizontal-negativo'].replace(/<rect x="[^"]*" y="[^"]*" width="[^"]*" height="[^"]*" fill="#1C1410"\/>/, '');
if (noBg === files['horizontal-negativo']) throw new Error('não achei o retângulo de fundo da negativa');
fs.writeFileSync(path.join(OUT, 'dole-leilao-horizontal-negativo-sem-fundo.svg'), noBg);

// símbolo: o conteúdo do primeiro grupo da horizontal (o "D" desenhado no espaço 180..340 x 112..272),
// sem a escala que o posiciona ao lado do nome, com ids próprios
const h = files.horizontal;
const open = h.indexOf('<g transform="translate(0,');
const start = h.indexOf('>', open) + 1;
const end = h.indexOf('</g>\n</g><g transform="translate(231.12,0)">');
if (open < 0 || end < 0) throw new Error('estrutura da horizontal mudou: confira o recorte do símbolo');
const inner = h.slice(start, end + '</g>'.length).replace(/\b(gsa|csa|msa)\b/g, (id) => `${id}-simbolo`);
const symbol = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="185 119 146 146" role="img" aria-label="Dole Leilão">\n${inner}\n</svg>\n`;
fs.writeFileSync(path.join(OUT, 'dole-leilao-simbolo.svg'), symbol);

for (const f of fs.readdirSync(OUT).filter((x) => x.startsWith('dole-leilao-')).sort())
  console.log(`${f.padEnd(48)} ${(fs.statSync(path.join(OUT, f)).size / 1024).toFixed(1)} KB`);
