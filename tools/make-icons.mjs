// Genera los PNG de los iconos a partir de icons/icon.svg. Uso: node tools/make-icons.mjs
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const root = new URL('../', import.meta.url);
const svg = readFileSync(new URL('icons/icon.svg', root), 'utf8');
const maskable = svg.replace('rx="112"', 'rx="0"');
const jobs = [
  ['icons/icon-192.png', 192, svg],
  ['icons/icon-512.png', 512, svg],
  ['icons/icon-maskable-512.png', 512, maskable],
  ['icons/apple-touch-icon.png', 180, maskable],
];
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [file, size, src] of jobs) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${src.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  await page.screenshot({ path: new URL(file, root).pathname, omitBackground: true });
  console.log('ok', file);
}
await browser.close();
