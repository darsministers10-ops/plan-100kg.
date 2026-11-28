// Escribe recordatorios.ics con los recordatorios del plan. Uso: node tools/make-ics.mjs
import { writeFileSync } from 'node:fs';
import { buildICS } from '../js/ics.js';
import { DEFAULTS } from '../js/plan-data.js';

writeFileSync(new URL('../recordatorios.ics', import.meta.url), buildICS(DEFAULTS));
console.log('recordatorios.ics escrito');
