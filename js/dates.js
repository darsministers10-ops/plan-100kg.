// Fechas como claves locales 'YYYY-MM-DD'. La aritmética se hace en UTC sobre la clave,
// así los cambios de hora no mueven ningún día.
const DAY = 86400000;
const DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const DIAS_CORTOS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

const pad = (n) => String(n).padStart(2, '0');

export function toKey(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayKey() {
  return toKey(new Date());
}

export function parseKey(key) {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}

function fromUTC(ms) {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(key, n) {
  return fromUTC(parseKey(key) + n * DAY);
}

export function diffDays(a, b) {
  return Math.round((parseKey(b) - parseKey(a)) / DAY);
}

/** 0 = lunes … 6 = domingo */
export function weekday(key) {
  return (new Date(parseKey(key)).getUTCDay() + 6) % 7;
}

/** Semana del plan, empezando en 1. Antes del inicio da 0 o menos. */
export function planWeek(key, startKey) {
  return Math.floor(diffDays(startKey, key) / 7) + 1;
}

export function weekStart(key, startKey) {
  return addDays(startKey, (planWeek(key, startKey) - 1) * 7);
}

export function weekDays(week, startKey) {
  const first = addDays(startKey, (week - 1) * 7);
  return Array.from({ length: 7 }, (_, i) => addDays(first, i));
}

export function fmtDay(key) {
  const d = new Date(parseKey(key));
  return `${DIAS[weekday(key)]} ${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
}

export function fmtShort(key) {
  const d = new Date(parseKey(key));
  return `${d.getUTCDate()} ${MESES[d.getUTCMonth()]}`;
}

export function dayName(i) {
  return DIAS[i];
}

export function dayLetter(i) {
  return DIAS_CORTOS[i];
}

export function fmtNum(n, decimals = 1) {
  return Number(n).toFixed(decimals).replace('.', ',');
}

/** Lee números escritos con coma o punto. Devuelve NaN si no es un número. */
export function parseNum(text) {
  if (typeof text === 'number') return text;
  const t = String(text ?? '').trim().replace(',', '.');
  return t === '' ? NaN : Number(t);
}
