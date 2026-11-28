// Resumen de la semana: hoja con los números y una imagen para compartir.
import { state, weightList, runList, streakFor } from '../state.js';
import { weekSummary, projection } from '../rules.js';
import { todayKey, planWeek, weekday, fmtNum, fmtShort, fmtDay } from '../dates.js';
import { esc, icon } from './html.js';
import { openSheet, toast } from './sheet.js';
import { canShareFile, shareFile, downloadFile } from '../backup.js';

/** Qué semana resumir: el lunes, la que acaba de terminar; el resto de días, la actual. */
export function summaryWeek(today = todayKey()) {
  const w = planWeek(today, state.settings.startDate);
  return weekday(today) === 0 ? w - 1 : w;
}

export function projectionText(today = todayKey()) {
  const p = projection(weightList(), state.settings, today);
  if (p.reached) return '¡Ya estás en tu objetivo!';
  if (!p.date) return 'Aún no hay tendencia para calcular cuándo llegas.';
  return `A este ritmo llegas a ${fmtNum(state.settings.goal, 0)} kg el ${fmtDay(p.date)}${p.date.slice(0, 4) !== today.slice(0, 4) ? ` de ${p.date.slice(0, 4)}` : ''}.`;
}

function verdict(s) {
  const r = s.total ? s.cumplidos / s.total : 0;
  if (s.total === 7 && s.cumplidos === 7) return 'Semana perfecta.';
  if (r >= 0.8) return 'Semanón. Así se hace.';
  if (r >= 0.5) return 'Buena semana. La próxima, un día más.';
  return 'Semana difícil. La siguiente empieza de cero.';
}

function rows(s, st) {
  const out = [];
  if (s.avg != null) {
    out.push(['Peso medio', `${fmtNum(s.avg, 1)} kg${s.delta != null ? ` (${s.delta <= 0 ? '−' : '+'}${fmtNum(Math.abs(s.delta), 1)} kg)` : ''}`]);
  }
  out.push(['Entrenos', `${s.workouts} de ${s.workoutsPlanned}`]);
  if (s.km) out.push(['Running', `${fmtNum(s.km, 1)} km`]);
  if (s.sleepAvg != null) out.push(['Sueño medio', `${fmtNum(s.sleepAvg, 1)} h`]);
  out.push(['Racha', `${st.streak} días (récord ${st.best})`]);
  return out;
}

/** Imagen 1080×1350 con el resumen. Devuelve un Blob PNG o null si el navegador no puede. */
async function summaryImage(s, list, proj) {
  try {
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1350;
    const g = c.getContext('2d');
    const font = (w, px) => `${w} ${px}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
    g.fillStyle = '#0d1210';
    g.fillRect(0, 0, 1080, 1350);
    g.fillStyle = '#b5f26b';
    g.font = font(800, 44);
    g.fillText(`SEMANA ${s.week} DE ${state.settings.weeks}`, 90, 140);
    g.fillStyle = '#95a59d';
    g.font = font(500, 36);
    g.fillText(`${fmtShort(s.from)} – ${fmtShort(s.to)}`, 90, 196);
    // Anillo de días cumplidos
    const cx = 270; const cy = 440; const r = 150;
    g.lineWidth = 34;
    g.strokeStyle = '#25302b';
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#b5f26b';
    g.lineCap = 'round';
    g.beginPath(); g.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * s.cumplidos) / Math.max(s.total, 1)); g.stroke();
    g.fillStyle = '#eef4f0';
    g.textAlign = 'center';
    g.font = font(800, 110);
    g.fillText(`${s.cumplidos}/${s.total}`, cx, cy + 38);
    g.textAlign = 'left';
    g.font = font(700, 52);
    g.fillText('días', 500, 410);
    g.fillText('cumplidos', 500, 476);
    let y = 720;
    for (const [k, v] of list) {
      g.fillStyle = '#95a59d';
      g.font = font(500, 40);
      g.fillText(k, 90, y);
      g.fillStyle = '#eef4f0';
      g.font = font(700, 48);
      g.textAlign = 'right';
      g.fillText(v, 990, y);
      g.textAlign = 'left';
      y += 92;
    }
    g.fillStyle = '#ff8b3d';
    g.font = font(600, 36);
    const words = proj.split(' ');
    let line = '';
    y += 20;
    for (const w of words) {
      if (g.measureText(`${line}${w} `).width > 900) { g.fillText(line.trim(), 90, y); y += 48; line = ''; }
      line += `${w} `;
    }
    g.fillText(line.trim(), 90, y);
    g.fillStyle = '#5d6b64';
    g.font = font(700, 32);
    g.fillText('Plan 100 kg', 90, 1280);
    return await new Promise((res) => c.toBlob(res, 'image/png'));
  } catch {
    return null;
  }
}

export function openSummary(week) {
  const today = todayKey();
  const s = weekSummary(week, { days: state.days, weights: weightList(), runs: runList(), settings: state.settings, todayKey: today });
  const st = streakFor(today);
  const list = rows(s, st);
  const proj = projectionText(today);
  let file = null;
  openSheet({
    title: `Semana ${week} · ${fmtShort(s.from)}–${fmtShort(s.to)}`,
    content: `<div class="summary">
        <p class="sum-big"><b class="num">${s.cumplidos}</b> de ${s.total} días cumplidos</p>
        <p class="sum-verdict">${esc(verdict(s))}</p>
        <table class="data"><tbody>${list.map(([k, v]) => `<tr><td>${esc(k)}</td><td class="r">${esc(v)}</td></tr>`).join('')}</tbody></table>
        <p class="sum-proj">${esc(proj)}</p>
      </div>
      <div class="btn-row">
        <button class="btn ghost" type="button" data-close>Cerrar</button>
        <button class="btn primary" type="button" data-share-img disabled>${icon('share')} Imagen</button>
      </div>`,
    onMount: async ({ el }) => {
      const btn = el.querySelector('[data-share-img]');
      const blob = await summaryImage(s, list, proj);
      if (!blob) { btn.remove(); return; }
      file = new File([blob], `plan-100kg-semana-${week}.png`, { type: 'image/png' });
      btn.disabled = false;
      btn.addEventListener('click', async () => {
        if (canShareFile(file)) {
          try { await shareFile(file); } catch { downloadFile(file); }
        } else {
          downloadFile(file);
          toast('Imagen descargada.');
        }
      });
    },
  });
}

/** Aviso en Hoy: domingo (semana en curso) y lunes (la que acaba de terminar). */
export function summaryBanner(today) {
  const wd = weekday(today);
  const week = summaryWeek(today);
  if ((wd !== 6 && wd !== 0) || week < 1 || week > state.settings.weeks) return '';
  return `<button class="banner inline lime" type="button" data-act="summary" data-week="${week}" style="width:100%;text-align:left">
    <p class="grow"><b>Resumen de la semana ${week}</b> · mira cómo te ha ido</p>${icon('right')}</button>`;
}
