// Genera una copia de seguridad con 7 semanas de datos realistas (para probar Progreso).
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const DAY = 86400000;
const key = (ms) => new Date(ms).toISOString().slice(0, 10);

export function buildFixture({ start = '2026-11-30', days = 50 } = {}) {
  const t0 = Date.parse(`${start}T00:00:00Z`);
  const stores = { kv: [], days: [], weights: [], measures: [], photos: [], workouts: [], runs: [], events: [] };
  stores.kv.push({ k: 'settings', v: { startDate: start, weeks: 26, goal: 100, startWeight: 125, start: { altura: 178, pecho: 117, cintura: 110, barriga: 110, cadera: 135, muslo: 75, banca: 95, carrera: 6 } } });
  stores.kv.push({ k: 'flags', v: { medicalDone: true } });
  for (let i = 0; i < days; i++) {
    const date = key(t0 + i * DAY);
    const wd = i % 7;
    const miss = [9, 23, 24, 37].includes(i);
    stores.days.push({
      date, freeMeal: wd === 5 && i < 40,
      sleep: miss ? 6 : 7 + (i % 3) * 0.5,
      habits: { menu: !miss, agua: !miss || i === 24, creatina: !miss, entreno: !miss, tupper: true, cocinar: true },
    });
    if ([0, 2, 3].includes(wd)) stores.weights.push({ date, kg: Math.round((125 - i * 0.13 + ((i * 7) % 5) * 0.12) * 10) / 10 });
    const week = Math.floor(i / 7);
    if (wd === 0) stores.workouts.push({ date, title: 'Pierna', exercises: [{ name: 'Prensa', key: true, easy: false, sets: [8, 8, 8, 7].map((reps) => ({ reps, kg: 140 + week * 5 })) }] });
    if (wd === 2) stores.workouts.push({ date, title: 'Pecho y espalda', exercises: [{ name: 'Press banca', key: true, easy: false, sets: [6, 6, 6, 5].map((reps) => ({ reps, kg: 70 + week * 2.5 })) }] });
    if (wd === 3) stores.runs.push({ date, min: 16 + week * 2, km: Math.round((2.2 + week * 0.45) * 10) / 10 });
  }
  stores.measures.push({ date: start, cintura: 110, cadera: 135, pecho: 117, barriga: 110, muslo: 75 });
  stores.measures.push({ date: key(t0 + 28 * DAY), cintura: 106.5, cadera: 132, pecho: 114, barriga: 106, muslo: 73.5 });
  stores.photos.push({ id: 1, date: start, data: PNG }, { id: 2, date: key(t0 + 28 * DAY), data: PNG });
  return { app: 'plan-100kg', version: 1, exportedAt: new Date().toISOString(), stores };
}
