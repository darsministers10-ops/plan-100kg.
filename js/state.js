// Estado en memoria, cargado de IndexedDB al abrir. Cada cambio se guarda al momento.
import * as db from './db.js';
import { DEFAULTS, SHOPPING } from './plan-data.js';
import { diffDays, todayKey } from './dates.js';
import { dayResult, streakInfo, medals } from './rules.js';
import { forgetPhotoURL } from './ui/photo-util.js';

export const DEFAULT_ADJ = { pasta: 0, aceite: 0, cutWeek: null, yellowWeeks: [], maintKcal: 0, maintWeeks: [] };

export const state = {
  settings: null, adjustments: null, flags: null, shopping: null,
  days: {}, weights: {}, measures: {}, workouts: {}, runs: {}, photos: [], events: [],
};

const byDate = (rows) => Object.fromEntries(rows.map((r) => [r.date, r]));
const sortByDate = (rows) => rows.sort((a, b) => diffDays(b.date, a.date));

function defaultShopping() {
  return { items: SHOPPING.map((i) => ({ ...i, checked: false })) };
}

export async function load() {
  const kv = Object.fromEntries((await db.all('kv')).map((r) => [r.k, r.v]));
  state.settings = { ...DEFAULTS, ...(kv.settings ?? {}) };
  state.adjustments = { ...DEFAULT_ADJ, ...(kv.adjustments ?? {}) };
  state.flags = { ...(kv.flags ?? {}) };
  state.shopping = kv.shopping ?? defaultShopping();
  state.days = byDate(await db.all('days'));
  state.weights = byDate(await db.all('weights'));
  state.measures = byDate(await db.all('measures'));
  state.workouts = byDate(await db.all('workouts'));
  state.runs = byDate(await db.all('runs'));
  state.photos = sortByDate(await db.all('photos'));
  state.events = await db.all('events');
}

export async function setKV(k, v) {
  state[k] = v;
  await db.put('kv', { k, v });
}

export const saveSettings = (patch) => setKV('settings', { ...state.settings, ...patch });
export const saveFlags = (patch) => setKV('flags', { ...state.flags, ...patch });
export const saveAdjustments = (patch) => setKV('adjustments', { ...state.adjustments, ...patch });
export const saveShopping = (shopping) => setKV('shopping', shopping);
export const resetShopping = () => setKV('shopping', defaultShopping());

export function getDay(date) {
  return state.days[date] ?? { date, habits: {}, sleep: null, freeMeal: false };
}

export async function saveDay(date, patch) {
  const cur = getDay(date);
  const next = { ...cur, ...patch, habits: { ...cur.habits, ...(patch.habits ?? {}) }, date };
  state.days[date] = next;
  await db.put('days', next);
  return next;
}

export async function setWeight(date, kg) {
  if (kg == null) {
    delete state.weights[date];
    await db.del('weights', date);
    return;
  }
  state.weights[date] = { date, kg };
  await db.put('weights', state.weights[date]);
}

export async function saveMeasure(date, values) {
  const rec = { ...(state.measures[date] ?? {}), ...values, date };
  state.measures[date] = rec;
  await db.put('measures', rec);
}

export async function deleteMeasure(date) {
  delete state.measures[date];
  await db.del('measures', date);
}

export async function saveWorkout(rec) {
  state.workouts[rec.date] = rec;
  await db.put('workouts', rec);
}

export async function saveRun(rec) {
  state.runs[rec.date] = rec;
  await db.put('runs', rec);
}

export async function deleteRun(date) {
  delete state.runs[date];
  await db.del('runs', date);
}

export async function addPhoto(date, blob) {
  const id = await db.put('photos', { date, blob });
  state.photos.push({ id, date, blob });
  sortByDate(state.photos);
  return id;
}

export async function deletePhoto(id) {
  await db.del('photos', id);
  state.photos = state.photos.filter((p) => p.id !== id);
  forgetPhotoURL(id);
}

export async function addEvent(type, date) {
  const rec = { type, date, at: Date.now() };
  rec.id = await db.put('events', rec);
  state.events.push(rec);
  return rec;
}

// Consultas útiles para varias pantallas
export const weightList = () => sortByDate(Object.values(state.weights));
export const runList = () => sortByDate(Object.values(state.runs));
export const measureList = () => sortByDate(Object.values(state.measures));
export const lastWeight = () => weightList().at(-1) ?? null;

export function resultFor(date) {
  return dayResult(date, state.days[date], !!state.weights[date]);
}

export function streakFor(todayKey) {
  return streakInfo(state.settings.startDate, todayKey, (k) => resultFor(k).cumplido);
}

export function currentMedals() {
  return medals(weightList(), runList(), streakFor(todayKey()).reached);
}
