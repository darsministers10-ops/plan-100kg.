// Reglas del plan. Funciones puras: sin DOM ni base de datos, para poder probarlas.
import { weekday, planWeek, addDays, diffDays, weekDays } from './dates.js';
import {
  HABITS, DAY_PLAN, MENU, WORKDAY_EXTRA, WORKDAYS, PER_GRAM, RUN_PLAN, MEDALS, SAFETY,
} from './plan-data.js';

const PLAN_DAYS = 182;

export function habitsFor(key) {
  const wd = weekday(key);
  return HABITS.filter((h) => h.days.includes(wd) || h.optionalDays?.includes(wd)).map((h) => ({
    id: h.id,
    label: h.id === 'entreno' ? DAY_PLAN[wd].short : h.label,
    optional: !h.days.includes(wd),
  }));
}

export function doneMap(key, day, hasWeight) {
  const habits = day?.habits ?? {};
  const out = {};
  for (const h of habitsFor(key)) {
    if (h.id === 'menu') out.menu = !!habits.menu || !!day?.freeMeal;
    else if (h.id === 'sueno') out.sueno = Number(day?.sleep) >= 7;
    else if (h.id === 'peso') out.peso = !!hasWeight;
    else out[h.id] = !!habits[h.id];
  }
  return out;
}

export function dayResult(key, day, hasWeight) {
  const habits = habitsFor(key);
  const done = doneMap(key, day, hasWeight);
  const req = habits.filter((h) => !h.optional);
  const doneReq = req.filter((h) => done[h.id]).length;
  const optionalDone = habits.filter((h) => h.optional && done[h.id]).length;
  const missing = req.length - doneReq;
  return { required: req.length, done: doneReq, missing, cumplido: missing <= 1, optionalDone };
}

/**
 * Racha de días cumplidos. El primer día fallado de cada semana del plan gasta el comodín:
 * no rompe la racha ni la suma. Hoy, si no está cumplido todavía, queda pendiente.
 */
export function streakInfo(startKey, todayKey, isCumplido) {
  const states = {};
  const comodin = {};
  let streak = 0;
  if (diffDays(startKey, todayKey) < 0) return { streak: 0, states, comodinUsedThisWeek: false };
  for (let k = startKey; diffDays(k, todayKey) >= 0; k = addDays(k, 1)) {
    const ok = isCumplido(k);
    const w = planWeek(k, startKey);
    if (ok) {
      states[k] = 'ok';
      streak++;
    } else if (k === todayKey) {
      states[k] = 'today';
    } else if (!comodin[w]) {
      comodin[w] = k;
      states[k] = 'comodin';
    } else {
      states[k] = 'fail';
      streak = 0;
    }
  }
  return { streak, states, comodinUsedThisWeek: !!comodin[planWeek(todayKey, startKey)] };
}

export function targetWeight(key, s) {
  const d = Math.min(Math.max(diffDays(s.startDate, key), 0), PLAN_DAYS);
  return s.startWeight - ((s.startWeight - s.goal) * d) / PLAN_DAYS;
}

export function weeklyAverages(weights, startKey) {
  const sums = {};
  for (const w of weights) {
    const week = planWeek(w.date, startKey);
    if (week < 1) continue;
    (sums[week] ??= []).push(Number(w.kg));
  }
  const out = {};
  for (const [week, list] of Object.entries(sums)) out[week] = list.reduce((a, b) => a + b, 0) / list.length;
  return out;
}

function menuRate(weeks, days, startKey, todayKey) {
  let total = 0;
  let ok = 0;
  for (const w of weeks) {
    for (const k of weekDays(w, startKey)) {
      if (diffDays(k, todayKey) < 0) continue;
      total++;
      const d = days[k];
      if (d?.habits?.menu || d?.freeMeal) ok++;
    }
  }
  return total ? ok / total : 0;
}

const MSG = {
  verde: 'Seguir igual',
  gris: 'Revisar que se cumple el menú',
  amarillo: 'Añadir 50 g de pasta en seco al día',
  rojo: 'Quitar 40 g de pasta y 5 g de aceite al día',
  rojoAplicado: 'Recorte ya aplicado. Dale 3 semanas para ver el efecto.',
  profesional: SAFETY.professional,
  mantenimiento: 'Modo mantenimiento: sube 200 kcal cada 2 semanas hasta que el peso se estabilice.',
  estable: 'Modo mantenimiento: el peso está estable, mantén estas calorías.',
};

/**
 * Semáforo del ritmo de bajada. Evalúa la última semana con pesos (sin pasar de la actual).
 * Devuelve { state, week, ritmo, message, action }.
 */
export function semaforo({ weights, days, settings, adjustments, todayKey }) {
  const start = settings.startDate;
  const current = planWeek(todayKey, start);
  const avg = weeklyAverages(weights.filter((w) => diffDays(w.date, todayKey) >= 0), start);
  const weeks = Object.keys(avg).map(Number).filter((w) => w <= current);
  const W = weeks.length ? Math.max(...weeks) : 0;
  const base = { week: W, ritmo: null, action: null };

  if (current < 3) return { ...base, state: 'espera', message: 'El semáforo empieza en la semana 3.' };
  if (W < 3) return { ...base, state: 'espera', message: 'Apunta tu peso esta semana para ver el semáforo.' };
  const a = avg[W];
  const a1 = avg[W - 1];
  const a2 = avg[W - 2];
  const a3 = avg[W - 3];
  if (a2 === undefined) {
    return { ...base, state: 'espera', message: `Faltan pesos de la semana ${W - 2} para calcular el ritmo.` };
  }
  const ritmo = (a2 - a) / 2;
  const r = { ...base, ritmo };
  const adj = adjustments ?? {};

  if (a <= settings.goal) {
    const stable = ritmo <= 0.2;
    const last = Math.max(-Infinity, ...(adj.maintWeeks ?? []));
    const canAdd = !stable && W - last >= 2;
    return {
      ...r,
      state: 'mantenimiento',
      message: stable ? MSG.estable : MSG.mantenimiento,
      action: canAdd ? { type: 'mas-kcal', week: W } : null,
    };
  }

  const stalled = a3 !== undefined && a >= a3 && menuRate([W - 2, W - 1, W], days, start, todayKey) >= 0.8;
  if (stalled) {
    if (adj.cutWeek == null) return { ...r, state: 'rojo', message: MSG.rojo, action: { type: 'recorte', week: W } };
    if (W - 3 >= adj.cutWeek) return { ...r, state: 'profesional', message: MSG.profesional };
    return { ...r, state: 'rojo', message: MSG.rojoAplicado };
  }

  if (ritmo < 0.5) return { ...r, state: 'gris', message: MSG.gris };

  const prev = a1 !== undefined && a3 !== undefined ? (a3 - a1) / 2 : null;
  if (ritmo > 1.2 && prev !== null && prev > 1.2) {
    const recent = (adj.yellowWeeks ?? []).some((w) => W - w < 2);
    return { ...r, state: 'amarillo', message: MSG.amarillo, action: recent ? null : { type: 'mas-pasta', week: W } };
  }

  return { ...r, state: 'verde', message: MSG.verde };
}

export function menuFor(key, adjustments) {
  const adj = adjustments ?? {};
  const delta = { pasta: adj.pasta ?? 0, aceite: adj.aceite ?? 0 };
  const meals = MENU.map((m) => {
    const meal = { ...m, items: m.items.map((i) => ({ ...i })) };
    for (const item of meal.items) {
      const d = item.key ? delta[item.key] : 0;
      if (!d) continue;
      item.qty += d;
      const per = PER_GRAM[item.key];
      meal.kcal += per.kcal * d;
      meal.p += per.p * d;
      meal.c += per.c * d;
      meal.g += per.g * d;
    }
    return meal;
  });
  const workday = WORKDAYS.includes(weekday(key));
  if (workday) meals.push({ ...WORKDAY_EXTRA, items: WORKDAY_EXTRA.items.map((i) => ({ ...i })) });
  const extraKcal = adj.maintKcal ?? 0;
  const sum = (f) => Math.round(meals.reduce((s, m) => s + m[f], 0));
  return {
    meals,
    workday,
    extraKcal,
    totals: { kcal: sum('kcal') + extraKcal, p: sum('p'), c: sum('c'), g: sum('g') },
  };
}

export function remindersFor(key, startKey, { measures = [], photos = [] } = {}) {
  const w = planWeek(key, startKey);
  if (w < 1) return [];
  const inWeek = (list) => list.filter((x) => planWeek(x.date, startKey) === w);
  const m = inWeek(measures);
  const out = [];
  if (w % 2 === 1 && !m.some((x) => x.cintura || x.cadera)) {
    out.push({ id: 'medir2', text: 'Toca medir cintura y cadera.' });
  }
  if ((w - 1) % 4 === 0) {
    if (!m.some((x) => x.pecho || x.barriga || x.muslo)) out.push({ id: 'medir4', text: 'Toca medir pecho, barriga y muslo.' });
    if (!inWeek(photos).length) out.push({ id: 'foto', text: 'Toca la foto del mes, con la misma luz y postura.' });
  }
  if (w === 4 || w === 5) {
    out.push({ id: 'navidad', text: 'Navidad: si te pasas, no compenses. Vuelve al menú en la siguiente comida.' });
  }
  return out;
}

export function medals(weights, runs) {
  const ws = [...weights].sort((a, b) => diffDays(b.date, a.date));
  const rs = [...runs].sort((a, b) => diffDays(b.date, a.date));
  return MEDALS.map((m) => {
    const hit = m.kg != null ? ws.find((w) => Number(w.kg) <= m.kg) : rs.find((r) => Number(r.km) >= m.km);
    return { id: m.id, label: m.label, date: hit ? hit.date : null };
  });
}

export function runFor(week) {
  const w = Math.min(Math.max(week, 1), RUN_PLAN[RUN_PLAN.length - 1].to);
  return RUN_PLAN.find((r) => w >= r.from && w <= r.to).text;
}

export function freeMealUsed(key, days, startKey) {
  const w = planWeek(key, startKey);
  return weekDays(w, startKey).some((k) => k !== key && days[k]?.freeMeal);
}
