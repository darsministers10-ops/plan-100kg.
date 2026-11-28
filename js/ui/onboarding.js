// Primer arranque: datos de partida. Se quedan solo en este navegador.
import { saveSettings, saveFlags, load } from '../state.js';
import { DEFAULTS } from '../plan-data.js';
import { parseNum, todayKey } from '../dates.js';
import { importFile } from '../backup.js';
import { toast } from './sheet.js';
import { icon } from './html.js';

const FIELDS = [
  ['altura', 'Altura (cm)', 100, 250],
  ['pecho', 'Pecho (cm)', 40, 250],
  ['cintura', 'Cintura (cm)', 40, 250],
  ['barriga', 'Barriga (cm)', 40, 250],
  ['cadera', 'Cadera (cm)', 40, 250],
  ['muslo', 'Muslo (cm)', 20, 150],
  ['banca', 'Press banca máximo (kg)', 10, 400],
  ['carrera', 'Carrera más larga (km)', 0, 100],
];

export function renderOnboarding(root, app) {
  root.innerHTML = `
    <section class="hero">
      <p class="eyebrow">Plan de ${DEFAULTS.weeks} semanas</p>
      <h1>Empezamos</h1>
      <p>Apunta tus datos de partida. Se guardan solo en este móvil.</p>
    </section>
    <form class="card" id="ob" novalidate>
      <label class="field"><span>¿Cómo te llamas?</span><input class="input" name="nombre" maxlength="30" autocomplete="given-name"></label>
      <label class="field" style="margin-top:14px"><span>Peso de partida (kg)</span>
        <input class="input big-input num" name="peso" inputmode="decimal" autocomplete="off" required></label>
      <div class="grid-2" style="margin-top:14px">
        ${FIELDS.map(([k, l]) => `<label class="field"><span>${l}</span><input class="input num" name="${k}" inputmode="decimal" autocomplete="off"></label>`).join('')}
      </div>
      <div class="grid-2" style="margin-top:14px">
        <label class="field"><span>Inicio del plan</span><input class="input" type="date" name="inicio" value="${DEFAULTS.startDate}"></label>
        <label class="field"><span>Objetivo (kg)</span><input class="input num" name="meta" inputmode="decimal" value="${DEFAULTS.goal}"></label>
      </div>
      <label class="check-line" style="margin-top:10px"><input type="checkbox" name="medico"> Ya me hice el chequeo médico</label>
      <button class="btn primary block" type="submit" style="margin-top:12px">Empezar</button>
    </form>
    <section class="card">
      <h2>¿Ya tenías la app?</h2>
      <p class="muted" style="margin-top:6px">Recupera tus datos desde una copia.</p>
      <label class="btn block" style="margin-top:12px">${icon('upload')} Importar copia<input type="file" accept="application/json,.json" hidden data-import></label>
    </section>`;

  root.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const peso = parseNum(f.get('peso'));
    if (!(peso >= 30 && peso <= 300)) { toast('Escribe tu peso de partida (entre 30 y 300 kg).'); return; }
    const meta = parseNum(f.get('meta'));
    if (!(meta >= 30 && meta < peso)) { toast('El objetivo tiene que ser menor que el peso de partida.'); return; }
    const inicio = String(f.get('inicio') || DEFAULTS.startDate);
    const start = {};
    for (const [k, l, min, max] of FIELDS) {
      const raw = String(f.get(k) ?? '').trim();
      if (!raw) continue;
      const v = parseNum(raw);
      if (!(v >= min && v <= max)) { toast(`Revisa: ${l}.`); return; }
      start[k] = v;
    }
    const name = String(f.get('nombre') ?? '').trim().slice(0, 30);
    await saveSettings({ startWeight: Math.round(peso * 10) / 10, goal: meta, startDate: inicio, start, ...(name ? { name } : {}) });
    await saveFlags({ lastGreet: todayKey(), ...(f.get('medico') ? { medicalDone: true } : {}) });
    app.go('hoy');
  };
  root.onchange = async (e) => {
    if (!e.target.matches('[data-import]')) return;
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await importFile(file);
      await load();
      toast('Datos recuperados.');
      app.render();
    } catch (err) {
      toast(err.message);
    }
  };
}
