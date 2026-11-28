import { esc, icon } from './html.js';

/** Hoja que sube desde abajo. content es HTML ya escapado. */
export function openSheet({ title, content, onMount, onClose }) {
  const wrap = document.createElement('div');
  wrap.className = 'sheet-wrap';
  wrap.innerHTML = `
    <div class="sheet-backdrop" data-close></div>
    <section class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <header class="sheet-head"><h2>${esc(title)}</h2>
        <button class="icon-btn" type="button" data-close aria-label="Cerrar">${icon('close')}</button></header>
      <div class="sheet-body">${content}</div>
    </section>`;
  const prevFocus = document.activeElement;
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    wrap.classList.remove('open');
    document.removeEventListener('keydown', onKey);
    setTimeout(() => wrap.remove(), 240);
    prevFocus?.focus?.({ preventScroll: true });
    onClose?.();
  };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  requestAnimationFrame(() => wrap.classList.add('open'));
  const api = { el: wrap.querySelector('.sheet'), close };
  onMount?.(api);
  return api;
}

export function confirmSheet({ title, text, ok = 'Sí', cancel = 'Cancelar', danger = false }) {
  return new Promise((resolve) => {
    let answered = false;
    openSheet({
      title,
      content: `<p>${esc(text)}</p>
        <div class="btn-row">
          <button class="btn ghost" type="button" data-close>${esc(cancel)}</button>
          <button class="btn ${danger ? 'danger' : 'primary'}" type="button" data-ok>${esc(ok)}</button>
        </div>`,
      onMount: ({ el, close }) => {
        el.querySelector('[data-ok]').addEventListener('click', () => { answered = true; resolve(true); close(); });
      },
      onClose: () => { if (!answered) resolve(false); },
    });
  });
}

let toastTimer = null;
export function toast(msg) {
  let el = document.querySelector('.toast');
  if (!el) {
    el = document.createElement('div');
    el.className = 'toast';
    el.setAttribute('role', 'status');
    document.body.append(el);
  }
  el.textContent = msg;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
