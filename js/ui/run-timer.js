// Sesión guiada de running: cuenta atrás por tramos con pitido, voz y vibración.
// El tiempo sale de marcas de reloj, no de contar ticks: si el móvil se duerme, al volver está al día.
import { runSegments } from '../rules.js';
import { esc, icon } from './html.js';
import { confirmSheet } from './sheet.js';

const mmss = (sec) => {
  const s = Math.max(0, Math.ceil(sec));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

function makeSound() {
  let ctx = null;
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (navigator.audioSession) navigator.audioSession.type = 'playback'; // suena aunque el iPhone esté en silencio
  } catch { ctx = null; }
  const beep = (freq, ms, at = 0) => {
    if (!ctx) return;
    try {
      const t = ctx.currentTime + at;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.4, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + ms / 1000);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + ms / 1000 + 0.05);
    } catch { /* sin sonido */ }
  };
  const say = (text) => {
    try {
      if (!('speechSynthesis' in window)) return;
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'es-ES';
      speechSynthesis.speak(u);
    } catch { /* sin voz */ }
  };
  const buzz = (pattern) => { try { navigator.vibrate?.(pattern); } catch { /* sin vibración */ } };
  return {
    tick: () => beep(660, 120),
    toRun: () => { beep(880, 180); beep(880, 180, 0.25); buzz([200, 100, 200]); say('Trota'); },
    toWalk: () => { beep(440, 350); buzz([400]); say('Anda'); },
    done: () => { beep(880, 150); beep(1100, 150, 0.2); beep(1320, 300, 0.4); buzz([200, 100, 200, 100, 400]); say('Sesión terminada. ¡Muy bien!'); },
    close: () => { try { ctx?.close(); } catch { /* nada */ } },
  };
}

/**
 * Abre la sesión guiada. onFinish({ runSec, completed }) se llama al terminar o al cortarla.
 * Debe llamarse desde un toque (el sonido en iPhone lo necesita).
 */
export function startRunTimer({ week, onFinish }) {
  const segs = runSegments(week);
  const total = segs.reduce((a, s) => a + s.sec, 0);
  const sound = makeSound();
  let idx = 0;
  let segStart = Date.now();
  let pausedAt = null;
  let runSec = 0; // segundos corridos en tramos ya cerrados
  let lastTick = null;
  let wake = null;
  let ended = false;

  const el = document.createElement('div');
  el.className = 'run-timer';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Sesión guiada de running');
  document.body.append(el);
  document.body.style.overflow = 'hidden';

  const lockScreen = async () => {
    try { wake = await navigator.wakeLock?.request('screen'); } catch { wake = null; }
  };
  lockScreen();
  const onVisible = () => { if (!document.hidden) { lockScreen(); update(); } };
  document.addEventListener('visibilitychange', onVisible);

  const now = () => pausedAt ?? Date.now();
  const elapsedInSeg = () => (now() - segStart) / 1000;
  const doneBefore = () => segs.slice(0, idx).reduce((a, s) => a + s.sec, 0);

  function closeSeg(spent) {
    if (segs[idx].kind === 'run') runSec += Math.min(spent, segs[idx].sec);
  }

  function advance(quiet) {
    idx++;
    lastTick = null;
    if (idx >= segs.length) return finish(true);
    if (!quiet) (segs[idx].kind === 'run' ? sound.toRun : sound.toWalk)();
    return undefined;
  }

  function update() {
    if (ended) return;
    // Ponerse al día si han pasado uno o más tramos (pantalla apagada, pestaña oculta…)
    let moved = false;
    while (!ended && elapsedInSeg() >= segs[idx].sec) {
      const extra = elapsedInSeg() - segs[idx].sec;
      closeSeg(segs[idx].sec);
      segStart = now() - extra * 1000;
      moved = true;
      advance(true);
    }
    if (ended) return;
    if (moved) (segs[idx].kind === 'run' ? sound.toRun : sound.toWalk)();
    const seg = segs[idx];
    const left = seg.sec - elapsedInSeg();
    const whole = Math.ceil(left);
    if (!pausedAt && whole <= 3 && whole >= 1 && whole !== lastTick) { lastTick = whole; sound.tick(); }
    const next = segs[idx + 1];
    const done = doneBefore() + Math.min(elapsedInSeg(), seg.sec);
    el.dataset.kind = seg.kind;
    el.innerHTML = `
      <div class="rt-top"><span>Semana ${week} · running</span><span class="num">${mmss(done)} de ${mmss(total)}</span></div>
      <div class="rt-bar"><i style="width:${(done / total) * 100}%"></i></div>
      <div class="rt-main">
        <div class="rt-word">${seg.kind === 'run' ? 'Trota' : 'Anda'}</div>
        <div class="rt-left num" data-left>${mmss(left)}</div>
        <div class="rt-phase" data-phase>${esc(seg.label)}</div>
        <div class="rt-next">${next ? `Después: ${next.kind === 'run' ? 'trota' : 'anda'} ${mmss(next.sec)}` : 'Último tramo'}</div>
      </div>
      <div class="rt-actions">
        <button class="btn" type="button" data-pause>${pausedAt ? 'Seguir' : 'Pausa'}</button>
        <button class="btn" type="button" data-skip>Saltar ${icon('right')}</button>
        <button class="btn danger" type="button" data-end>Terminar</button>
      </div>
      ${pausedAt ? '<p class="rt-paused">En pausa</p>' : ''}`;
  }

  function finish(completed) {
    if (ended) return;
    ended = true;
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onVisible);
    try { wake?.release(); } catch { /* nada */ }
    if (completed) sound.done();
    setTimeout(() => sound.close(), 2000);
    el.remove();
    document.body.style.overflow = '';
    onFinish({ runSec: Math.round(runSec), completed });
  }

  el.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if ('pause' in b.dataset) {
      if (pausedAt) { segStart += Date.now() - pausedAt; pausedAt = null; } else pausedAt = Date.now();
      update();
    } else if ('skip' in b.dataset) {
      closeSeg(elapsedInSeg());
      segStart = Date.now();
      if (pausedAt) pausedAt = segStart;
      advance(false);
      update();
    } else if ('end' in b.dataset) {
      if (await confirmSheet({ title: 'Terminar la sesión', text: 'Se guarda lo que llevas corrido.', ok: 'Terminar' })) {
        closeSeg(elapsedInSeg());
        finish(false);
      }
    }
  });

  const timer = setInterval(update, 250);
  update();
  sound.toWalk();
}
