import { esc } from './html.js';

/** Medalla dibujada: disco con cinta y la cifra dentro. */
export function medalSVG(label, on = true) {
  const text = label.replace(' kg', '').replace('Primeros ', '');
  const disc = on ? '#b5f26b' : '#3b4541';
  const rim = on ? '#e4ffc2' : '#5d6b64';
  return `<svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M15 2h7l4 14h-7z" fill="${on ? '#ff8b3d' : '#4a4a4a'}"/><path d="M33 2h-7l-4 14h7z" fill="${on ? '#74b3ff' : '#555'}"/>
    <circle cx="24" cy="30" r="15" fill="${disc}" stroke="${rim}" stroke-width="2.5"/>
    <text x="24" y="34.5" text-anchor="middle" font-size="${text.length > 3 ? 10 : 12.5}" font-weight="800" fill="#10210a">${esc(text)}</text>
  </svg>`;
}
