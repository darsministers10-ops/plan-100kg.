// IndexedDB: todos los datos viven en este navegador.
const NAME = 'plan-100kg';
const VERSION = 1;

export const STORES = {
  kv: { keyPath: 'k' },
  days: { keyPath: 'date' },
  weights: { keyPath: 'date' },
  measures: { keyPath: 'date' },
  photos: { keyPath: 'id', autoIncrement: true },
  workouts: { keyPath: 'date' },
  runs: { keyPath: 'date' },
  events: { keyPath: 'id', autoIncrement: true },
};

let dbPromise = null;

export function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('Este navegador no permite guardar datos.'));
      return;
    }
    const req = indexedDB.open(NAME, VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const [name, opts] of Object.entries(STORES)) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, opts);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('No se pudo abrir la base de datos.'));
    req.onblocked = () => reject(new Error('Cierra otras pestañas de la app y vuelve a abrirla.'));
  });
  dbPromise.catch(() => { dbPromise = null; });
  return dbPromise;
}

function done(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Operación cancelada'));
  });
}

function wrap(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function get(store, key) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).get(key));
}

export async function all(store) {
  const db = await openDB();
  return wrap(db.transaction(store).objectStore(store).getAll());
}

/** Guarda y devuelve la clave (útil con autoincremento). */
export async function put(store, value) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  const key = await wrap(tx.objectStore(store).put(value));
  await done(tx);
  return key;
}

export async function del(store, key) {
  const db = await openDB();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  await done(tx);
}

export async function dumpAll() {
  const out = {};
  for (const name of Object.keys(STORES)) out[name] = await all(name);
  return out;
}

/** Sustituye todo el contenido en una sola transacción: o entra todo, o nada. */
export async function restoreAll(stores) {
  const db = await openDB();
  const names = Object.keys(STORES);
  const tx = db.transaction(names, 'readwrite');
  for (const name of names) {
    const os = tx.objectStore(name);
    os.clear();
    for (const row of stores[name] ?? []) os.put(row);
  }
  await done(tx);
}

export async function clearAll() {
  await restoreAll({});
}

export async function requestPersist() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) await navigator.storage.persist();
  } catch { /* no pasa nada */ }
}
