import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  habitsFor, doneMap, dayResult, streakInfo, targetWeight, weeklyAverages, semaforo,
  menuFor, remindersFor, medals, runFor, freeMealUsed,
} from '../js/rules.js';
import { addDays } from '../js/dates.js';

const S = '2026-11-30'; // lunes, semana 1
const settings = { startDate: S, weeks: 26, goal: 100, startWeight: 125 };
const noAdj = { pasta: 0, aceite: 0, cutWeek: null, yellowWeeks: [], maintKcal: 0, maintWeeks: [] };
const allHabits = { menu: true, agua: true, sueno: true, entreno: true, tupper: true, peso: true, cocinar: true };

test('el lunes tiene 7 hábitos obligatorios: los del boceto y la creatina', () => {
  const hs = habitsFor(S);
  assert.deepEqual(hs.map((h) => h.id), ['menu', 'agua', 'creatina', 'sueno', 'entreno', 'tupper', 'peso']);
  assert.ok(hs.every((h) => !h.optional));
  assert.equal(hs[4].label, 'Entreno: pierna');
  assert.equal(hs[2].label, 'Tomar creatina (3–5 g)');
});

test('el sábado el entreno es opcional y el domingo no hay entreno', () => {
  const sab = habitsFor('2026-12-05');
  assert.equal(sab.find((h) => h.id === 'entreno').optional, true);
  const dom = habitsFor('2026-12-06');
  assert.deepEqual(dom.map((h) => h.id), ['menu', 'agua', 'creatina', 'sueno', 'cocinar']);
});

test('comida libre cuenta como menú; sueño cuenta con 7 h o más; pesarse va con el peso', () => {
  const m = doneMap(S, { habits: {}, freeMeal: true, sleep: 6.5 }, true);
  assert.equal(m.menu, true);
  assert.equal(m.sueno, false);
  assert.equal(m.peso, true);
  assert.equal(doneMap(S, { habits: {}, sleep: 7 }, false).sueno, true);
});

test('día cumplido si falta como mucho un obligatorio', () => {
  const all = { habits: { menu: true, agua: true, creatina: true, entreno: true, tupper: true }, sleep: 8 };
  assert.deepEqual(dayResult(S, all, true), { required: 7, done: 7, missing: 0, cumplido: true, optionalDone: 0 });
  assert.equal(dayResult(S, all, false).cumplido, true); // 6/7
  const five = { habits: { menu: true, agua: true, entreno: true, tupper: true }, sleep: 8 };
  assert.equal(dayResult(S, five, false).cumplido, false); // 5/7
});

test('lo opcional no penaliza: sábado sin caminata sigue cumplido', () => {
  const sab = { habits: { menu: true, agua: true, creatina: true }, sleep: 7 };
  const r = dayResult('2026-12-05', sab, false);
  assert.equal(r.required, 4);
  assert.equal(r.cumplido, true);
});

test('día sin registro cuenta como fallado', () => {
  assert.equal(dayResult(S, undefined, false).cumplido, false);
});

function streakWith(fails, today) {
  return streakInfo(S, today, (k) => !fails.includes(k));
}

test('racha: un fallo en la semana gasta el comodín y no rompe ni suma', () => {
  const r = streakWith(['2026-12-02'], '2026-12-04');
  assert.equal(r.states['2026-12-02'], 'comodin');
  assert.equal(r.streak, 4); // 30, 1, 3, 4
});

test('racha: el segundo fallo de la misma semana la rompe', () => {
  const r = streakWith(['2026-12-01', '2026-12-03'], '2026-12-04');
  assert.equal(r.states['2026-12-03'], 'fail');
  assert.equal(r.streak, 1);
});

test('racha: el comodín se renueva cada semana del plan', () => {
  const r = streakWith(['2026-12-01', '2026-12-08'], '2026-12-09');
  assert.equal(r.states['2026-12-08'], 'comodin');
  assert.equal(r.streak, 8);
});

test('racha: hoy sin terminar no rompe; antes del inicio no cuenta', () => {
  const r = streakWith(['2026-12-02'], '2026-12-02');
  assert.equal(r.states['2026-12-02'], 'today');
  assert.equal(r.streak, 2);
  const before = streakInfo(S, '2026-11-28', () => true);
  assert.equal(before.streak, 0);
  assert.deepEqual(before.states, {});
});

test('línea objetivo: 125 al empezar, 112,5 en el día 91, 100 el 31 de mayo', () => {
  assert.equal(targetWeight(S, settings), 125);
  assert.equal(targetWeight(addDays(S, 91), settings), 112.5);
  assert.equal(targetWeight('2027-05-31', settings), 100);
  assert.equal(targetWeight('2027-07-01', settings), 100);
});

test('media semanal por semana del plan', () => {
  const avgs = weeklyAverages([
    { date: '2026-11-30', kg: 125 }, { date: '2026-12-02', kg: 124 }, { date: '2026-12-07', kg: 123 },
    { date: '2026-11-25', kg: 126 },
  ], S);
  assert.deepEqual(avgs, { 1: 124.5, 2: 123 });
});

// Genera pesos: un valor por semana (lunes), y días de menú cumplido.
function scenario(weekly, menuDaysPerWeek = 7) {
  const weights = weekly.map((kg, i) => ({ date: addDays(S, i * 7), kg }));
  const days = {};
  weekly.forEach((_, w) => {
    for (let d = 0; d < 7; d++) {
      const k = addDays(S, w * 7 + d);
      days[k] = { habits: { menu: d < menuDaysPerWeek } };
    }
  });
  const todayKey = addDays(S, (weekly.length - 1) * 7 + 6);
  return { weights, days, settings, adjustments: noAdj, todayKey };
}

test('semáforo: en la semana 2 aún espera', () => {
  assert.equal(semaforo(scenario([125, 124])).state, 'espera');
});

test('semáforo: ritmo de 0,8 kg por semana es verde', () => {
  const r = semaforo(scenario([125, 124.2, 123.4]));
  assert.equal(r.state, 'verde');
  assert.equal(r.week, 3);
  assert.equal(Math.round(r.ritmo * 10) / 10, 0.8);
  assert.equal(r.message, 'Seguir igual');
});

test('semáforo: ritmo de 0,3 es gris', () => {
  const r = semaforo(scenario([125, 124.7, 124.4]));
  assert.equal(r.state, 'gris');
  assert.equal(r.message, 'Revisar que se cumple el menú');
});

test('semáforo: una sola semana por encima de 1,2 sigue en verde', () => {
  // ritmo semana 3 = (125 - 124)/2 = 0,5; semana 4 = (125 - 122)/2 = 1,5
  assert.equal(semaforo(scenario([125, 125, 124, 122])).state, 'verde');
});

test('semáforo: dos evaluaciones seguidas por encima de 1,2 es amarillo', () => {
  // semana 3: (125 - 122)/2 = 1,5; semana 4: (123,5 - 120,5)/2 = 1,5
  const r = semaforo(scenario([125, 123.5, 122, 120.5]));
  assert.equal(r.state, 'amarillo');
  assert.equal(r.message, 'Añadir 50 g de pasta en seco al día');
  assert.deepEqual(r.action, { type: 'mas-pasta', week: 4 });
});

test('semáforo: amarillo ya aplicado hace menos de 2 semanas no ofrece aplicar otra vez', () => {
  const sc = scenario([125, 123.5, 122, 120.5]);
  sc.adjustments = { ...noAdj, yellowWeeks: [4] };
  assert.equal(semaforo(sc).action, null);
});

test('semáforo: 3 semanas sin bajar con 80 % de menú es rojo y manda sobre el gris', () => {
  const r = semaforo(scenario([125, 124, 124, 124, 124], 6)); // 6/7 = 86 %
  assert.equal(r.state, 'rojo');
  assert.equal(r.message, 'Quitar 40 g de pasta y 5 g de aceite al día');
  assert.deepEqual(r.action, { type: 'recorte', week: 5 });
});

test('semáforo: sin bajar pero con menos del 80 % de menú es gris, no rojo', () => {
  assert.equal(semaforo(scenario([125, 124, 124, 124, 124], 5)).state, 'gris'); // 71 %
});

test('semáforo: el recorte nunca se aplica dos veces', () => {
  const sc = scenario([125, 124, 124, 124, 124, 124, 124, 124, 124], 7);
  sc.adjustments = { ...noAdj, cutWeek: 5 };
  // semana 9: ventana 6–9 entera después del recorte → consultar a un profesional
  const r = semaforo(sc);
  assert.equal(r.state, 'profesional');
  assert.equal(r.action, null);
  // semana 6: recorte reciente, sigue en rojo pero sin botón
  const sc6 = scenario([125, 124, 124, 124, 124, 124], 7);
  sc6.adjustments = { ...noAdj, cutWeek: 5 };
  const r6 = semaforo(sc6);
  assert.equal(r6.state, 'rojo');
  assert.equal(r6.action, null);
});

test('semáforo: con la media en 100 kg o menos pasa a mantenimiento', () => {
  const sc = scenario([102, 101, 100]);
  const r = semaforo(sc);
  assert.equal(r.state, 'mantenimiento');
  assert.deepEqual(r.action, { type: 'mas-kcal', week: 3 });
});

test('semáforo: si faltan pesos de hace 2 semanas, espera y dice cuáles', () => {
  const sc = scenario([125, 124, 123]);
  sc.weights = sc.weights.filter((w) => w.date !== S);
  const r = semaforo(sc);
  assert.equal(r.state, 'espera');
  assert.match(r.message, /semana 1/);
});

test('semáforo: evalúa la última semana con pesos aunque la actual no tenga', () => {
  const sc = scenario([125, 124.2, 123.4]);
  sc.todayKey = addDays(S, 4 * 7 + 2); // semana 5, sin pesos en 4 ni 5
  assert.equal(semaforo(sc).week, 3);
});

test('menú: 2.498 kcal; 2.998 los días de trabajo', () => {
  assert.equal(menuFor(S, noAdj).totals.kcal, 2498);
  const mar = menuFor('2026-12-01', noAdj);
  assert.equal(mar.totals.kcal, 2998);
  assert.equal(mar.workday, true);
});

test('menú: los ajustes del semáforo cambian la pasta y el aceite de la comida', () => {
  const plus = menuFor(S, { ...noAdj, pasta: 50 });
  assert.equal(plus.meals[1].items[0].qty, 150);
  assert.equal(plus.totals.kcal, 2678);
  const cut = menuFor(S, { ...noAdj, pasta: -40, aceite: -5 });
  assert.equal(cut.meals[1].items[0].qty, 60);
  assert.equal(cut.meals[1].items[3].qty, 10);
  assert.equal(cut.totals.kcal, 2309);
  assert.equal(menuFor(S, { ...noAdj, maintKcal: 400 }).totals.kcal, 2898);
});

test('recordatorios: semana 1 mide todo y foto; semana 3 solo cintura y cadera; Navidad en semanas 4 y 5', () => {
  const none = { measures: [], photos: [] };
  assert.deepEqual(remindersFor(S, S, none).map((r) => r.id), ['medir2', 'medir4', 'foto']);
  assert.deepEqual(remindersFor('2026-12-16', S, none).map((r) => r.id), ['medir2']);
  assert.deepEqual(remindersFor('2026-12-09', S, none).map((r) => r.id), []);
  assert.deepEqual(remindersFor('2026-12-24', S, none).map((r) => r.id), ['navidad']);
  assert.deepEqual(remindersFor('2026-12-29', S, none).map((r) => r.id), ['medir2', 'medir4', 'foto', 'navidad']);
});

test('recordatorios: desaparecen al medir o hacer la foto esa semana', () => {
  const data = { measures: [{ date: '2026-12-01', cintura: 109, cadera: 134 }], photos: [{ date: '2026-12-02' }] };
  assert.deepEqual(remindersFor('2026-12-03', S, data).map((r) => r.id), ['medir4']);
});

test('medallas: el primer peso a 120 o menos y la primera carrera de 5 km', () => {
  const m = medals(
    [{ date: '2027-01-20', kg: 119.9 }, { date: '2027-01-10', kg: 120.4 }, { date: '2027-02-01', kg: 119 }],
    [{ date: '2027-03-04', km: 4.8 }, { date: '2027-04-01', km: 5.0 }],
  );
  const byId = Object.fromEntries(m.map((x) => [x.id, x.date]));
  assert.equal(byId.w120, '2027-01-20');
  assert.equal(byId.w115, null);
  assert.equal(byId.run5, '2027-04-01');
  assert.equal(m.length, 9); // 5 de peso, 5 km y 3 de racha
});

test('running de cada semana', () => {
  assert.equal(runFor(1), '1 min trote + 2 andando, 8 veces');
  assert.equal(runFor(12), '3 min trote + 1,5 andando, 6 veces');
  assert.equal(runFor(26), '25–35 min seguidos');
  assert.equal(runFor(0), '1 min trote + 2 andando, 8 veces');
});

test('comida libre: una por semana del plan', () => {
  const days = { '2026-12-01': { freeMeal: true } };
  assert.equal(freeMealUsed('2026-12-03', days, S), true);
  assert.equal(freeMealUsed('2026-12-01', days, S), false); // el propio día puede quitarla
  assert.equal(freeMealUsed('2026-12-08', days, S), false);
});
