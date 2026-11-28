// Recordatorios del plan en formato de calendario (.ics), en hora de Madrid.
import { addDays, weekday } from './dates.js';

const DAYS = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'];

// days: 0 = lunes … 6 = domingo; time 'HHMM'; dur en minutos.
export const REMINDERS = [
  { id: 'peso', days: [0, 2, 3], time: '0730', dur: 10, title: 'Pesarse en ayunas', desc: 'Después de ir al baño. Apúntalo en Plan 100.' },
  { id: 'cocinar-dom', days: [6], time: '1100', dur: 90, title: 'Cocinar tuppers (lunes a miércoles)', desc: 'Horno a 200 °C. Congela el pollo de jueves a sábado.' },
  { id: 'cocinar-mie', days: [2], time: '1200', dur: 60, title: 'Cocinar tuppers (jueves a sábado)', desc: 'Horno a 200 °C: pechugas 25–30 min, patata 40, verdura 25.' },
  { id: 'pollo', days: [1], time: '2130', dur: 5, title: 'Pollo del congelador a la nevera', desc: 'Es el de jueves a sábado.' },
  { id: 'tupper', days: [0, 3], time: '2200', dur: 10, title: 'Deja lista la comida de mañana', desc: 'Tupper en la bolsa con acumuladores.' },
  { id: 'tupper-vie', days: [4], time: '2030', dur: 10, title: 'Deja lista la comida de mañana', desc: 'Tupper en la bolsa con acumuladores.' },
  { id: 'marcar', days: [0, 1, 2, 3, 4, 5, 6], time: '2230', dur: 5, title: 'Marca el día en Plan 100', desc: 'Hábitos, horas de sueño y entreno.' },
];

const TZ = [
  'BEGIN:VTIMEZONE', 'TZID:Europe/Madrid',
  'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
  'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD',
  'END:VTIMEZONE',
];

const escText = (t) => t.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

/** Corta líneas de más de 75 bytes, como pide el formato. */
function fold(line) {
  const out = [];
  let cur = '';
  for (const ch of line) {
    const limit = out.length ? 74 : 75;
    if (new TextEncoder().encode(cur + ch).length > limit) { out.push(cur); cur = ch; } else cur += ch;
  }
  out.push(cur);
  return out.join('\r\n ');
}

export function buildICS({ startDate, weeks }) {
  const end = addDays(startDate, weeks * 7);
  const until = `${end.replace(/-/g, '')}T215959Z`;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Plan 100 kg//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Plan 100 kg', ...TZ];
  for (const r of REMINDERS) {
    let first = startDate;
    while (!r.days.includes(weekday(first))) first = addDays(first, 1);
    const rule = r.days.length === 7 ? 'FREQ=DAILY' : `FREQ=WEEKLY;BYDAY=${r.days.map((d) => DAYS[d]).join(',')}`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:${r.id}@plan-100kg`,
      'DTSTAMP:20261128T000000Z',
      `DTSTART;TZID=Europe/Madrid:${first.replace(/-/g, '')}T${r.time}00`,
      `DURATION:PT${r.dur}M`,
      `RRULE:${rule};UNTIL=${until}`,
      `SUMMARY:${escText(r.title)}`,
      `DESCRIPTION:${escText(r.desc)}`,
      'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escText(r.title)}`, 'TRIGGER:PT0M', 'END:VALARM',
      'END:VEVENT',
    );
  }
  lines.push('END:VCALENDAR');
  return `${lines.map(fold).join('\r\n')}\r\n`;
}
