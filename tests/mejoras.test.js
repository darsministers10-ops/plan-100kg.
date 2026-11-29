import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runSegments, streakInfo, medals, weekSummary, projection, greeting } from '../js/rules.js';
import { phraseFor, PHRASES } from '../js/phrases.js';
import { buildICS } from '../js/ics.js';
import { SONGS, songFor, spotifyURL } from '../js/songs.js';
import { addDays } from '../js/dates.js';
import { DEFAULTS } from '../js/plan-data.js';

const S = '2026-11-30';
const settings = { startDate: S, weeks: 26, goal: 100, startWeight: 125 };

test('running semana 1: 5 min andando y 8 × (1 trote + 2 andando)', () => {
  const seg = runSegments(1);
  assert.deepEqual(seg[0], { kind: 'walk', sec: 300, label: 'Calentamiento: anda' });
  assert.equal(seg.length, 17);
  assert.equal(seg.filter((s) => s.kind === 'run').length, 8);
  assert.equal(seg[1].sec, 60);
  assert.equal(seg[1].label, 'Trota · 1 de 8');
  assert.equal(seg[2].sec, 120);
  assert.equal(seg.reduce((a, s) => a + s.sec, 0), 300 + 8 * 180);
});

test('running semana 10: 6 × (3 + 1,5) y semana 20: 30 min seguidos', () => {
  const s10 = runSegments(10);
  assert.equal(s10.filter((s) => s.kind === 'run').length, 6);
  assert.equal(s10[2].sec, 90);
  const s20 = runSegments(20);
  assert.equal(s20.length, 2);
  assert.deepEqual(s20[1], { kind: 'run', sec: 1800, label: 'Corre seguido' });
});

test('racha: récord y fechas de 7 días', () => {
  const fails = ['2026-12-08', '2026-12-09'];
  const r = streakInfo(S, '2026-12-14', (k) => !fails.includes(k));
  assert.equal(r.best, 8); // 30 nov – 7 dic
  assert.equal(r.streak, 5); // 10–14 dic
  assert.equal(r.reached[7], '2026-12-06');
  assert.equal(r.reached[30], undefined);
});

test('medallas de racha a los 7, 30 y 100 días, con texto corto', () => {
  const m = medals([], [], { 7: '2026-12-06' });
  const byId = Object.fromEntries(m.map((x) => [x.id, x]));
  assert.equal(byId.s7.date, '2026-12-06');
  assert.equal(byId.s30.date, null);
  assert.equal(byId.s7.short, '7 d');
  assert.equal(byId.w120.short, '120');
  assert.equal(m.length, 9);
});

test('resumen de la semana', () => {
  const days = {};
  for (let i = 0; i < 7; i++) {
    const k = addDays(S, 7 + i);
    days[k] = { habits: { menu: true, agua: true, creatina: true, entreno: i < 4, tupper: true, cocinar: true }, sleep: i === 0 ? 6 : 8 };
  }
  const weights = [{ date: S, kg: 125 }, { date: '2026-12-02', kg: 124 }, { date: '2026-12-07', kg: 123.8 }, { date: '2026-12-09', kg: 123.2 }];
  const runs = [{ date: '2026-12-10', km: 2.5, min: 20 }];
  const sum = weekSummary(2, { days, weights, runs, settings, todayKey: '2026-12-13' });
  assert.equal(sum.from, '2026-12-07');
  assert.equal(sum.to, '2026-12-13');
  assert.equal(sum.total, 7);
  assert.equal(sum.cumplidos, 7);
  assert.equal(sum.avg, 123.5);
  assert.equal(sum.prevAvg, 124.5);
  assert.equal(sum.delta, -1);
  assert.equal(sum.workouts, 4);
  assert.equal(sum.workoutsPlanned, 5);
  assert.equal(sum.km, 2.5);
  assert.equal(Math.round(sum.sleepAvg * 100) / 100, 7.71);
});

test('resumen de la semana en curso cuenta solo hasta hoy', () => {
  const sum = weekSummary(1, { days: {}, weights: [], runs: [], settings, todayKey: '2026-12-02' });
  assert.equal(sum.total, 3);
  assert.equal(sum.workoutsPlanned, 3);
  assert.equal(sum.avg, null);
});

test('proyección: bajando 1 kg por semana desde 121 llega el 20 de mayo', () => {
  const weights = [124, 123, 122, 121].map((kg, i) => ({ date: addDays(S, i * 7), kg }));
  const p = projection(weights, settings, addDays(S, 25));
  assert.equal(p.rate, 1);
  assert.equal(p.date, '2027-05-20');
});

test('proyección: con el peso parado no inventa fecha', () => {
  const weights = [124, 124.1, 123.9, 124].map((kg, i) => ({ date: addDays(S, i * 7), kg }));
  assert.equal(projection(weights, settings, addDays(S, 25)).date, null);
  assert.equal(projection([], settings, S).date, null);
});

test('saludo según la hora', () => {
  assert.equal(greeting(7), 'Buenos días');
  assert.equal(greeting(13), 'Buenas tardes');
  assert.equal(greeting(20), 'Buenas tardes');
  assert.equal(greeting(21), 'Buenas noches');
  assert.equal(greeting(2), 'Buenas noches');
});

test('frase del día: la misma todo el día y distinta al siguiente', () => {
  assert.equal(phraseFor('2026-11-30'), phraseFor('2026-11-30'));
  assert.notEqual(phraseFor('2026-11-30'), phraseFor('2026-12-01'));
  assert.ok(PHRASES.length >= 60);
  assert.ok(PHRASES.every((p) => p.length > 10 && p.length <= 140));
  assert.equal(new Set(PHRASES).size, PHRASES.length);
});

test('calendario: 7 recordatorios con hora de Madrid hasta el final del plan', () => {
  const ics = buildICS(DEFAULTS);
  assert.ok(ics.startsWith('BEGIN:VCALENDAR\r\n'));
  assert.ok(ics.trimEnd().endsWith('END:VCALENDAR'));
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 7);
  assert.match(ics, /DTSTART;TZID=Europe\/Madrid:20261130T073000/);
  assert.match(ics, /DTSTART;TZID=Europe\/Madrid:20261206T110000/);
  assert.match(ics, /DTSTART;TZID=Europe\/Madrid:20261201T213000/);
  assert.match(ics, /RRULE:FREQ=WEEKLY;BYDAY=MO,WE,TH;UNTIL=20270531T215959Z/);
  assert.equal(ics.match(/BEGIN:VALARM/g).length, 7);
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, line);
});

test('recordatorios.ics del repositorio está al día (si falla: node tools/make-ics.mjs)', async () => {
  const { readFileSync } = await import('node:fs');
  const file = readFileSync(new URL('../recordatorios.ics', import.meta.url), 'utf8');
  assert.equal(file, buildICS(DEFAULTS));
});

test('canción del día: fija para cada día, distinta al siguiente y con enlace a Spotify', () => {
  assert.ok(SONGS.length >= 50);
  assert.ok(SONGS.every((x) => x.title && x.artist));
  assert.equal(new Set(SONGS.map((x) => x.title + x.artist)).size, SONGS.length);
  assert.deepEqual(songFor('2026-11-30'), songFor('2026-11-30'));
  assert.notDeepEqual(songFor('2026-11-30'), songFor('2026-12-01'));
  assert.equal(spotifyURL({ title: 'Eye of the Tiger', artist: 'Survivor' }), 'https://open.spotify.com/search/Eye%20of%20the%20Tiger%20Survivor');
});
