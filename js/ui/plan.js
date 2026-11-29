// Pantalla Plan: menú, cocina, rutina y running de cada día.
import { state } from '../state.js';
import { menuFor, runFor } from '../rules.js';
import { todayKey, addDays, weekday, planWeek, dayLetter, dayName, fmtNum, weekStart, diffDays } from '../dates.js';
import { DAY_PLAN, ROUTINES, GYM_NOTES, RUN_PLAN, RUN_NOTES, COOKING, CREATINE } from '../plan-data.js';
import { esc } from './html.js';

let selected = null;
let seen = null;

const qtyText = (i) => (i.unit ? `${fmtNum(i.qty, i.qty % 1 ? 1 : 0)} ${i.unit}` : `${i.qty}`);

export function renderPlan(root, app) {
  const today = todayKey();
  if (seen !== today) { selected = weekday(today); seen = today; }
  const start = state.settings.startDate;
  // Fecha concreta del día elegido dentro de la semana actual (o la primera, antes de empezar)
  const anchor = diffDays(start, today) < 0 ? start : weekStart(today, start);
  const key = addDays(anchor, selected);
  const week = Math.max(planWeek(key, start), 1);
  const plan = DAY_PLAN[selected];
  const menu = menuFor(key, state.adjustments);
  const routine = ROUTINES[selected];
  const adj = state.adjustments;

  const meals = menu.meals.map((m) => `<div class="meal">
      <div class="meal-head">${esc(m.name)}<span>${Math.round(m.kcal)} kcal</span></div>
      <ul>${m.items.map((i) => {
        const d = i.key ? adj[i.key] : 0;
        return `<li${d ? ' class="adj"' : ''}>${qtyText(i)} ${esc(i.name)}${d ? ` (${d > 0 ? '+' : '−'}${Math.abs(d)} g por el semáforo)` : ''}</li>`;
      }).join('')}</ul></div>`).join('');

  let training = `<p>${esc(plan.train)}</p>`;
  if (routine) {
    training = `<p class="muted">${esc(plan.train)}</p>
      <table class="data" style="margin-top:8px"><tbody>${routine.exercises.map((ex) => `<tr><td>${esc(ex.name)}${ex.key ? '<span class="key-ex">CLAVE</span>' : ''}</td>
        <td class="r">${ex.sets}×${ex.reps}${ex.unit === 's' ? ' s' : ''}${ex.kg ? ` · ${ex.kg} kg` : ''}</td></tr>`).join('')}</tbody></table>
      <ul class="bullets small muted" style="margin-top:10px">${GYM_NOTES.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>`;
  } else if (plan.kind === 'run') {
    training = `<p class="muted">${esc(plan.train)}</p><div class="note" style="margin-top:8px"><b>Semana ${week}:</b> ${esc(runFor(week))}</div>`;
  }

  root.innerHTML = `
    <h1>Plan</h1>
    <div class="day-chips" style="margin-top:14px" role="group" aria-label="Día de la semana">
      ${[0, 1, 2, 3, 4, 5, 6].map((i) => `<button type="button" data-day="${i}" aria-pressed="${i === selected}" aria-label="${dayName(i)}">${dayLetter(i)}</button>`).join('')}
    </div>
    <section class="card">
      <div class="card-head"><h2>${esc(dayName(selected)[0].toUpperCase() + dayName(selected).slice(1))}</h2>
        <span class="chip">${menu.workday ? 'Día de trabajo' : 'Semana ' + week}</span></div>
      <p class="muted">${esc(plan.busy)}</p>
    </section>
    <section class="card">
      <h2>Entreno</h2>
      ${training}
    </section>
    <section class="card">
      <div class="card-head"><h2>Menú</h2><span class="chip"><span data-total-kcal>${menu.totals.kcal}</span>&nbsp;kcal</span></div>
      ${meals}
      ${menu.extraKcal ? `<p class="adj small" style="margin-top:10px">+${menu.extraKcal} kcal de mantenimiento: por ejemplo, 50 g más de pasta o 30 g de almendras por cada 200.</p>` : ''}
      <div class="macros">
        <div><b>${menu.totals.kcal}</b><span>kcal</span></div>
        <div><b>${menu.totals.p}</b><span>proteína (g)</span></div>
        <div><b>${menu.totals.c}</b><span>hidratos (g)</span></div>
        <div><b>${menu.totals.g}</b><span>grasa (g)</span></div>
      </div>
      <p class="muted small" style="margin-top:8px">Valores aproximados. Martes, viernes y sábado llevan el extra de trabajo.</p>
      <div class="note" style="margin-top:12px">${esc(CREATINE)}</div>
    </section>
    <section class="card">
      <h2>Cocina</h2>
      <ul class="bullets">${COOKING.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
    </section>
    <section class="card">
      <h2>Running del jueves</h2>
      <table class="data"><thead><tr><th>Semanas</th><th>Sesión</th></tr></thead><tbody>
        ${RUN_PLAN.map((r) => `<tr class="run-row ${week >= r.from && week <= r.to ? 'now' : ''}"><td>${r.from}–${r.to}</td><td>${esc(r.text)}</td></tr>`).join('')}
      </tbody></table>
      <ul class="bullets small muted" style="margin-top:10px">${RUN_NOTES.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
    </section>`;

  root.onclick = (e) => {
    const b = e.target.closest('[data-day]');
    if (!b) return;
    selected = Number(b.dataset.day);
    app.render();
  };
}
