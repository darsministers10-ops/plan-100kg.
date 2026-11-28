import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { swState } from '../tools/bump-sw.mjs';

test('sw.js lleva la versión y la lista de archivos al día (si falla: node tools/bump-sw.mjs)', () => {
  const { version, files } = swState();
  const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  assert.ok(sw.includes(`const VERSION = '${version}';`), 'versión desactualizada');
  assert.ok(sw.includes(`const FILES = ${JSON.stringify(files)};`), 'lista de archivos desactualizada');
});

test('todos los archivos de la caché existen', () => {
  for (const f of swState().files) {
    if (f === './') continue;
    assert.ok(existsSync(new URL(`../${f}`, import.meta.url)), f);
  }
});

test('el manifiesto apunta a iconos que existen', () => {
  const m = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(m.display, 'standalone');
  assert.equal(m.lang, 'es');
  assert.ok(m.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'));
  for (const i of m.icons) assert.ok(existsSync(new URL(`../${i.src}`, import.meta.url)), i.src);
});
