// Prueba en un navegador real con pantalla de móvil. Uso: node tests/e2e.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SHOTS = process.env.SHOTS ?? path.join(ROOT, '.superpowers', 'shots');
const PORT = 8137;
const BASE = `http://localhost:${PORT}/`;
mkdirSync(SHOTS, { recursive: true });

const server = spawn('python3', ['-m', 'http.server', String(PORT), '--bind', '127.0.0.1'], { cwd: ROOT, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 700));

let failures = 0;
const results = [];
async function check(name, fn) {
  try { await fn(); results.push(`PASS ${name}`); } catch (e) { failures++; results.push(`FAIL ${name}: ${e.message.split('\n')[0]}`); }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, timezoneId: 'Europe/Madrid', locale: 'es-ES', serviceWorkers: 'block' });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.clock.install({ time: new Date('2026-11-30T09:00:00+01:00') });

let taps = 0;
const tap = async (sel) => { taps++; await page.locator(sel).first().click(); };
const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });

await page.goto(BASE);

await check('la bienvenida pide el peso de partida', async () => {
  await page.locator('input[name="peso"]').fill('125');
  await page.locator('input[name="cintura"]').fill('110');
  await page.locator('input[name="cadera"]').fill('135');
  await shot('00-bienvenida');
  await page.locator('#ob button[type="submit"]').click();
  await page.locator('.habit').first().waitFor();
});

await check('Hoy muestra el lunes 30 nov con 6 hábitos', async () => {
  assert((await page.locator('h1').textContent()) === 'lunes 30 nov', 'título');
  assert((await page.locator('.habit').count()) === 6, 'seis hábitos');
  assert((await page.locator('.ring-center strong').textContent()) === '0/6', 'anillo 0/6');
  await shot('01-hoy-vacio');
});

await check('marcar el lunes entero lleva 10 toques o menos', async () => {
  taps = 0;
  await tap('[data-habit="menu"]');
  await tap('[data-habit="agua"]');
  await tap('[data-habit="sueno"]');
  await tap('.sheet [data-h="7.5"]');
  await tap('[data-habit="entreno"]');
  await tap('.sheet [data-quick]');
  await tap('[data-habit="tupper"]');
  await tap('[data-habit="peso"]');
  await page.locator('#w-in').fill('124,6');
  await tap('.sheet [data-save]');
  await page.waitForTimeout(400);
  assert((await page.locator('.ring-center strong').textContent()) === '6/6', 'anillo 6/6');
  assert(taps <= 10, `toques: ${taps}`);
  assert(/Día completo/.test(await page.locator('.ring-center').textContent()), 'día completo');
  assert((await page.locator('.streak .num').textContent()) === '1', 'racha 1');
  await shot('02-hoy-completo');
});

await check('los datos siguen al recargar', async () => {
  await page.reload();
  await page.locator('.habit').first().waitFor();
  assert((await page.locator('.ring-center strong').textContent()) === '6/6', 'anillo tras recargar');
  assert(/124,6 kg/.test(await page.locator('[data-habit="peso"]').textContent()), 'peso tras recargar');
});

await check('sin errores en la consola', async () => {
  assert(!errors.length, errors.join(' | '));
});

await browser.close();
server.kill();
writeFileSync(path.join(SHOTS, 'results.txt'), results.join('\n'));
console.log(results.join('\n'));
console.log(failures ? `\n${failures} FAILED` : '\nALL PASS');
process.exit(failures ? 1 : 0);
