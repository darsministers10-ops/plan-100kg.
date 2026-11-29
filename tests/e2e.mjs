// Prueba en un navegador real con pantalla de móvil. Uso: node tests/e2e.mjs
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildFixture } from './fixture.mjs';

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
  try { await fn(); results.push(`PASS ${name}`); } catch (e) {
    failures++;
    const where = (e.stack ?? '').split('\n').find((l) => l.includes('e2e.mjs')) ?? '';
    results.push(`FAIL ${name}: ${e.message.split('\n')[0]} ${where.trim()}`);
  }
}
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, timezoneId: 'Europe/Madrid', locale: 'es-ES', serviceWorkers: 'block' });
context.setDefaultTimeout(8000);
const page = await context.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.clock.install({ time: new Date('2026-11-30T09:00:00+01:00') });

let taps = 0;
const tap = async (sel) => { taps++; await page.locator(sel).first().click(); };
const shot = (name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: true });

await page.goto(BASE);

await check('volver a la app desde otra no borra lo que estás escribiendo', async () => {
  await page.locator('input[name="peso"]').fill('125');
  await page.locator('input[name="cintura"]').fill('110');
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  assert((await page.locator('input[name="peso"]').inputValue()) === '125', 'el peso escrito sigue ahí');
  assert((await page.locator('input[name="cintura"]').inputValue()) === '110', 'la cintura escrita sigue ahí');
});

await check('la bienvenida pide el peso de partida', async () => {
  await page.locator('input[name="peso"]').fill('125');
  await page.locator('input[name="cintura"]').fill('110');
  await page.locator('input[name="cadera"]').fill('135');
  await shot('00-bienvenida');
  await page.locator('#ob button[type="submit"]').click();
  await page.locator('.habit').first().waitFor();
});

await check('Hoy muestra el lunes 30 nov con 7 hábitos y la canción del día', async () => {
  assert((await page.locator('h1').textContent()) === 'lunes 30 nov', 'título');
  assert((await page.locator('.habit').count()) === 7, 'siete hábitos');
  assert((await page.locator('.ring-center strong').textContent()) === '0/7', 'anillo 0/7');
  assert((await page.locator('[data-habit="creatina"]').count()) === 1, 'creatina');
  assert((await page.locator('a[data-song]').getAttribute('href')).startsWith('https://open.spotify.com/search/'), 'canción en Spotify');
  await shot('01-hoy-vacio');
});

await check('marcar el lunes entero lleva 10 toques o menos', async () => {
  taps = 0;
  await tap('[data-habit="menu"]');
  await tap('[data-habit="agua"]');
  await tap('[data-habit="creatina"]');
  await tap('[data-habit="sueno"]');
  await tap('.sheet [data-h="7.5"]');
  await tap('[data-habit="entreno"]');
  await tap('.sheet [data-quick]');
  await tap('[data-habit="tupper"]');
  await tap('[data-habit="peso"]');
  await page.locator('#w-in').fill('124,6');
  await tap('.sheet [data-save]');
  await page.waitForTimeout(400);
  assert((await page.locator('.ring-center strong').textContent()) === '7/7', 'anillo 7/7');
  assert(taps <= 10, `toques: ${taps}`);
  assert(/Día completo/.test(await page.locator('.ring-center').textContent()), 'día completo');
  assert((await page.locator('.streak .num').textContent()) === '1', 'racha 1');
  await shot('02-hoy-completo');
});

await check('los datos siguen al recargar', async () => {
  await page.reload();
  await page.locator('.habit').first().waitFor();
  assert((await page.locator('.ring-center strong').textContent()) === '7/7', 'anillo tras recargar');
  assert(/124,6 kg/.test(await page.locator('[data-habit="peso"]').textContent()), 'peso tras recargar');
});

// Segundo escenario: 7 semanas de datos importados desde una copia.
const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true, timezoneId: 'Europe/Madrid', locale: 'es-ES', serviceWorkers: 'block' });
ctx2.setDefaultTimeout(8000);
const p2 = await ctx2.newPage();
p2.on('pageerror', (e) => errors.push(e.message));
p2.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await p2.clock.install({ time: new Date('2027-01-18T20:00:00+01:00') });
const fixturePath = path.join(SHOTS, 'fixture.json');
writeFileSync(fixturePath, JSON.stringify(buildFixture()));
await p2.goto(BASE);

await check('importar una copia desde la bienvenida', async () => {
  await p2.locator('[data-import]').setInputFiles(fixturePath);
  await p2.locator('.habit').first().waitFor();
  assert((await p2.locator('h1').textContent()) === 'lunes 18 ene', 'abre en Hoy');
});

await check('la tira de la semana no marca como futuros los días pasados', async () => {
  await p2.locator('[data-act="prev"]').click();
  assert((await p2.locator('h1').textContent()) === 'domingo 17 ene', 'día anterior');
  assert((await p2.locator('.week-strip .future').count()) === 0, 'ningún día futuro en una semana pasada');
  assert((await p2.locator('.week-strip button:disabled').count()) === 0, 'todos los días pasados se pueden abrir');
  await p2.locator('[data-act="today"]').click();
});

await check('el lunes Hoy ofrece el resumen de la semana anterior, con imagen para compartir', async () => {
  await p2.locator('[data-act="summary"]').click();
  const txt = await p2.locator('.sheet').textContent();
  assert(/Semana 7/.test(txt), 'semana 7');
  assert(/de 7 días cumplidos/.test(txt), 'días cumplidos');
  assert(/km/.test(txt), 'km corridos');
  await p2.screenshot({ path: path.join(SHOTS, '08-resumen.png') });
  const [dl] = await Promise.all([p2.waitForEvent('download'), p2.locator('.sheet [data-share-img]').click()]);
  assert(dl.suggestedFilename() === 'plan-100kg-semana-7.png', dl.suggestedFilename());
  await p2.locator('.sheet [data-close]').first().click();
});

await check('Progreso: semáforo, gráfica, calendario y medallas', async () => {
  await p2.goto(BASE + '#progreso');
  await p2.locator('#fig-weight svg path').first().waitFor();
  const sem = await p2.locator('.sem-card h2').textContent();
  assert(/Semáforo: (Verde|Gris|Amarillo)/.test(sem), `semáforo: ${sem}`);
  assert((await p2.locator('#fig-weight svg path').count()) >= 2, 'líneas de peso y objetivo');
  assert((await p2.locator('.cal i').count()) === 26 * 7, 'calendario de 26 semanas');
  assert((await p2.locator('.cal i.comodin').count()) >= 1, 'comodín en el calendario');
  assert((await p2.locator('.medal:not(.off)').count()) >= 1, 'alguna medalla');
  assert((await p2.locator('.compare-slider img').count()) === 2, 'comparación de fotos');
  assert((await p2.locator('#fig-lifts svg path').count()) === 2, 'fuerza: banca y prensa');
  assert(/A este ritmo llegas a 100 kg el /.test(await p2.locator('[data-projection]').textContent()), 'proyección');
  assert(/Racha 24 · récord 24/.test(await p2.locator('[data-streak]').textContent()), 'racha y récord');
  assert(/Racha de 7 días/.test(await p2.locator('.medal:not(.off)').allTextContents().then((t) => t.join(' '))), 'medalla de racha de 7');
  assert((await p2.locator('input[type=file][capture]').count()) === 0, 'las fotos dejan elegir de la galería');
  await p2.locator('.compare-slider input[type=range]').fill('30');
  assert(/30%/.test(await p2.locator('.compare-slider [data-after]').getAttribute('style')), 'deslizador antes/después');
  await p2.screenshot({ path: path.join(SHOTS, '03-progreso.png'), fullPage: true });
});

await check('Plan: el martes lleva el extra de trabajo y suma 2998 kcal', async () => {
  await p2.goto(BASE + '#plan');
  await p2.locator('.day-chips button').nth(1).click();
  const txt = await p2.locator('#app').textContent();
  assert(/Extra día de trabajo/.test(txt), 'extra de trabajo');
  assert((await p2.locator('[data-total-kcal]').textContent()).trim() === '2998', 'kcal del martes');
  assert((await p2.locator('.run-row.now td').first().textContent()).trim() === '5–8', 'semana 8 resaltada en running');
  await p2.locator('.day-chips button').nth(0).click();
  assert(/Prensa/.test(await p2.locator('#app').textContent()), 'rutina de pierna el lunes');
  await p2.screenshot({ path: path.join(SHOTS, '04-plan.png'), fullPage: true });
});

await check('Compra: total, marcar, editar precio y nueva compra', async () => {
  await p2.goto(BASE + '#compra');
  assert((await p2.locator('[data-total]').textContent()).trim() === '58,83 €', 'total inicial');
  await p2.locator('.shop-check').first().click();
  await p2.locator('.shop-item.checked').first().waitFor();
  assert((await p2.locator('[data-cart]').textContent()).includes('17,36'), 'en el carro');
  await p2.locator('.shop-edit').first().click();
  await p2.locator('.sheet [name="price"]').fill('6,50');
  await p2.locator('.sheet [data-save]').click();
  await p2.waitForTimeout(300);
  assert((await p2.locator('[data-total]').textContent()).trim() === '59,67 €', 'total con precio nuevo');
  await p2.screenshot({ path: path.join(SHOTS, '05-compra.png'), fullPage: true });
  await p2.locator('[data-act="reset"]').click();
  await p2.locator('.sheet [data-ok]').click();
  await p2.waitForTimeout(300);
  assert((await p2.locator('.shop-item.checked').count()) === 0, 'nada marcado tras nueva compra');
  await p2.reload();
  await p2.locator('[data-total]').waitFor();
  // Primera apertura del día tras importar: sale el saludo; se cierra con "Ahora no".
  await p2.locator('.welcome [data-go]').click();
  await p2.locator('.welcome').waitFor({ state: 'detached' });
  assert((await p2.locator('[data-total]').textContent()).trim() === '59,67 €', 'precio editado tras recargar');
});

await check('Ajustes: exportar, borrar todo e importar recupera todo con fotos', async () => {
  await p2.goto(BASE + '#ajustes');
  await p2.screenshot({ path: path.join(SHOTS, '06-ajustes.png'), fullPage: true });
  const ics = await p2.locator('a[data-ics]').getAttribute('href');
  const res = await p2.request.get(new URL(ics, BASE).href);
  assert(res.ok() && (await res.text()).includes('BEGIN:VCALENDAR'), 'el calendario se descarga');
  const [dl] = await Promise.all([p2.waitForEvent('download', { timeout: 8000 }), p2.locator('[data-act="export"]').click({ timeout: 8000 })]);
  const file = path.join(SHOTS, 'export.json');
  await dl.saveAs(file);
  const exp = JSON.parse(readFileSync(file, 'utf8'));
  assert(exp.app === 'plan-100kg' && exp.stores.photos.length === 2, 'copia con 2 fotos');
  await p2.locator('[data-act="wipe"]').click();
  await p2.locator('.sheet [data-ok]').click();
  await p2.locator('#ob input[name="peso"]').waitFor();
  await p2.locator('[data-import]').setInputFiles(file);
  await p2.locator('.habit').first().waitFor();
  await p2.goto(BASE + '#progreso');
  await p2.locator('.compare-slider img').first().waitFor();
  assert((await p2.locator('.compare-slider img').count()) === 2, 'fotos recuperadas');
  const ok = await p2.locator('.compare-slider img').first().evaluate((img) => img.complete && img.naturalWidth > 0);
  assert(ok, 'la foto recuperada se ve');
  assert(exp.stores.kv.find((r) => r.k === 'shopping').v.items[0].price === 6.5, 'la compra va en la copia');
});

// Cuarto escenario: exportar en un móvil con Compartir (como iPhone) abre Compartir desde un toque nuevo.
const ctx4 = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Madrid', locale: 'es-ES', serviceWorkers: 'block' });
ctx4.setDefaultTimeout(8000);
await ctx4.addInitScript(() => {
  window.__shared = [];
  navigator.canShare = (d) => !!d?.files?.length;
  navigator.share = async (d) => { if (!navigator.userActivation.isActive) throw new DOMException('sin toque', 'NotAllowedError'); window.__shared.push(d.files.map((f) => f.name)); };
});
const p4 = await ctx4.newPage();
p4.on('pageerror', (e) => errors.push(e.message));
await p4.clock.install({ time: new Date('2027-01-18T20:00:00+01:00') });
await check('exportar con Compartir abre una hoja y comparte el archivo', async () => {
  await p4.goto(BASE);
  await p4.locator('[data-import]').setInputFiles(fixturePath);
  await p4.locator('.habit').first().waitFor();
  await p4.goto(BASE + '#ajustes');
  await p4.locator('[data-act="export"]').click();
  await p4.locator('.sheet [data-share]').click();
  await p4.waitForFunction(() => window.__shared.length === 1);
  const names = await p4.evaluate(() => window.__shared[0]);
  assert(/^plan-100kg-2027-01-18\.json$/.test(names[0]), `archivo: ${names}`);
  assert(/Última copia: lunes 18 ene/.test(await p4.locator('#app').textContent()), 'apunta la fecha de la copia');
});

// Quinto escenario: sin almacenamiento, aviso claro en vez de pantalla en blanco.
const ctx5 = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
ctx5.setDefaultTimeout(8000);
await ctx5.addInitScript(() => { Object.defineProperty(window, 'indexedDB', { get: () => undefined }); });
const p5 = await ctx5.newPage();
await check('sin almacenamiento muestra un aviso', async () => {
  await p5.goto(BASE);
  await p5.locator('.fatal h1').waitFor();
  assert(/No se pueden guardar datos/.test(await p5.locator('.fatal h1').textContent()), 'aviso');
});

// Sexto escenario: sesión guiada de running un jueves de la semana 1.
const ctx6 = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Madrid', locale: 'es-ES', serviceWorkers: 'block' });
ctx6.setDefaultTimeout(8000);
const p6 = await ctx6.newPage();
p6.on('pageerror', (e) => errors.push(e.message));
await p6.clock.install({ time: new Date('2026-12-03T07:00:00+01:00') });
await check('running guiado: calentamiento, intervalos, pausa, saltar y guardar', async () => {
  await p6.goto(BASE);
  await p6.locator('input[name="peso"]').fill('125');
  await p6.locator('#ob button[type="submit"]').click();
  await p6.locator('[data-habit="entreno"]').click();
  await p6.locator('.sheet [data-guided]').click();
  const phase = () => p6.locator('.run-timer [data-phase]').textContent();
  const clock = () => p6.locator('.run-timer [data-left]').textContent();
  assert((await phase()) === 'Calentamiento: anda', `fase inicial: ${await phase()}`);
  assert((await clock()) === '5:00', `tiempo inicial: ${await clock()}`);
  await p6.clock.runFor(300500);
  assert((await phase()) === 'Trota · 1 de 8', `tras calentar: ${await phase()}`);
  await p6.clock.runFor(30000);
  assert((await clock()) === '0:30', `a mitad del trote: ${await clock()}`);
  await p6.locator('.run-timer [data-pause]').click();
  await p6.clock.runFor(20000);
  assert((await clock()) === '0:30', 'en pausa no corre');
  await p6.locator('.run-timer [data-pause]').click();
  await p6.locator('.run-timer [data-skip]').click();
  assert((await phase()) === 'Anda · 1 de 8', `tras saltar: ${await phase()}`);
  await p6.screenshot({ path: path.join(SHOTS, '07-running.png') });
  await p6.locator('.run-timer [data-end]').click();
  await p6.locator('.sheet [data-ok]').click();
  assert((await p6.locator('#r-min').inputValue()) === '1', `minutos: ${await p6.locator('#r-min').inputValue()}`);
  await p6.locator('#r-km').fill('0,3');
  await p6.locator('.sheet [data-save]').click();
  await p6.waitForTimeout(300);
  assert(/1 min · 0,3 km/.test(await p6.locator('[data-habit="entreno"]').textContent()), 'running guardado');
  assert((await p6.locator('.run-timer').count()) === 0, 'temporizador cerrado');
});

// Séptimo escenario: saludo al entrar, una vez al día, con nombre y frase del día.
const ctx7 = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Madrid', locale: 'es-ES', serviceWorkers: 'block' });
ctx7.setDefaultTimeout(8000);
const p7 = await ctx7.newPage();
p7.on('pageerror', (e) => errors.push(e.message));
await p7.clock.install({ time: new Date('2027-01-19T08:00:00+01:00') });
await check('al entrar saluda una vez al día, pide el nombre y enseña la frase del día', async () => {
  await p7.goto(BASE);
  await p7.locator('[data-import]').setInputFiles(fixturePath);
  await p7.locator('.habit').first().waitFor();
  assert((await p7.locator('.welcome').count()) === 0, 'sin saludo justo al importar');
  await p7.reload();
  await p7.locator('.welcome').waitFor();
  assert(/Buenos días/.test(await p7.locator('.welcome h1').textContent()), 'buenos días');
  assert((await p7.locator('.welcome blockquote').textContent()).length > 12, 'frase en el saludo');
  await p7.screenshot({ path: path.join(SHOTS, '09-saludo.png') });
  await p7.locator('.welcome input[name="nombre"]').fill('Alex');
  await p7.locator('.welcome [type="submit"]').click();
  await p7.waitForTimeout(400);
  assert((await p7.locator('.welcome').count()) === 0, 'saludo cerrado');
  assert((await p7.locator('.today-head .eyebrow').textContent()) === 'Buenos días, Alex', 'saludo en Hoy');
  assert((await p7.locator('[data-phrase]').textContent()).length > 12, 'frase en Hoy');
  await p7.reload();
  await p7.locator('.habit').first().waitFor();
  await p7.waitForTimeout(300);
  assert((await p7.locator('.welcome').count()) === 0, 'el mismo día no vuelve a saludar');
  await p7.clock.setFixedTime(new Date('2027-01-20T21:30:00+01:00'));
  await p7.reload();
  await p7.locator('.welcome').waitFor();
  assert(/Buenas noches, Alex/.test(await p7.locator('.welcome h1').textContent()), 'buenas noches con nombre');
  assert((await p7.locator('.welcome input').count()) === 0, 'con nombre ya no lo pide');
  await p7.locator('.welcome').click();
  await p7.waitForTimeout(400);
  assert((await p7.locator('.welcome').count()) === 0, 'se cierra al tocar');
});

// Tercer escenario: la app funciona sin conexión gracias al service worker.
const ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Europe/Madrid', locale: 'es-ES' });
ctx3.setDefaultTimeout(8000);
const p3 = await ctx3.newPage();
p3.on('pageerror', (e) => errors.push(e.message));
await check('sin conexión la app sigue abriendo', async () => {
  await p3.goto(BASE);
  await p3.waitForFunction(() => navigator.serviceWorker.getRegistration().then((r) => !!r?.active), null, { timeout: 8000 });
  await p3.reload();
  await p3.waitForFunction(() => !!navigator.serviceWorker.controller);
  await ctx3.setOffline(true);
  await p3.reload();
  await p3.locator('#ob, .habit').first().waitFor();
  await ctx3.setOffline(false);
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
