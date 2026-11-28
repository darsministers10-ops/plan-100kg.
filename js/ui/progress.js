// Pantalla Progreso: semáforo, peso, calendario, medallas, medidas, fotos, fuerza, carrera y sueño.
import {
  state, weightList, runList, measureList, resultFor, streakFor, currentMedals, saveAdjustments, setWeight, addPhoto, deletePhoto,
} from '../state.js';
import { semaforo, targetWeight, weeklyAverages } from '../rules.js';
import { todayKey, addDays, diffDays, fmtDay, fmtShort, planWeek, fmtNum, parseKey, dayLetter } from '../dates.js';
import { esc, icon } from './html.js';
import { openSheet, confirmSheet, toast } from './sheet.js';
import { mountChart, niceTicks } from './charts.js';
import { medalSVG } from './medal.js';
import { shrinkPhoto, photoURL } from './photo-util.js';
import { weightSheet, measureSheet } from './today.js';
import { openSummary, summaryWeek, projectionText } from './summary.js';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];
const SEM = {
  espera: { title: 'Aún no', color: 'var(--s3)' },
  verde: { title: 'Verde', color: 'var(--verde)' },
  gris: { title: 'Gris', color: 'var(--gris)' },
  amarillo: { title: 'Amarillo', color: 'var(--amarillo)' },
  rojo: { title: 'Rojo', color: 'var(--rojo)' },
  profesional: { title: 'Rojo: pide consejo', color: 'var(--rojo)' },
  mantenimiento: { title: 'Mantenimiento', color: 'var(--verde)' },
};
const ACTION = {
  'mas-pasta': 'Aplicar: +50 g de pasta al día',
  recorte: 'Aplicar: −40 g de pasta y −5 g de aceite',
  'mas-kcal': 'Aplicar: +200 kcal al día',
};
const MEASURES = [['cintura', 'Cintura'], ['cadera', 'Cadera'], ['pecho', 'Pecho'], ['barriga', 'Barriga'], ['muslo', 'Muslo']];
let compareIds = {};
const signed = (n, d = 1) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${fmtNum(Math.abs(n), d)}`;
const epley = (kg, reps) => kg * (1 + reps / 30);

function monthTicks(start, x0, x1) {
  const out = [];
  for (let x = Math.ceil(x0); x <= x1; x++) {
    const d = new Date(parseKey(addDays(start, x)));
    if (d.getUTCDate() === 1) out.push({ x, label: MESES[d.getUTCMonth()] });
  }
  return out;
}

export function adjustmentsText(adj) {
  const parts = [];
  if (adj.pasta) parts.push(`pasta ${signed(adj.pasta, 0)} g`);
  if (adj.aceite) parts.push(`aceite ${signed(adj.aceite, 0)} g`);
  if (adj.maintKcal) parts.push(`${signed(adj.maintKcal, 0)} kcal`);
  return parts.join(', ');
}

export function renderProgress(root, app) {
  const today = todayKey();
  const s = state.settings;
  const start = s.startDate;
  const weights = weightList();
  const sem = semaforo({ weights, days: state.days, settings: s, adjustments: state.adjustments, todayKey: today });
  const semInfo = SEM[sem.state];
  const adjText = adjustmentsText(state.adjustments);

  // Peso
  const last = weights.at(-1);
  const avgs = weeklyAverages(weights, start);
  const avgWeeks = Object.keys(avgs).map(Number).sort((a, b) => a - b);
  const lastAvgWeek = avgWeeks.at(-1);
  const vsTarget = lastAvgWeek ? avgs[lastAvgWeek] - targetWeight(addDays(start, (lastAvgWeek - 1) * 7 + 3), s) : null;

  // Calendario
  const st = streakFor(today);
  const nWeeks = Math.max(s.weeks, Math.min(planWeek(today, start), 60));
  let cal = '';
  for (let w = 1; w <= nWeeks; w++) {
    for (let d = 0; d < 7; d++) {
      const k = addDays(start, (w - 1) * 7 + d);
      let cls = diffDays(today, k) > 0 ? 'future' : st.states[k] ?? 'future';
      if (cls === 'ok') { const r = resultFor(k); if (r.done === r.required) cls = 'full'; }
      if (k === today && cls !== 'ok' && cls !== 'full') cls += ' today';
      cal += `<i class="${cls}" title="${fmtDay(k)}"></i>`;
    }
  }
  const okDays = Object.values(st.states).filter((v) => v === 'ok').length;
  const pastDays = Object.keys(st.states).length;

  // Medidas
  const measures = measureList();
  const mRows = MEASURES.map(([k, label]) => {
    const latest = [...measures].reverse().find((m) => m[k] != null);
    const first = s.start?.[k];
    const delta = latest && first != null ? latest[k] - first : null;
    return `<tr><td>${label}</td><td class="r">${first != null ? fmtNum(first, 1) : '—'}</td>
      <td class="r">${latest ? fmtNum(latest[k], 1) : '—'}</td>
      <td class="r ${delta != null && delta < 0 ? 'delta-good' : 'delta-flat'}">${delta != null ? signed(delta) : ''}</td></tr>`;
  }).join('');

  // Fotos
  const photos = [...state.photos].sort((a, b) => diffDays(b.date, a.date));
  const opt = (sel) => photos.map((p) => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${fmtShort(p.date)}</option>`).join('');
  const before = photos.find((p) => p.id === compareIds.before) ?? photos[0];
  const after = photos.find((p) => p.id === compareIds.after) ?? photos.at(-1);
  const compare = photos.length >= 2
    ? `<div class="grid-2">
        <label class="field"><span>Antes</span><select class="input" data-cmp="before">${opt(before.id)}</select></label>
        <label class="field"><span>Después</span><select class="input" data-cmp="after">${opt(after.id)}</select></label>
      </div>
      <div class="compare-slider" style="margin-top:10px">
        <img src="${photoURL(before)}" alt="Antes, ${fmtDay(before.date)}">
        <img data-after src="${photoURL(after)}" alt="Después, ${fmtDay(after.date)}" style="clip-path:inset(0 0 0 50%)">
        <span class="cs-line" style="left:50%"></span>
        <span class="cs-tag l">${fmtShort(before.date)}</span><span class="cs-tag r">${fmtShort(after.date)}</span>
        <input type="range" min="0" max="100" value="50" aria-label="Desliza para comparar antes y después">
      </div>` : '';
  const grid = photos.length
    ? `<div class="photos" style="margin-top:10px">${[...photos].reverse().map((p) => `<button type="button" data-photo-id="${p.id}" aria-label="Foto del ${fmtDay(p.date)}">
        <img src="${photoURL(p)}" alt="" loading="lazy"><span class="date">${fmtShort(p.date)}</span></button>`).join('')}</div>`
    : '<p class="empty">Aún no hay fotos. Una cada 4 semanas, con la misma luz y postura.</p>';

  // Fuerza
  const lifts = { 'Press banca': [], Prensa: [] };
  for (const w of Object.values(state.workouts).sort((a, b) => diffDays(b.date, a.date))) {
    for (const ex of w.exercises) {
      if (!(ex.name in lifts)) continue;
      const best = Math.max(0, ...ex.sets.filter((x) => x.kg > 0 && x.reps > 0).map((x) => epley(x.kg, x.reps)));
      if (best) lifts[ex.name].push({ x: diffDays(start, w.date), y: Math.round(best * 2) / 2, date: w.date });
    }
  }
  const hasLifts = lifts['Press banca'].length + lifts.Prensa.length > 0;

  // Carrera
  const runs = runList();
  const bestKm = Math.max(0, ...runs.map((r) => r.km ?? 0));

  // Sueño
  const sleeps = Object.values(state.days).filter((d) => d.sleep != null && diffDays(d.date, today) >= 0 && diffDays(d.date, today) < 7);
  const sleepAvg = sleeps.length ? sleeps.reduce((a, d) => a + d.sleep, 0) / sleeps.length : null;
  const sleepOk = sleeps.filter((d) => d.sleep >= 7).length;

  const medals = currentMedals();

  root.innerHTML = `
    <h1>Progreso</h1>
    <section class="card">
      <div class="sem-card">
        <span class="sem-light" style="background:${semInfo.color};--glow:${sem.state === 'espera' ? 'transparent' : semInfo.color}"></span>
        <div><h2>Semáforo: ${semInfo.title}</h2><p style="margin-top:4px">${esc(sem.message)}</p>
          ${sem.ritmo != null ? `<p class="muted small" style="margin-top:4px">Ritmo: ${fmtNum(sem.ritmo, 2)} kg por semana (semana ${sem.week})</p>` : ''}</div>
      </div>
      ${sem.action ? `<button class="btn primary block" type="button" data-apply style="margin-top:14px">${ACTION[sem.action.type]}</button>` : ''}
      ${adjText ? `<p class="muted small" style="margin-top:10px">Ajustes ya aplicados al menú: ${esc(adjText)}.</p>` : ''}
      <details style="margin-top:10px"><summary class="muted small">Cómo funciona</summary>
        <ul class="bullets small muted" style="margin-top:8px">
          <li>Empieza en la semana 3. Ritmo = (media de hace 2 semanas − media actual) / 2.</li>
          <li>Verde: baja de 0,5 a 1,2 kg por semana. Una sola semana por encima de 1,2 sigue en verde.</li>
          <li>Gris: baja menos de 0,5 kg por semana.</li>
          <li>Amarillo: más de 1,2 kg por semana, 2 semanas seguidas.</li>
          <li>Rojo: 3 semanas sin bajar cumpliendo el menú el 80 % de los días. Manda sobre el gris. El recorte se aplica una sola vez.</li>
        </ul></details>
    </section>

    <section class="card">
      <div class="card-head"><h2>Peso</h2><button class="btn small" type="button" data-weight>${icon('plus')} Peso</button></div>
      <div class="stat-row">
        <div class="stat"><b>${last ? fmtNum(last.kg, 1) : '—'}</b><span>Último (kg)</span></div>
        <div class="stat"><b>${last ? signed(last.kg - s.startWeight) : '—'}</b><span>Desde el inicio</span></div>
        <div class="stat"><b>${last ? fmtNum(Math.max(0, last.kg - s.goal), 1) : '—'}</b><span>Faltan (kg)</span></div>
      </div>
      ${vsTarget != null ? `<p class="small muted" style="margin-top:10px">Media de la semana ${lastAvgWeek}: <b style="color:var(--ink)">${fmtNum(avgs[lastAvgWeek], 1)} kg</b>, ${Math.abs(vsTarget) < 0.05 ? 'justo en la línea objetivo' : `${fmtNum(Math.abs(vsTarget), 1)} kg ${vsTarget > 0 ? 'por encima de' : 'por debajo de'} la línea objetivo`}.</p>` : ''}
      <p class="small" data-projection style="margin-top:8px;color:var(--flame);font-weight:600">${esc(projectionText(today))}</p>
      <div class="fig" id="fig-weight"></div>
      <div class="chart-legend"><span style="--c:var(--lime)">Media semanal</span><span style="--c:#6b7a73">Cada pesada</span><span class="dash" style="--c:var(--flame)">Objetivo</span></div>
      ${weights.length ? `<details style="margin-top:10px"><summary class="muted small">Todas las pesadas (${weights.length})</summary>
        <table class="data" style="margin-top:6px"><tbody>${[...weights].reverse().map((w) => `<tr><td>${fmtDay(w.date)}</td><td class="r">${fmtNum(w.kg, 1)} kg</td>
          <td class="r"><button class="icon-btn" type="button" data-delw="${esc(w.date)}" aria-label="Borrar el peso del ${fmtDay(w.date)}">${icon('trash')}</button></td></tr>`).join('')}</tbody></table></details>` : ''}
    </section>

    ${summaryWeek(today) >= 1 ? `<button class="btn block" type="button" data-summary style="margin-top:12px">Resumen de la semana ${summaryWeek(today)}</button>` : ''}

    <section class="card">
      <div class="card-head"><h2>Calendario</h2><span class="chip">${okDays} de ${pastDays} días</span></div>
      <p class="small" data-streak style="margin:-4px 0 10px;color:var(--flame);font-weight:700">Racha ${st.streak} · récord ${st.best}</p>
      <div class="cal-wrap"><div class="cal-days">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<span>${dayLetter(i)}</span>`).join('')}</div>
        <div class="cal" style="grid-template-columns:repeat(${nWeeks},minmax(0,1fr))">${cal}</div></div>
      <div class="legend"><span><i style="background:var(--lime);box-shadow:inset 0 0 0 2px #e4ffc2"></i>Completo</span><span><i style="background:var(--lime)"></i>Cumplido</span>
        <span><i style="border:2px solid var(--ice)"></i>Comodín</span><span><i style="background:var(--fail)"></i>Fallado</span></div>
    </section>

    <section class="card">
      <h2>Medallas</h2>
      <div class="medals">${medals.map((m) => `<div class="medal ${m.date ? '' : 'off'}">${medalSVG(m.short, !!m.date)}<b>${esc(m.label)}</b>
        <span>${m.date ? fmtShort(m.date) : 'Pendiente'}</span></div>`).join('')}</div>
    </section>

    <section class="card">
      <div class="card-head"><h2>Medidas</h2><button class="btn small" type="button" data-measure>${icon('plus')} Medir</button></div>
      <table class="data"><thead><tr><th>cm</th><th class="r">Inicio</th><th class="r">Última</th><th class="r">Cambio</th></tr></thead><tbody>${mRows}</tbody></table>
      <p class="muted small" style="margin-top:8px">Cintura y cadera cada 2 semanas; pecho, barriga y muslo cada 4.</p>
    </section>

    <section class="card">
      <div class="card-head"><h2>Fotos</h2>
        <label class="btn small">${icon('camera')} Foto<input type="file" accept="image/*" hidden data-add-photo></label></div>
      ${compare}${grid}
    </section>

    <section class="card">
      <h2>Fuerza</h2>
      ${hasLifts ? `<div class="fig short" id="fig-lifts"></div>
        <div class="chart-legend"><span style="--c:var(--flame)">Press banca</span><span style="--c:var(--ice)">Prensa</span></div>
        <p class="muted small" style="margin-top:6px">Máximo estimado de cada sesión: kg × (1 + reps / 30).${s.start?.banca ? ` Banca al empezar: ${fmtNum(s.start.banca, 0)} kg.` : ''}</p>`
        : `<p class="empty">Apunta series y kilos al marcar el entreno y aquí verás cómo suben la banca y la prensa.</p>`}
    </section>

    <section class="card">
      <h2>Carrera</h2>
      <div class="stat-row">
        <div class="stat"><b>${bestKm ? fmtNum(bestKm, 1) : '—'}</b><span>Mejor (km)</span></div>
        <div class="stat"><b>${runs.length}</b><span>Carreras</span></div>
        <div class="stat"><b>${s.start?.carrera != null ? fmtNum(s.start.carrera, 1) : '—'}</b><span>Al empezar (km)</span></div>
      </div>
      ${runs.length >= 2 ? '<div class="fig short" id="fig-runs"></div>' : ''}
      ${runs.length ? `<table class="data" style="margin-top:10px"><tbody>${[...runs].reverse().slice(0, 6).map((r) => `<tr><td>${fmtDay(r.date)}</td>
        <td class="r">${r.min != null ? `${r.min} min` : ''}</td><td class="r">${r.km != null ? `${fmtNum(r.km, 1)} km` : ''}</td></tr>`).join('')}</tbody></table>` : ''}
    </section>

    <section class="card">
      <h2>Sueño</h2>
      ${sleepAvg != null ? `<div class="stat-row" style="grid-template-columns:repeat(2,minmax(0,1fr))">
        <div class="stat"><b>${fmtNum(sleepAvg, 1)} h</b><span>Media de 7 días</span></div>
        <div class="stat"><b>${sleepOk} de ${sleeps.length}</b><span>Noches de 7 h o más</span></div></div>`
        : '<p class="empty">Apunta las horas en Hoy y aquí verás la media.</p>'}
    </section>`;

  drawWeight(root.querySelector('#fig-weight'), weights, avgs, s, today);
  if (hasLifts) drawLifts(root.querySelector('#fig-lifts'), lifts, s);
  if (runs.length >= 2) drawRuns(root.querySelector('#fig-runs'), runs, s);

  root.onclick = async (e) => {
    const t = e.target.closest('button');
    if (!t) return;
    if ('apply' in t.dataset) return applyAction(sem, app);
    if ('summary' in t.dataset) return openSummary(summaryWeek(today));
    if ('weight' in t.dataset) return weightSheet(today, app);
    if ('measure' in t.dataset) return measureSheet(today, app);
    if (t.dataset.delw) {
      if (await confirmSheet({ title: 'Borrar peso', text: `¿Borrar el peso del ${fmtDay(t.dataset.delw)}?`, ok: 'Borrar', danger: true })) {
        await setWeight(t.dataset.delw, null);
        app.render();
      }
      return undefined;
    }
    if (t.dataset.photoId) return photoSheet(Number(t.dataset.photoId), app);
    return undefined;
  };
  root.oninput = (e) => {
    if (!e.target.matches('.compare-slider input[type=range]')) return;
    const v = Number(e.target.value);
    const box = e.target.closest('.compare-slider');
    box.querySelector('[data-after]').style.clipPath = `inset(0 0 0 ${v}%)`;
    box.querySelector('.cs-line').style.left = `${v}%`;
  };
  root.onchange = async (e) => {
    if (e.target.matches('[data-cmp]')) {
      compareIds = { ...compareIds, [e.target.dataset.cmp]: Number(e.target.value) };
      app.render();
      return;
    }
    if (!e.target.matches('[data-add-photo]')) return;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await addPhoto(today, await shrinkPhoto(file));
      toast('Foto guardada.');
    } catch (err) {
      toast(err.message || 'No se pudo guardar la foto.');
    }
    app.render();
  };
}

function drawWeight(fig, weights, avgs, s, today) {
  const start = s.startDate;
  const xs = weights.map((w) => diffDays(start, w.date));
  const x0 = Math.min(0, ...xs);
  const x1 = Math.max(182, ...xs.map((x) => x + 3), diffDays(start, today));
  const target = [{ x: 0, y: s.startWeight }, { x: 182, y: s.goal }];
  if (x1 > 182) target.push({ x: x1, y: s.goal });
  const avgPts = Object.entries(avgs).map(([w, y]) => ({ x: (Number(w) - 1) * 7 + 3, y })).sort((a, b) => a.x - b.x);
  const ys = [s.startWeight, s.goal, ...weights.map((w) => w.kg)];
  const lo = Math.floor(Math.min(...ys) - 1);
  const hi = Math.ceil(Math.max(...ys) + 1);
  const step = hi - lo > 20 ? 5 : 2;
  mountChart(fig, {
    label: 'Peso por semana frente a la línea objetivo',
    x: [x0, x1],
    y: [lo, hi],
    yTicks: niceTicks(lo, hi, step),
    xTicks: monthTicks(start, x0, x1),
    marker: { x: diffDays(start, today), label: 'hoy' },
    series: [
      { points: target, color: 'var(--flame)', width: 1.5, dash: '5 5', end: fmtNum(s.goal, 0) },
      { points: weights.map((w) => ({ x: diffDays(start, w.date), y: w.kg })), color: '#6b7a73', line: false, dots: 2.5, dotOpacity: 0.9 },
      { points: avgPts, color: 'var(--lime)', width: 3, dots: 3.5, end: avgPts.length ? fmtNum(avgPts.at(-1).y, 1) : undefined },
    ],
  });
}

function drawLifts(fig, lifts, s) {
  const all = [...lifts['Press banca'], ...lifts.Prensa];
  const lo = Math.floor(Math.min(...all.map((p) => p.y)) / 10) * 10 - 10;
  const hi = Math.ceil(Math.max(...all.map((p) => p.y)) / 10) * 10 + 10;
  const x1 = Math.max(182, ...all.map((p) => p.x));
  mountChart(fig, {
    label: 'Máximo estimado de press banca y prensa',
    x: [0, x1], y: [lo, hi],
    yTicks: niceTicks(lo, hi, hi - lo > 80 ? 40 : 20),
    xTicks: monthTicks(s.startDate, 0, x1),
    series: [
      { points: lifts['Press banca'], color: 'var(--flame)', dots: 3, end: lifts['Press banca'].length ? fmtNum(lifts['Press banca'].at(-1).y, 0) : undefined },
      { points: lifts.Prensa, color: 'var(--ice)', dots: 3, end: lifts.Prensa.length ? fmtNum(lifts.Prensa.at(-1).y, 0) : undefined },
    ],
  });
}

function drawRuns(fig, runs, s) {
  const pts = runs.filter((r) => r.km != null).map((r) => ({ x: diffDays(s.startDate, r.date), y: r.km }));
  if (pts.length < 2) { fig.remove(); return; }
  const hi = Math.max(6, Math.ceil(Math.max(...pts.map((p) => p.y))) + 1);
  const x1 = Math.max(182, ...pts.map((p) => p.x));
  mountChart(fig, {
    label: 'Kilómetros por carrera',
    x: [0, x1], y: [0, hi],
    yTicks: niceTicks(0, hi, hi > 8 ? 2 : 1),
    xTicks: monthTicks(s.startDate, 0, x1),
    series: [
      { points: [{ x: 0, y: 5 }, { x: x1, y: 5 }], color: 'var(--flame)', width: 1.5, dash: '5 5', end: '5 km' },
      { points: pts, color: 'var(--ice)', dots: 3, end: `${fmtNum(pts.at(-1).y, 1)}` },
    ],
  });
}

async function applyAction(sem, app) {
  const a = sem.action;
  const adj = state.adjustments;
  const text = {
    'mas-pasta': 'Se añadirán 50 g de pasta en seco a la comida de cada día.',
    recorte: 'Se quitarán 40 g de pasta y 5 g de aceite al día. Este recorte solo se puede aplicar una vez.',
    'mas-kcal': 'Se sumarán 200 kcal al día. Por ejemplo, 50 g más de pasta o 30 g de almendras.',
  }[a.type];
  if (!(await confirmSheet({ title: 'Ajustar el menú', text, ok: 'Aplicar' }))) return;
  if (a.type === 'mas-pasta') await saveAdjustments({ pasta: adj.pasta + 50, yellowWeeks: [...adj.yellowWeeks, a.week] });
  if (a.type === 'recorte' && adj.cutWeek == null) await saveAdjustments({ pasta: adj.pasta - 40, aceite: adj.aceite - 5, cutWeek: a.week });
  if (a.type === 'mas-kcal') await saveAdjustments({ maintKcal: adj.maintKcal + 200, maintWeeks: [...adj.maintWeeks, a.week] });
  toast('Menú ajustado. Lo verás en Plan.');
  app.render();
}

function photoSheet(id, app) {
  const p = state.photos.find((x) => x.id === id);
  if (!p) return;
  openSheet({
    title: `Foto · ${fmtDay(p.date)}`,
    content: `<img class="photo-full" src="${photoURL(p)}" alt="Foto del ${fmtDay(p.date)}">
      <button class="btn danger block" type="button" data-del>${icon('trash')} Borrar foto</button>`,
    onMount: ({ el, close }) => {
      el.querySelector('[data-del]').addEventListener('click', async () => {
        close();
        if (await confirmSheet({ title: 'Borrar foto', text: 'La foto se borrará de este móvil.', ok: 'Borrar', danger: true })) {
          await deletePhoto(id);
          app.render();
        }
      });
    },
  });
}
