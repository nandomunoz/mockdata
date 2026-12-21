#!/usr/bin/env node
// Rellena el sw.js de la carpeta publicada (por defecto _site) con todos los ficheros que la web necesita y una versión
// que cambia con su contenido, para que la aplicación instalada funcione sin conexión y se actualice en cada publicación.
// Uso: node scripts/build-sw.js [_site]
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dir = process.argv[2] || '_site';
// Lo que la página no carga: avisos de licencia, la imagen para redes, ficheros para buscadores y documentos.
const skip = (f) => f === 'sw.js' || f === '.nojekyll' || f === 'robots.txt' || f === 'sitemap.xml' || f === 'assets/og.png'
  || f.startsWith('assets/fonts/') || /(^|\/)(LICENSE[^/]*|README\.md|package\.json)$/.test(f) || f.endsWith('.map');

const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
const files = walk(dir).map((f) => relative(dir, f).split(sep).join('/')).filter((f) => !skip(f)).sort();

const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(dir, f)));
const version = hash.digest('hex').slice(0, 12);

const swPath = join(dir, 'sw.js');
let sw = readFileSync(swPath, 'utf8');
const list = JSON.stringify(['./', ...files.map((f) => './' + f)]);
const before = sw;
sw = sw.replace(/^const VERSION = .*;$/m, `const VERSION = '${version}';`).replace(/^const PRECACHE = .*;$/m, `const PRECACHE = ${list};`);
if (sw === before || !sw.includes(version)) throw new Error('sw.js: no encuentro las líneas VERSION y PRECACHE');
writeFileSync(swPath, sw);
console.log(`sw.js: ${files.length + 1} ficheros en caché, versión ${version}`);
