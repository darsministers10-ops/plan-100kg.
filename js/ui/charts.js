// Gráficas SVG dibujadas al tamaño real del contenedor (se redibujan al girar el móvil).
import { esc } from './html.js';
import { fmtNum } from '../dates.js';

/**
 * spec: { x:[x0,x1], y:[y0,y1], xTicks:[{x,label}], yTicks:[n], yFmt?(n), marker?:{x,label},
 *         series:[{ points:[{x,y}], color, width?, dash?, line?:bool, dots?:r, end?:string, dotOpacity? }] }
 */
export function mountChart(fig, spec) {
  const draw = () => {
    if (!fig.isConnected) { ro.disconnect(); return; }
    const W = fig.clientWidth;
    const H = fig.clientHeight;
    if (!W || !H) return;
    const narrow = W < 300;
    const m = { l: 34, r: spec.series.some((s) => s.end) ? 46 : 12, t: 12, b: 22 };
    const [x0, x1] = spec.x;
    const [y0, y1] = spec.y;
    const sx = (x) => m.l + ((x - x0) / (x1 - x0 || 1)) * (W - m.l - m.r);
    const sy = (y) => m.t + (1 - (y - y0) / (y1 - y0 || 1)) * (H - m.t - m.b);
    const yFmt = spec.yFmt ?? ((n) => fmtNum(n, 0));
    let out = '';
    for (const t of spec.yTicks) {
      out += `<line x1="${m.l}" x2="${W - m.r}" y1="${sy(t)}" y2="${sy(t)}" stroke="#25302b" stroke-width="1"/>`;
      out += `<text x="${m.l - 6}" y="${sy(t) + 4}" text-anchor="end">${esc(yFmt(t))}</text>`;
    }
    const xt = narrow ? spec.xTicks.filter((_, i) => i % 2 === 0) : spec.xTicks;
    for (const t of xt) out += `<text x="${sx(t.x)}" y="${H - 5}" text-anchor="middle">${esc(t.label)}</text>`;
    if (spec.marker && spec.marker.x >= x0 && spec.marker.x <= x1) {
      const x = sx(spec.marker.x);
      out += `<line x1="${x}" x2="${x}" y1="${m.t}" y2="${H - m.b}" stroke="#5d6b64" stroke-dasharray="2 3"/>`;
      out += `<text x="${x + 4}" y="${m.t + 9}" style="fill:#95a59d">${esc(spec.marker.label)}</text>`;
    }
    for (const s of spec.series) {
      const pts = s.points.filter((p) => Number.isFinite(p.y));
      if (!pts.length) continue;
      if (s.line !== false && pts.length > 1) {
        const d = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`).join('');
        out += `<path d="${d}" fill="none" style="stroke:${s.color}" stroke-width="${s.width ?? 2.5}" stroke-linejoin="round" stroke-linecap="round" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''}/>`;
      }
      if (s.dots) {
        for (const p of pts) out += `<circle cx="${sx(p.x)}" cy="${sy(p.y)}" r="${s.dots}" style="fill:${s.color}" fill-opacity="${s.dotOpacity ?? 1}"/>`;
      }
      if (s.end) {
        const p = pts.at(-1);
        out += `<text x="${sx(p.x) + 7}" y="${sy(p.y) + 4}" style="fill:${s.color};font-weight:700;font-size:12px">${esc(s.end)}</text>`;
      }
    }
    fig.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(spec.label ?? '')}">${out}</svg>`;
  };
  const ro = new ResizeObserver(draw);
  ro.observe(fig);
  draw();
}

/** Marcas "bonitas" para el eje Y. */
export function niceTicks(min, max, step) {
  const out = [];
  for (let v = Math.ceil(min / step) * step; v <= max + 1e-9; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}
