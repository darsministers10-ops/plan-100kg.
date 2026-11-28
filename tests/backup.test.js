import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildExport, validateImport, restoreFromExport } from '../js/backup.js';

const sample = () => ({
  kv: [{ k: 'settings', v: { startWeight: 125 } }],
  days: [{ date: '2026-11-30', habits: { menu: true } }],
  weights: [{ date: '2026-11-30', kg: 125 }],
  measures: [], workouts: [], runs: [], events: [],
  photos: [{ id: 1, date: '2026-11-30', blob: new Blob([new Uint8Array([1, 2, 3, 250])], { type: 'image/jpeg' }) }],
});

test('rechaza un archivo vacío o de otra app', () => {
  assert.equal(validateImport({}).ok, false);
  assert.equal(validateImport(null).ok, false);
  assert.equal(validateImport({ app: 'otra', version: 1, stores: {} }).ok, false);
});

test('rechaza almacenes que no son listas', () => {
  const r = validateImport({ app: 'plan-100kg', version: 1, stores: { days: 'x' } });
  assert.equal(r.ok, false);
  assert.match(r.error, /days/);
});

test('rechaza una versión más nueva que la app', () => {
  const r = validateImport({ app: 'plan-100kg', version: 99, stores: {} });
  assert.equal(r.ok, false);
  assert.match(r.error, /versión/);
});

test('exportar e importar recupera todo, fotos incluidas', async () => {
  const exp = await buildExport(sample());
  assert.equal(exp.app, 'plan-100kg');
  assert.match(exp.stores.photos[0].data, /^data:image\/jpeg;base64,/);
  assert.equal(exp.stores.photos[0].blob, undefined);
  const parsed = JSON.parse(JSON.stringify(exp));
  assert.equal(validateImport(parsed).ok, true);
  const stores = restoreFromExport(parsed);
  assert.deepEqual(stores.days, sample().days);
  assert.deepEqual(stores.weights, sample().weights);
  const blob = stores.photos[0].blob;
  assert.equal(blob.type, 'image/jpeg');
  assert.deepEqual([...new Uint8Array(await blob.arrayBuffer())], [1, 2, 3, 250]);
  assert.equal(stores.photos[0].data, undefined);
});

test('rechaza filas con fechas que no son AAAA-MM-DD', () => {
  const bad = { app: 'plan-100kg', version: 1, stores: { weights: [{ date: '"><img src=x>', kg: 120 }] } };
  const r = validateImport(bad);
  assert.equal(r.ok, false);
  assert.match(r.error, /weights/);
  const badPhoto = { app: 'plan-100kg', version: 1, stores: { photos: [{ id: 1, date: 'ayer', data: 'data:image/png;base64,AA==' }] } };
  assert.equal(validateImport(badPhoto).ok, false);
});
