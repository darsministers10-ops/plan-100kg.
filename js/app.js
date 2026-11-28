import { openDB, requestPersist } from './db.js';
import { load, state } from './state.js';
import { renderToday } from './ui/today.js';
import { renderProgress } from './ui/progress.js';
import { renderPlan } from './ui/plan.js';
import { renderShopping } from './ui/shopping.js';
import { renderSettings } from './ui/settings.js';
import { renderOnboarding } from './ui/onboarding.js';
import { esc } from './ui/html.js';
import { todayKey } from './dates.js';
import { maybeWelcome } from './ui/welcome.js';

const ROUTES = { hoy: renderToday, progreso: renderProgress, plan: renderPlan, compra: renderShopping, ajustes: renderSettings };
const root = document.getElementById('app');
const tabs = document.getElementById('tabs');
let current = null;
let renderedDay = null;

const routeName = () => (ROUTES[location.hash.slice(1)] ? location.hash.slice(1) : 'hoy');

const app = {
  /** Va a una pantalla. Si cambia el hash, el evento hashchange la dibuja; si no, se dibuja ya. */
  go(name) {
    if (location.hash !== `#${name}`) location.hash = `#${name}`;
    else app.render();
  },
  render() {
    renderedDay = todayKey();
    root.onclick = root.onchange = root.oninput = root.onsubmit = null;
    if (!state.settings.startWeight) {
      tabs.hidden = true;
      current = 'bienvenida';
      renderOnboarding(root, app);
      return;
    }
    tabs.hidden = false;
    const name = routeName();
    for (const a of tabs.querySelectorAll('a')) {
      if (a.dataset.tab === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    }
    ROUTES[name](root, app);
    if (name !== current) scrollTo(0, 0);
    current = name;
  },
};

function fatal(err) {
  tabs.hidden = true;
  root.innerHTML = `<section class="fatal"><h1>No se pueden guardar datos</h1>
    <p>Este navegador no deja guardar datos aquí. Suele pasar en modo privado: abre la app en una ventana normal.</p>
    <p class="small">${esc(err?.message ?? err)}</p></section>`;
}

async function start() {
  try {
    await openDB();
    await load();
  } catch (err) {
    fatal(err);
    return;
  }
  requestPersist();
  addEventListener('hashchange', () => app.render());
  // Al volver a la app solo se redibuja si ha cambiado el día; así no se pierde lo que estabas escribiendo.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden || todayKey() === renderedDay) return;
    if (!document.querySelector('.sheet-wrap')) app.render();
    maybeWelcome(app);
  });
  app.render();
  maybeWelcome(app);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    // Al llegar una versión nueva, recarga cuando no haya nada a medias.
    const hadController = !!navigator.serviceWorker.controller;
    let pending = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController) return;
      if (document.querySelector('.sheet-wrap')) pending = true;
      else location.reload();
    });
    document.addEventListener('visibilitychange', () => { if (pending && document.hidden) location.reload(); });
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); window.__installPrompt = e; });
window.addEventListener('error', (e) => console.error(e.error ?? e.message));
start();
