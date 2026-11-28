// Pantalla Ajustes: datos de partida, copia de seguridad, instalar y borrar.
import { state, load, saveSettings, saveFlags, saveAdjustments, resetShopping, DEFAULT_ADJ } from '../state.js';
import { clearAll } from '../db.js';
import { prepareExport, canShareFile, shareFile, downloadFile, importFile } from '../backup.js';
import { fmtNum, parseNum, todayKey, fmtDay } from '../dates.js';
import { esc, icon } from './html.js';
import { confirmSheet, openSheet, toast } from './sheet.js';
import { adjustmentsText } from './progress.js';

const FIELDS = [
  ['altura', 'Altura (cm)', 100, 250], ['pecho', 'Pecho (cm)', 40, 250], ['cintura', 'Cintura (cm)', 40, 250],
  ['barriga', 'Barriga (cm)', 40, 250], ['cadera', 'Cadera (cm)', 40, 250], ['muslo', 'Muslo (cm)', 20, 150],
  ['banca', 'Press banca máximo (kg)', 10, 400], ['carrera', 'Carrera más larga (km)', 0, 100],
];

const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

export function renderSettings(root, app) {
  const s = state.settings;
  const st = s.start ?? {};
  const adjText = adjustmentsText(state.adjustments);
  const lastExport = state.flags.lastExport;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);

  root.innerHTML = `
    <h1>Ajustes</h1>

    <section class="card">
      <h2>Copia de seguridad</h2>
      <p class="muted">Los datos solo están en este móvil. Guarda una copia de vez en cuando (en Archivos, Drive o mándatela).</p>
      <p class="small" style="margin-top:8px">${lastExport ? `Última copia: ${esc(fmtDay(lastExport))}.` : 'Aún no has hecho ninguna copia.'}</p>
      <div class="btn-row">
        <button class="btn primary" type="button" data-act="export">${icon('share')} Exportar</button>
        <label class="btn">${icon('upload')} Importar<input type="file" accept="application/json,.json" hidden data-import></label>
      </div>
    </section>

    <section class="card">
      <h2>Recordatorios</h2>
      <p class="muted">Avisos en el calendario del móvil: pesarte (L, X, J 7:30), cocinar (D 11:00 y X 12:00), pasar el pollo a la nevera (M 21:30), dejar la comida lista (L y J 22:00, V 20:30) y marcar el día (22:30).</p>
      <a class="btn primary block" data-ics href="recordatorios.ics" target="_blank" rel="noopener" style="margin-top:12px;text-decoration:none">Añadir al calendario</a>
      <p class="muted small" style="margin-top:8px">${ios
        ? 'Se abre en Safari: toca «Añadir todo».'
        : 'En Android se descarga un archivo: ábrelo con Calendario. Si no deja, impórtalo en calendar.google.com, en Configuración, Importar.'}
        Después puedes cambiar las horas en tu calendario.</p>
    </section>

    ${isStandalone() ? '' : `<section class="card">
      <h2>Instalar en el móvil</h2>
      ${window.__installPrompt ? `<button class="btn primary block" type="button" data-act="install" style="margin-top:6px">Instalar la app</button>` : ''}
      <p class="muted" style="margin-top:8px">${ios
        ? 'En Safari: botón Compartir y luego «Añadir a pantalla de inicio».'
        : 'En Chrome: menú ⋮ y luego «Instalar aplicación» o «Añadir a pantalla de inicio».'}
        Así se abre a pantalla completa y funciona sin conexión.</p>
    </section>`}

    <form class="card" id="start-form" novalidate>
      <h2>Datos de partida</h2>
      <label class="field"><span>Nombre</span><input class="input" name="nombre" maxlength="30" value="${esc(s.name ?? '')}" autocomplete="given-name"></label>
      <div class="grid-2" style="margin-top:12px">
        <label class="field"><span>Peso de partida (kg)</span><input class="input num" name="peso" inputmode="decimal" value="${fmtNum(s.startWeight, 1)}"></label>
        <label class="field"><span>Objetivo (kg)</span><input class="input num" name="meta" inputmode="decimal" value="${fmtNum(s.goal, 0)}"></label>
        ${FIELDS.map(([k, l]) => `<label class="field"><span>${l}</span><input class="input num" name="${k}" inputmode="decimal" value="${st[k] != null ? fmtNum(st[k], st[k] % 1 ? 1 : 0) : ''}"></label>`).join('')}
      </div>
      <label class="field" style="margin-top:12px"><span>Inicio del plan (lunes)</span><input class="input" type="date" name="inicio" value="${esc(s.startDate)}"></label>
      <p class="muted small" style="margin-top:6px">Cambiar el inicio mueve las semanas, la racha y la línea objetivo.</p>
      <button class="btn primary block" type="submit" style="margin-top:12px">Guardar datos</button>
    </form>

    <section class="card">
      <h2>Salud</h2>
      <label class="check-line"><input type="checkbox" data-medical ${state.flags.medicalDone ? 'checked' : ''}> Chequeo médico hecho (tensión, azúcar, colesterol y corazón)</label>
    </section>

    <section class="card">
      <h2>Menú</h2>
      <p class="muted">${adjText ? `Ajustes del semáforo aplicados: ${esc(adjText)}.` : 'Sin ajustes del semáforo.'}</p>
      ${adjText ? '<button class="btn block" type="button" data-act="unadjust" style="margin-top:10px">Volver al menú base</button>' : ''}
      <button class="btn block" type="button" data-act="shop-defaults" style="margin-top:10px">Restaurar la lista de la compra</button>
    </section>

    <section class="card">
      <h2>Borrar</h2>
      <p class="muted">Borra todos los datos de este móvil: hábitos, pesos, medidas, entrenos y fotos.</p>
      <button class="btn danger block" type="button" data-act="wipe" style="margin-top:10px">${icon('trash')} Borrar todo</button>
    </section>
    <p class="muted small" style="margin-top:14px;text-align:center">Plan 100 kg · sin cuentas ni servidor</p>`;

  root.onsubmit = async (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const peso = parseNum(f.get('peso'));
    const meta = parseNum(f.get('meta'));
    if (!(peso >= 30 && peso <= 300)) { toast('Revisa el peso de partida.'); return; }
    if (!(meta >= 30 && meta < peso)) { toast('El objetivo tiene que ser menor que el peso de partida.'); return; }
    const start = {};
    for (const [k, l, min, max] of FIELDS) {
      const raw = String(f.get(k) ?? '').trim();
      if (!raw) continue;
      const v = parseNum(raw);
      if (!(v >= min && v <= max)) { toast(`Revisa: ${l}.`); return; }
      start[k] = v;
    }
    const inicio = String(f.get('inicio') || s.startDate);
    const name = String(f.get('nombre') ?? '').trim().slice(0, 30);
    await saveSettings({ startWeight: peso, goal: meta, start, startDate: inicio, name });
    toast('Datos guardados.');
    app.render();
  };

  root.onchange = async (e) => {
    if (e.target.matches('[data-medical]')) {
      await saveFlags({ medicalDone: e.target.checked });
      return;
    }
    if (!e.target.matches('[data-import]')) return;
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const ok = await confirmSheet({ title: 'Importar copia', text: 'Se sustituirán todos los datos de este móvil por los de la copia.', ok: 'Importar' });
    if (!ok) return;
    try {
      await importFile(file);
      await load();
      toast('Copia importada.');
      app.render();
    } catch (err) {
      toast(err.message);
    }
  };

  root.onclick = async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    switch (b.dataset.act) {
      case 'export': {
        let file;
        try {
          file = await prepareExport();
        } catch (err) {
          toast(err.message || 'No se pudo preparar la copia.');
          return;
        }
        const done = async (msg) => { await saveFlags({ lastExport: todayKey() }); toast(msg); app.render(); };
        if (!canShareFile(file)) {
          downloadFile(file);
          await done('Copia descargada.');
          return;
        }
        // Compartir tiene que abrirse desde un toque: la copia ya está lista, falta ese toque.
        openSheet({
          title: 'Copia lista',
          content: `<p class="muted">${esc(file.name)} · ${fmtNum(file.size / 1048576, 1)} MB. Guárdala en Archivos o Drive, o envíatela.</p>
            <button class="btn primary block" type="button" data-share>${icon('share')} Guardar o enviar</button>`,
          onMount: ({ el, close }) => {
            el.querySelector('[data-share]').addEventListener('click', async () => {
              try {
                const how = await shareFile(file);
                close();
                if (how === 'shared') await done('Copia guardada.');
              } catch {
                close();
                downloadFile(file);
                await done('Copia descargada.');
              }
            });
          },
        });
        return;
      }
      case 'install': {
        const p = window.__installPrompt;
        window.__installPrompt = null;
        await p?.prompt();
        app.render();
        return;
      }
      case 'unadjust':
        await saveAdjustments({ pasta: 0, aceite: 0, maintKcal: 0, cutWeek: state.adjustments.cutWeek, yellowWeeks: state.adjustments.yellowWeeks, maintWeeks: state.adjustments.maintWeeks ?? DEFAULT_ADJ.maintWeeks });
        toast('Menú base restaurado.');
        app.render();
        return;
      case 'shop-defaults':
        if (await confirmSheet({ title: 'Restaurar la compra', text: 'Vuelven los productos y precios iniciales.', ok: 'Restaurar' })) {
          await resetShopping();
          toast('Lista restaurada.');
        }
        return;
      case 'wipe':
        if (await confirmSheet({ title: 'Borrar todo', text: 'Se borrarán todos los datos de este móvil. Si no tienes una copia, no se pueden recuperar.', ok: 'Borrar todo', danger: true })) {
          await clearAll();
          await load();
          app.go('hoy');
        }
        return;
      default:
    }
  };
}
