// Pone al día la versión y la lista de archivos de sw.js. Ejecutar antes de publicar:
//   node tools/bump-sw.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const STATIC = [
  'index.html', 'styles.css', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/apple-touch-icon.png',
];

function jsFiles(dir) {
  return readdirSync(new URL(dir, root), { withFileTypes: true }).flatMap((d) =>
    d.isDirectory() ? jsFiles(`${dir}${d.name}/`) : d.name.endsWith('.js') ? [`${dir}${d.name}`] : []);
}

export function swState() {
  const files = ['./', ...STATIC, ...jsFiles('js/').sort()];
  const hash = createHash('sha256');
  for (const f of files) if (f !== './') hash.update(f).update(readFileSync(new URL(f, root)));
  return { version: `v-${hash.digest('hex').slice(0, 10)}`, files };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { version, files } = swState();
  const p = new URL('sw.js', root);
  const sw = readFileSync(p, 'utf8')
    .replace(/const VERSION = '.*?';/, `const VERSION = '${version}';`)
    .replace(/const FILES = \[.*?\];/s, `const FILES = ${JSON.stringify(files)};`);
  writeFileSync(p, sw);
  console.log(`sw.js → ${version} (${files.length} archivos)`);
}
