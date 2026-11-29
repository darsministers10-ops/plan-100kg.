// Pantalla Hoy: marcar el día con un toque.
import {
  state, getDay, saveDay, setWeight, saveWorkout, saveRun, deleteRun, saveFlags, addEvent, addPhoto,
  saveMeasure, resultFor, streakFor, currentMedals, lastWeight, weightList,
} from '../state.js';
import { habitsFor, doneMap, remindersFor, freeMealUsed, runFor, semaforo, menuFor } from '../rules.js';
import { todayKey, addDays, diffDays, fmtDay, planWeek, weekDays, weekday, dayLetter, fmtNum, parseNum } from '../dates.js';
import { ROUTINES, DAY_PLAN, SAFETY, RUN_NOTES } from '../plan-data.js';
import { esc, icon } from './html.js';
import { openSheet, toast } from './sheet.js';
import { confetti } from './confetti.js';
import { shrinkPhoto } from './photo-util.js';
import { medalSVG } from './medal.js';
import { startRunTimer } from './run-timer.js';
import { summaryBanner, openSummary } from './summary.js';
import { helloText } from './welcome.js';
import { phraseFor } from '../phrases.js';
import { songFor, spotifyURL } from '../songs.js';

const RING_R = 80;
const RING_C = 2 * Math.PI * RING_R;
let viewKey = null;
let seenToday = null;
let ring = { key: null, ratio: 0 };
let popId = null;

const fmtH = (h) => `${fmtNum(h, Number.isInteger(h) ? 0 : 1)} h`;
const fmtKg = (kg) => `${fmtNum(kg, 1)} kg`;

function minKey(today) {
  const start = state.settings.startDate;
  return diffDays(start, today) < 0 ? today : start;
}

export function renderToday(root, app) {
  const today = todayKey();
  if (seenToday !== today) { viewKey = today; seenToday = today; }
  if (!viewKey || diffDays(viewKey, today) < 0 || diffDays(minKey(today), viewKey) < 0) viewKey = today;

  const s = state.settings;
  const start = s.startDate;
  const key = viewKey;
  const day = getDay(key);
  const habits = habitsFor(key);
  const done = doneMap(key, day, !!state.weights[key]);
  const res = resultFor(key);
  const st = streakFor(today);
  const week = planWeek(key, start);
  const isToday = key === today;
  const before = diffDays(start, key) < 0;
  const wd = weekday(key);
  const plan = DAY_PLAN[wd];

  const eyebrow = isToday ? helloText() : key === addDays(today, -1) ? 'Ayer' : 'Día pasado';
  const weekLabel = before
    ? `El plan empieza el ${fmtDay(start)}`
    : week > s.weeks ? 'Plan terminado: modo mantenimiento' : `Semana ${week} de ${s.weeks}`;

  const ratio = res.required ? res.done / res.required : 0;
  const fromRatio = ring.key === key ? ring.ratio : ratio;
  ring = { key, ratio };
  const full = res.required > 0 && res.done === res.required;
  const centerSub = full ? '<b class="won">Día completo</b>'
    : res.cumplido ? '<b class="won">Día cumplido</b>' : `Faltan ${res.missing}`;

  const subFor = (h) => {
    switch (h.id) {
      case 'menu': return day.freeMeal ? 'Hoy con comida libre' : `${menuFor(key, state.adjustments).totals.kcal} kcal`;
      case 'sueno': return day.sleep != null ? `${fmtH(day.sleep)} anoche` : 'Toca para apuntar las horas';
      case 'peso': return state.weights[key] ? fmtKg(state.weights[key].kg) : 'Toca para apuntar';
      case 'tupper': return 'Tupper en la bolsa con acumuladores';
      case 'creatina': return 'Con agua, a la hora que quieras';
      case 'cocinar': return wd === 6 ? 'Para lunes a miércoles' : 'Para jueves a sábado';
      case 'entreno': {
        if (plan.kind === 'gym') {
          const w = state.workouts[key];
          return w ? `${w.exercises.filter((e) => e.sets.length).length} ejercicios apuntados` : plan.train;
        }
        if (plan.kind === 'run') {
          const r = state.runs[key];
          return r ? [r.min && `${r.min} min`, r.km && `${fmtNum(r.km, 1)} km`].filter(Boolean).join(' · ') : `Semana ${Math.max(week, 1)}: ${runFor(week)}`;
        }
        return plan.train;
      }
      default: return '';
    }
  };
  const opensSheet = (h) => h.id === 'sueno' || h.id === 'peso' || (h.id === 'entreno' && (plan.kind === 'gym' || plan.kind === 'run'));

  const habitRows = habits.map((h) => `
    <li><button type="button" class="habit ${done[h.id] ? 'done' : ''} ${popId === h.id ? 'pop' : ''}" data-habit="${h.id}" aria-pressed="${done[h.id]}">
      <span class="box">${icon('check')}</span>
      <span class="name">${esc(h.label)}<span class="sub">${esc(subFor(h))}</span></span>
      ${h.optional ? '<span class="tag">opcional</span>' : opensSheet(h) ? icon('right', 'more') : '<span></span>'}
    </button></li>`).join('');
  popId = null;

  const usedFree = freeMealUsed(key, state.days, start);
  const stripWeek = Math.max(week, 1);
  const strip = weekDays(stripWeek, start).map((k, i) => {
    const future = diffDays(today, k) > 0;
    const cls = future ? 'future' : st.states[k] ?? 'future';
    const off = future || diffDays(minKey(today), k) < 0;
    return `<button type="button" class="${cls} ${k === key ? 'sel' : ''}" data-goto="${k}" ${off ? 'disabled' : ''} aria-label="${fmtDay(k)}">
      ${dayLetter(i)}<span class="dot"></span></button>`;
  }).join('');

  const banners = [];
  if (isToday && before) {
    const n = diffDays(today, start);
    banners.push(`<div class="banner lime"><p><b>El plan empieza el ${fmtDay(start)}${n === 1 ? ', mañana' : `, en ${n} días`}.</b>
      Puedes probar a marcar: estos días no cuentan para la racha.</p></div>`);
  }
  if (isToday) {
    const sb = summaryBanner(today);
    if (sb) banners.push(sb);
  }
  if (!state.flags.medicalDone) {
    banners.push(`<div class="banner warn inline"><p class="grow">${esc(SAFETY.medical)}</p>
      <button class="btn small" type="button" data-act="medical">Hecho</button></div>`);
  }
  if (isToday) {
    const sem = semaforo({ weights: weightList(), days: state.days, settings: s, adjustments: state.adjustments, todayKey: today });
    if (['gris', 'amarillo', 'rojo', 'profesional'].includes(sem.state) || (sem.state === 'mantenimiento' && sem.action)) {
      const color = { gris: 'var(--gris)', amarillo: 'var(--amarillo)', rojo: 'var(--rojo)', profesional: 'var(--rojo)', mantenimiento: 'var(--verde)' }[sem.state];
      banners.push(`<a class="banner inline" href="#progreso"><span class="sem-dot" style="background:${color}"></span>
        <p class="grow"><b>Semáforo:</b> ${esc(sem.message)}</p>${icon('right')}</a>`);
    }
  }
  const lastExport = state.flags.lastExport;
  if (isToday && diffDays(start, today) >= 13 && (!lastExport || diffDays(lastExport, today) >= 14)) {
    banners.push(`<a class="banner inline" href="#ajustes"><p class="grow">Haz una copia de seguridad: los datos solo están en este móvil.</p>${icon('right')}</a>`);
  }
  const rem = remindersFor(key, start, { measures: Object.values(state.measures), photos: state.photos });
  const ids = rem.map((r) => r.id);
  const todo = [];
  if (ids.includes('medir2') || ids.includes('medir4')) {
    const what = ids.includes('medir2') && ids.includes('medir4') ? 'cintura, cadera, pecho, barriga y muslo'
      : ids.includes('medir2') ? 'cintura y cadera' : 'pecho, barriga y muslo';
    todo.push(`<div class="todo"><p>Medir ${what}</p><button class="btn small" type="button" data-act="measure">Apuntar</button></div>`);
  }
  if (ids.includes('foto')) {
    todo.push(`<div class="todo"><p>Foto del mes, con la misma luz y postura</p>
      <label class="btn small">${icon('camera')} Foto<input type="file" accept="image/*" hidden data-photo></label></div>`);
  }
  const navidad = rem.find((r) => r.id === 'navidad');
  if (navidad) todo.push(`<div class="todo"><p>${esc(navidad.text)}</p></div>`);

  root.innerHTML = `
    <header class="today-head">
      <div><div class="eyebrow">${esc(eyebrow)}</div><h1>${esc(fmtDay(key))}</h1><p class="muted small">${esc(weekLabel)}</p></div>
      <div class="streak ${st.streak ? '' : 'off'}" role="img" aria-label="Racha: ${st.streak} días">${icon('flame')}<span class="num">${st.streak}</span></div>
    </header>
    ${isToday ? `<p class="phrase" data-phrase>${esc(phraseFor(today))}</p>` : ''}
    <div class="day-nav">
      <button class="icon-btn" type="button" data-act="prev" aria-label="Día anterior" ${diffDays(minKey(today), key) <= 0 ? 'disabled' : ''}>${icon('left')}</button>
      <span class="label">${isToday ? `${plan.busy}` : `<button class="btn small ghost" type="button" data-act="today">Volver a hoy</button>`}</span>
      <button class="icon-btn" type="button" data-act="next" aria-label="Día siguiente" ${isToday ? 'disabled' : ''}>${icon('right')}</button>
    </div>
    ${banners.join('')}
    <div class="ring-wrap">
      <svg class="ring" viewBox="0 0 188 188" aria-hidden="true">
        <circle class="track" cx="94" cy="94" r="${RING_R}"/>
        <circle class="prog" cx="94" cy="94" r="${RING_R}" stroke-dasharray="${RING_C}" stroke-dashoffset="${RING_C * (1 - fromRatio)}"/>
      </svg>
      <div class="ring-center" role="img" aria-label="${res.done} de ${res.required} hábitos"><strong>${res.done}/${res.required}</strong><span>${centerSub}</span></div>
    </div>
    <ul class="habits">${habitRows}</ul>
    <div class="btn-row">
      <button class="btn ${day.freeMeal ? 'primary' : ''}" type="button" data-act="free" ${usedFree && !day.freeMeal ? 'disabled' : ''}>
        ${icon('meal')} ${day.freeMeal ? 'Comida libre hoy' : usedFree ? 'Libre ya usada' : 'Comida libre'}</button>
      <button class="btn" type="button" data-act="weight">${icon('scale')} Apuntar peso</button>
    </div>
    ${isToday ? songLink(today) : ''}
    ${todo.length ? `<section class="card"><h2>Esta semana toca</h2>${todo.join('')}</section>` : ''}
    <section class="card">
      <div class="card-head"><h2>Semana ${stripWeek}</h2>
        <span class="chip" style="color:var(--ice)">${st.comodinUsedThisWeek ? 'Comodín usado' : 'Comodín disponible'}</span></div>
      <div class="week-strip">${strip}</div>
      <div class="legend"><span><i style="background:var(--lime)"></i>Cumplido</span>
        <span><i style="border:2px solid var(--ice)"></i>Comodín</span><span><i style="background:var(--fail)"></i>Fallado</span></div>
    </section>
    <button class="btn ghost block" type="button" data-act="dizzy" style="margin-top:16px">${icon('alert')} Mareo o flojera</button>`;

  const prog = root.querySelector('.ring .prog');
  if (fromRatio !== ratio) requestAnimationFrame(() => requestAnimationFrame(() => { prog.style.strokeDashoffset = RING_C * (1 - ratio); }));

  root.onclick = async (e) => {
    const t = e.target.closest('button, [data-goto]');
    if (!t || t.disabled) return;
    if (t.dataset.habit) return onHabit(t.dataset.habit, key, plan, app);
    if (t.dataset.goto) { viewKey = t.dataset.goto; return app.render(); }
    switch (t.dataset.act) {
      case 'prev': viewKey = addDays(key, -1); return app.render();
      case 'next': viewKey = addDays(key, 1); return app.render();
      case 'today': viewKey = today; return app.render();
      case 'free': return withCelebration(key, app, async () => {
        if (day.freeMeal) await saveDay(key, { freeMeal: false });
        else { await saveDay(key, { freeMeal: true }); toast('Comida libre apuntada: cuenta como menú cumplido.'); }
        popId = 'menu';
      });
      case 'weight': return weightSheet(key, app);
      case 'medical': await saveFlags({ medicalDone: true }); toast('Chequeo apuntado.'); return app.render();
      case 'measure': return measureSheet(key, app);
      case 'dizzy': return dizzySheet(key);
      case 'summary': return openSummary(Number(t.dataset.week));
      default: return undefined;
    }
  };
  root.onchange = async (e) => {
    if (!e.target.matches('[data-photo]')) return;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await addPhoto(key, await shrinkPhoto(file));
      toast('Foto guardada.');
    } catch (err) {
      toast(err.message || 'No se pudo guardar la foto.');
    }
    app.render();
  };
}

/** Guarda un cambio y celebra si el día se completa o llega a cumplido. */
async function withCelebration(key, app, change) {
  const before = resultFor(key);
  const medalsBefore = new Set(currentMedals().filter((m) => m.date).map((m) => m.id));
  await change();
  app.render();
  const after = resultFor(key);
  const ringEl = document.querySelector('.ring-wrap');
  if (after.required && after.done === after.required && before.done < before.required) {
    confetti(ringEl);
    toast('Día completo. ¡Bien hecho!');
  } else if (after.cumplido && !before.cumplido) {
    toast('Día cumplido. La racha sigue.');
  }
  const fresh = currentMedals().filter((m) => m.date && !medalsBefore.has(m.id));
  if (fresh.length) medalSheet(fresh);
}

async function onHabit(id, key, plan, app) {
  if (id === 'sueno') return sleepSheet(key, app);
  if (id === 'peso') return weightSheet(key, app);
  if (id === 'entreno' && plan.kind === 'gym') return workoutSheet(key, app);
  if (id === 'entreno' && plan.kind === 'run') return runSheet(key, app);
  const day = getDay(key);
  const isDone = doneMap(key, day, !!state.weights[key])[id];
  popId = id;
  return withCelebration(key, app, () => saveDay(key, id === 'menu' && isDone ? { habits: { menu: false }, freeMeal: false } : { habits: { [id]: !isDone } }));
}

function sleepSheet(key, app) {
  const cur = getDay(key).sleep;
  const opts = [5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10];
  openSheet({
    title: 'Horas de sueño',
    content: `<p class="muted">¿Cuánto dormiste anoche? Cuenta con 7 h o más.</p>
      <div class="chips">${opts.map((h) => `<button type="button" class="chip chip-btn" data-h="${h}" aria-pressed="${cur === h}">${fmtH(h)}</button>`).join('')}</div>
      ${cur != null ? '<button type="button" class="btn ghost block" data-clear>Borrar horas</button>' : ''}`,
    onMount: ({ el, close }) => {
      el.addEventListener('click', (e) => {
        const b = e.target.closest('[data-h], [data-clear]');
        if (!b) return;
        close();
        popId = 'sueno';
        withCelebration(key, app, () => saveDay(key, { sleep: b.dataset.h ? Number(b.dataset.h) : null }));
      });
    },
  });
}

export function weightSheet(key, app) {
  const has = state.weights[key];
  const cur = has?.kg ?? lastWeight()?.kg ?? state.settings.startWeight ?? '';
  openSheet({
    title: `Peso · ${fmtDay(key)}`,
    content: `<p class="muted">En ayunas, después de ir al baño.</p>
      <div class="stepper">
        <button class="btn" type="button" data-step="-0.1" aria-label="Restar 0,1 kg">−</button>
        <input class="input big-input num" id="w-in" inputmode="decimal" autocomplete="off" value="${cur === '' ? '' : fmtNum(cur, 1)}" aria-label="Peso en kilos">
        <button class="btn" type="button" data-step="0.1" aria-label="Sumar 0,1 kg">+</button>
      </div>
      <p class="muted small" style="text-align:center">kg</p>
      <div class="btn-row">
        ${has ? '<button class="btn danger" type="button" data-del>Borrar</button>' : '<button class="btn ghost" type="button" data-close>Cancelar</button>'}
        <button class="btn primary" type="button" data-save>Guardar</button>
      </div>`,
    onMount: ({ el, close }) => {
      const input = el.querySelector('#w-in');
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.step) {
          const v = parseNum(input.value);
          input.value = fmtNum((Number.isNaN(v) ? 0 : v) + Number(b.dataset.step), 1);
        } else if ('del' in b.dataset) {
          close();
          popId = 'peso';
          await withCelebration(key, app, () => setWeight(key, null));
        } else if ('save' in b.dataset) {
          const kg = Math.round(parseNum(input.value) * 10) / 10;
          if (!(kg >= 30 && kg <= 300)) { toast('Escribe un peso entre 30 y 300 kg.'); return; }
          close();
          popId = 'peso';
          await withCelebration(key, app, () => setWeight(key, kg));
        }
      });
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') el.querySelector('[data-save]').click(); });
    },
  });
}

export function measureSheet(key, app) {
  const cur = state.measures[key] ?? {};
  const fields = [['cintura', 'Cintura'], ['cadera', 'Cadera'], ['pecho', 'Pecho'], ['barriga', 'Barriga'], ['muslo', 'Muslo']];
  openSheet({
    title: `Medidas · ${fmtDay(key)}`,
    content: `<p class="muted">En centímetros. Deja en blanco lo que no toque medir.</p>
      <div class="grid-2">${fields.map(([k, l]) => `<label class="field"><span>${l} (cm)</span>
        <input class="input num" inputmode="decimal" name="${k}" value="${cur[k] != null ? fmtNum(cur[k], 1) : ''}"></label>`).join('')}</div>
      <button class="btn primary block" type="button" data-save>Guardar medidas</button>`,
    onMount: ({ el, close }) => {
      el.querySelector('[data-save]').addEventListener('click', async () => {
        const vals = {};
        for (const [k] of fields) {
          const raw = el.querySelector(`[name="${k}"]`).value;
          if (raw.trim() === '') continue;
          const v = parseNum(raw);
          if (!(v >= 30 && v <= 250)) { toast(`Revisa ${k}: entre 30 y 250 cm.`); return; }
          vals[k] = Math.round(v * 10) / 10;
        }
        if (!Object.keys(vals).length) { toast('Apunta al menos una medida.'); return; }
        await saveMeasure(key, vals);
        close();
        toast('Medidas guardadas.');
        app.render();
      });
    },
  });
}

function lastSession(title, key) {
  return Object.values(state.workouts)
    .filter((w) => w.title === title && diffDays(w.date, key) > 0)
    .sort((a, b) => diffDays(b.date, a.date))
    .at(-1);
}

function workoutSheet(key, app) {
  const wd = weekday(key);
  const routine = ROUTINES[wd];
  const existing = state.workouts[key];
  const last = lastSession(routine.title, key);
  const isDone = !!getDay(key).habits.entreno;
  const exs = routine.exercises.map((ex) => {
    const mine = existing?.exercises.find((e) => e.name === ex.name);
    const prev = last?.exercises.find((e) => e.name === ex.name);
    const bump = !mine && prev?.easy && ex.unit !== 's' ? 2.5 : 0;
    const src = mine ?? prev;
    const sets = Array.from({ length: Math.max(ex.sets, mine?.sets.length ?? 0) }, (_, i) => {
      const s = src?.sets[i];
      const kg = s?.kg ?? (src ? src.sets.at(-1)?.kg : ex.kg);
      return { reps: s?.reps ?? ex.reps, kg: kg != null ? kg + bump : null };
    });
    let hint = '';
    if (bump) hint = 'Sube 2,5 kg: la última vez te sobraban repeticiones';
    else if (prev && !mine) {
      const top = Math.max(...prev.sets.map((x) => x.kg ?? 0));
      hint = top ? `Última vez: ${fmtNum(top, 1)} kg` : '';
    }
    return { ...ex, sets, hint, easy: !!mine?.easy };
  });
  openSheet({
    title: `Entreno: ${routine.title.toLowerCase()}`,
    content: `<p class="muted">${esc(DAY_PLAN[wd].train)}</p>
      ${exs.map((ex, i) => `<div class="ex">
        <div class="ex-head"><strong>${esc(ex.name)}${ex.key ? '<span class="key-ex">CLAVE</span>' : ''}</strong>
          <span class="muted small num">${ex.sets.length}×${ex.reps}${ex.unit === 's' ? ' s' : ''}${ex.kg ? ` · ${ex.kg} kg` : ''}</span></div>
        ${ex.hint ? `<div class="ex-hint">${esc(ex.hint)}</div>` : ''}
        <div class="sets">
          <div class="set"><b></b><b>${ex.unit === 's' ? 'segundos' : 'reps'}</b><b>${ex.unit === 's' ? '' : 'kg'}</b></div>
          ${ex.sets.map((s, j) => `<div class="set"><b>${j + 1}</b>
            <input class="input num" inputmode="numeric" data-r="${i}-${j}" value="${s.reps ?? ''}" aria-label="${esc(ex.name)}, serie ${j + 1}, ${ex.unit === 's' ? 'segundos' : 'repeticiones'}">
            ${ex.unit === 's' ? '<span></span>' : `<input class="input num" inputmode="decimal" data-k="${i}-${j}" value="${s.kg != null ? fmtNum(s.kg, s.kg % 1 ? 1 : 0) : ''}" placeholder="kg" aria-label="${esc(ex.name)}, serie ${j + 1}, kilos">`}
          </div>`).join('')}
        </div>
        ${ex.unit === 's' ? '' : `<label class="check-line"><input type="checkbox" data-e="${i}" ${ex.easy ? 'checked' : ''}> Me sobraban 2 repeticiones en todas</label>`}
      </div>`).join('')}
      ${songLink(key)}
      <div class="btn-row">
        <button class="btn ghost" type="button" data-quick>Hecho sin apuntar</button>
        <button class="btn primary" type="button" data-save>Guardar</button>
      </div>
      ${isDone || existing ? '<button class="btn ghost block" type="button" data-undo>Desmarcar entreno</button>' : ''}`,
    onMount: ({ el, close }) => {
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        popId = 'entreno';
        if ('quick' in b.dataset) {
          close();
          await withCelebration(key, app, () => saveDay(key, { habits: { entreno: true } }));
        } else if ('undo' in b.dataset) {
          close();
          await withCelebration(key, app, () => saveDay(key, { habits: { entreno: false } }));
        } else if ('save' in b.dataset) {
          const exercises = exs.map((ex, i) => ({
            name: ex.name,
            unit: ex.unit ?? null,
            key: !!ex.key,
            easy: !!el.querySelector(`[data-e="${i}"]`)?.checked,
            sets: ex.sets.map((_, j) => ({
              reps: parseNum(el.querySelector(`[data-r="${i}-${j}"]`).value),
              kg: ex.unit === 's' ? null : parseNum(el.querySelector(`[data-k="${i}-${j}"]`).value),
            })).filter((s) => s.reps > 0).map((s) => ({ reps: Math.round(s.reps), kg: Number.isNaN(s.kg) ? null : s.kg })),
          }));
          close();
          await withCelebration(key, app, async () => {
            await saveWorkout({ date: key, title: routine.title, exercises });
            await saveDay(key, { habits: { entreno: true } });
          });
        }
      });
    },
  });
}

function runSheet(key, app, guided = null) {
  const week = Math.max(planWeek(key, state.settings.startDate), 1);
  const cur = state.runs[key];
  const isDone = !!getDay(key).habits.entreno;
  const minVal = guided ? (guided.runSec ? Math.max(1, Math.round(guided.runSec / 60)) : '') : cur?.min ?? '';
  openSheet({
    title: 'Running',
    content: `${guided ? `<div class="banner lime"><p><b>${guided.completed ? '¡Sesión completa!' : 'Sesión guardada a medias.'}</b> Apunta los kilómetros si los sabes.</p></div>` : `
      <div class="note"><b>Semana ${week}:</b> ${esc(runFor(week))}</div>
      <button class="btn primary block" type="button" data-guided>${icon('right')} Empezar sesión guiada</button>
      ${songLink(key)}
      <p class="muted small">Te avisa con pitido y voz en cada cambio y deja la pantalla encendida. Mejor con auriculares.</p>
      <ul class="bullets muted small">${RUN_NOTES.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`}
      <div class="grid-2">
        <label class="field"><span>Minutos corriendo</span><input class="input num" inputmode="numeric" id="r-min" value="${minVal}"></label>
        <label class="field"><span>Kilómetros</span><input class="input num" inputmode="decimal" id="r-km" value="${cur?.km != null ? fmtNum(cur.km, 1) : ''}"></label>
      </div>
      <div class="btn-row">
        <button class="btn ghost" type="button" data-quick>Hecho sin apuntar</button>
        <button class="btn primary" type="button" data-save>Guardar</button>
      </div>
      ${isDone || cur ? '<button class="btn ghost block" type="button" data-undo>Desmarcar running</button>' : ''}`,
    onMount: ({ el, close }) => {
      el.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        popId = 'entreno';
        if ('guided' in b.dataset) {
          close();
          startRunTimer({ week, onFinish: (res) => runSheet(key, app, res) });
        } else if ('quick' in b.dataset) {
          close();
          await withCelebration(key, app, () => saveDay(key, { habits: { entreno: true } }));
        } else if ('undo' in b.dataset) {
          close();
          await withCelebration(key, app, async () => { await deleteRun(key); await saveDay(key, { habits: { entreno: false } }); });
        } else if ('save' in b.dataset) {
          const min = parseNum(el.querySelector('#r-min').value);
          const km = parseNum(el.querySelector('#r-km').value);
          if (Number.isNaN(min) && Number.isNaN(km)) { toast('Apunta minutos o kilómetros.'); return; }
          if ((!Number.isNaN(km) && !(km > 0 && km < 60)) || (!Number.isNaN(min) && !(min > 0 && min < 400))) { toast('Revisa los números.'); return; }
          close();
          await withCelebration(key, app, async () => {
            await saveRun({ date: key, min: Number.isNaN(min) ? null : Math.round(min), km: Number.isNaN(km) ? null : Math.round(km * 100) / 100 });
            await saveDay(key, { habits: { entreno: true } });
          });
        }
      });
    },
  });
}

async function dizzySheet(key) {
  await addEvent('mareo', key);
  const recent = state.events.filter((ev) => ev.type === 'mareo' && Math.abs(diffDays(ev.date, key)) < 14);
  openSheet({
    title: 'Mareo o flojera',
    content: `<div class="banner alert"><p><b>${esc(SAFETY.dizzy)}</b></p></div>
      ${recent.length >= 2 ? `<div class="banner alert"><p>${esc(SAFETY.dizzyRepeat)}</p></div>` : ''}
      <p class="muted">Si es fuerte o no se pasa, pide ayuda o llama al 112.</p>
      <button class="btn primary block" type="button" data-close>Entendido</button>`,
  });
}

function medalSheet(list) {
  openSheet({
    title: list.length > 1 ? '¡Medallas nuevas!' : '¡Medalla nueva!',
    content: `<div class="medals">${list.map((m) => `<div class="medal">${medalSVG(m.short)}<b>${esc(m.label)}</b></div>`).join('')}</div>
      <p class="muted" style="text-align:center">Queda guardada en Progreso.</p>
      <button class="btn primary block" type="button" data-close>Seguir</button>`,
    onMount: ({ el }) => confetti(el.querySelector('.medals')),
  });
}

/** Canción del día con enlace a Spotify (se abre fuera de la app). */
function songLink(key) {
  const song = songFor(key);
  return `<a class="song" data-song href="${esc(spotifyURL(song))}" target="_blank" rel="noopener">
    ${icon('music')}<span class="song-txt"><span class="muted small">Canción del día</span><b>${esc(song.title)}</b><span class="muted small">${esc(song.artist)}</span></span>
    <span class="song-cta">Spotify</span></a>`;
}
