import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planWeek, weekday, diffDays, addDays, fmtDay, fmtNum, weekStart, toKey } from '../js/dates.js';
import { SHOPPING, HABITS, DEFAULTS, ROUTINES, RUN_PLAN } from '../js/plan-data.js';

const S = '2026-11-30';

test('la semana 1 va del 30 nov al 6 dic', () => {
  assert.equal(planWeek('2026-11-30', S), 1);
  assert.equal(planWeek('2026-12-06', S), 1);
  assert.equal(planWeek('2026-12-07', S), 2);
});

test('antes del inicio la semana es 0 o menor', () => {
  assert.ok(planWeek('2026-11-28', S) <= 0);
});

test('el 30 nov de 2026 es lunes (0)', () => {
  assert.equal(weekday('2026-11-30'), 0);
  assert.equal(weekday('2026-12-06'), 6);
});

test('del 30 nov al 31 may hay 182 días', () => {
  assert.equal(diffDays('2026-11-30', '2027-05-31'), 182);
});

test('sumar días cruzando el cambio de hora', () => {
  assert.equal(addDays('2027-03-27', 2), '2027-03-29');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
});

test('inicio de semana del plan', () => {
  assert.equal(weekStart('2026-12-03', S), '2026-11-30');
  assert.equal(weekStart('2026-12-07', S), '2026-12-07');
});

test('formato de día y número en español', () => {
  assert.equal(fmtDay('2026-11-30'), 'lunes 30 nov');
  assert.equal(fmtNum(0.9615, 2), '0,96');
  assert.equal(fmtNum(100, 1), '100,0');
});

test('toKey usa la fecha local', () => {
  assert.equal(toKey(new Date(2026, 10, 30, 23, 59)), '2026-11-30');
});

test('la compra inicial suma 58,83 €', () => {
  const total = SHOPPING.reduce((s, i) => s + i.qty * i.price, 0);
  assert.equal(Math.round(total * 100) / 100, 58.83);
  assert.equal(SHOPPING.length, 14);
});

test('datos del plan por defecto', () => {
  assert.deepEqual(DEFAULTS, { startDate: '2026-11-30', weeks: 26, goal: 100 });
  assert.equal(HABITS.length, 7);
  assert.equal(ROUTINES[4].exercises.length, 6);
  assert.equal(RUN_PLAN.length, 5);
});
