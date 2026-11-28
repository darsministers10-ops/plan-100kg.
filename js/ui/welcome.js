// Saludo al entrar: una vez al día, con nombre, racha y frase del día.
import { state, saveFlags, saveSettings, streakFor } from '../state.js';
import { greeting } from '../rules.js';
import { phraseFor } from '../phrases.js';
import { todayKey, diffDays, fmtDay } from '../dates.js';
import { esc } from './html.js';

export const helloText = () => `${greeting(new Date().getHours())}${state.settings.name ? `, ${state.settings.name}` : ''}`;

export async function maybeWelcome(app) {
  const today = todayKey();
  if (!state.settings.startWeight || state.flags.lastGreet === today || document.querySelector('.welcome')) return;
  await saveFlags({ lastGreet: today });
  showWelcome(app, today);
}

function showWelcome(app, today) {
  const s = state.settings;
  const st = streakFor(today);
  const line = diffDays(s.startDate, today) < 0
    ? `Empiezas el ${fmtDay(s.startDate)}.`
    : st.streak > 0 ? `Llevas ${st.streak} ${st.streak === 1 ? 'día' : 'días'} de racha.` : 'Hoy empieza una racha nueva.';
  const el = document.createElement('div');
  el.className = 'welcome';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Saludo');
  el.innerHTML = `<div class="welcome-card">
      <p class="eyebrow">${esc(fmtDay(today))}</p>
      <h1>${esc(helloText())}</h1>
      <p class="welcome-line">${esc(line)}</p>
      <blockquote>${esc(phraseFor(today))}</blockquote>
      ${s.name ? '<button class="btn primary block" type="button" data-go>Vamos</button>' : `
      <form data-name>
        <label class="field"><span>¿Cómo te llamo?</span><input class="input" name="nombre" maxlength="30" autocomplete="given-name"></label>
        <div class="btn-row"><button class="btn ghost" type="button" data-go>Ahora no</button><button class="btn primary" type="submit">Guardar</button></div>
      </form>`}
    </div>`;
  document.body.append(el);
  requestAnimationFrame(() => el.classList.add('open'));
  let timer = null;
  const close = () => {
    clearTimeout(timer);
    el.classList.remove('open');
    setTimeout(() => el.remove(), 260);
  };
  el.addEventListener('click', (e) => {
    if (e.target.closest('form') && !e.target.closest('[data-go]')) return;
    close();
  });
  el.querySelector('[data-name]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = String(new FormData(e.target).get('nombre') ?? '').trim().slice(0, 30);
    if (name) await saveSettings({ name });
    close();
    app.render();
  });
  // Con nombre, se va solo a los 4 s para no estorbar al marcar.
  if (s.name) timer = setTimeout(close, 4000);
}
