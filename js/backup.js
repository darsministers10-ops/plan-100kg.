// Copia de seguridad en un archivo JSON, con las fotos dentro en base64.
import { STORES, dumpAll, restoreAll } from './db.js';
import { todayKey } from './dates.js';

const APP = 'plan-100kg';
const DATED = ['days', 'weights', 'measures', 'workouts', 'runs', 'photos'];
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FORMAT = 1;

async function blobToDataURL(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(bin)}`;
}

function dataURLToBlob(url) {
  const m = /^data:([^;,]*);base64,(.*)$/s.exec(url);
  if (!m) throw new Error('Foto dañada en el archivo.');
  const bin = atob(m[2]);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type: m[1] });
}

export async function buildExport(dump) {
  const stores = {};
  for (const name of Object.keys(STORES)) stores[name] = dump[name] ?? [];
  stores.photos = await Promise.all(
    stores.photos.map(async ({ blob, ...rest }) => ({ ...rest, data: await blobToDataURL(blob) })),
  );
  return { app: APP, version: FORMAT, exportedAt: new Date().toISOString(), stores };
}

export function validateImport(obj) {
  if (!obj || typeof obj !== 'object' || obj.app !== APP) {
    return { ok: false, error: 'Este archivo no es una copia de esta app.' };
  }
  if (typeof obj.version !== 'number' || obj.version > FORMAT) {
    return { ok: false, error: 'La copia es de una versión más nueva de la app. Actualiza la app y prueba otra vez.' };
  }
  if (!obj.stores || typeof obj.stores !== 'object') return { ok: false, error: 'La copia no tiene datos.' };
  for (const [name, rows] of Object.entries(obj.stores)) {
    if (!(name in STORES)) continue;
    if (!Array.isArray(rows)) return { ok: false, error: `La copia está dañada (${name}).` };
  }
  for (const p of obj.stores.photos ?? []) {
    if (typeof p?.data !== 'string') return { ok: false, error: 'La copia está dañada (photos).' };
  }
  for (const name of DATED) {
    for (const row of obj.stores[name] ?? []) {
      if (!row || typeof row !== 'object' || !DATE_RE.test(row.date)) return { ok: false, error: `La copia está dañada (${name}).` };
    }
  }
  return { ok: true };
}

export function restoreFromExport(obj) {
  const stores = {};
  for (const name of Object.keys(STORES)) stores[name] = obj.stores[name] ?? [];
  stores.photos = stores.photos.map(({ data, ...rest }) => ({ ...rest, blob: dataURLToBlob(data) }));
  return stores;
}

/** Prepara el archivo de la copia (puede tardar con muchas fotos). */
export async function prepareExport() {
  const exp = await buildExport(await dumpAll());
  return new File([JSON.stringify(exp)], `plan-100kg-${todayKey()}.json`, { type: 'application/json' });
}

/** ¿Se puede ofrecer con Compartir? (iPhone y Android). */
export const canShareFile = (file) => !!navigator.canShare?.({ files: [file] });

/**
 * Comparte el archivo. Llamar directamente desde un toque: Safari exige que Compartir
 * se abra justo después de tocar. Devuelve 'shared' | 'cancelled'.
 */
export async function shareFile(file) {
  try {
    await navigator.share({ files: [file], title: 'Copia del plan 100 kg' });
    return 'shared';
  } catch (e) {
    if (e?.name === 'AbortError') return 'cancelled';
    throw e;
  }
}

export function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Lee el archivo y, si es válido, sustituye todos los datos. Lanza un Error con el motivo si no. */
export async function importFile(file) {
  let obj;
  try {
    obj = JSON.parse(await file.text());
  } catch {
    throw new Error('No se puede leer el archivo. ¿Es una copia de esta app?');
  }
  const v = validateImport(obj);
  if (!v.ok) throw new Error(v.error);
  await restoreAll(restoreFromExport(obj));
}
