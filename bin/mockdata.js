#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { createWriteStream, readFileSync } from 'node:fs';
import { once } from 'node:events';
import { ConfigError, GenerationError, VALIDITY, normalizeConfig, streamOutput } from '../src/core/config.js';
import { profiles } from '../src/profiles/profiles.js';
import { countries } from '../src/locales/index.js';
import { categories, isAvailable } from '../src/domains/index.js';
import { presets } from '../src/profiles/presets.js';
import { exporters } from '../src/exporters/index.js';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const BOM = String.fromCharCode(0xfeff);

const HELP = `mockdata ${pkg.version} · datos sintéticos para QA

Uso:
  mockdata [opciones]
  mockdata list countries|fields|presets|profiles|formats|validity [--country es]

Opciones:
  -c, --country <id>     país (por defecto es)
  -p, --preset <id>      preajuste de campos (usuarios, pedidos…)
  -P, --profile <id>     perfil de varias tablas (ecommerce-us, banca-es…); -n fija la tabla raíz
  -f, --fields <lista>   campos separados por comas: persona.nombre,persona.email
  -n, --count <n>        registros por lote (por defecto 25)
  -b, --batches <n>      número de lotes (por defecto 1)
  -s, --seed <texto>     semilla; misma semilla y opciones = mismos datos
  -F, --format <id>      json, csv, ndjson, tsv, sql, xml, yaml, markdown, xlsx, parquet,
                         csv-es, sql-ddl, js, ts, py, php, rb, dbunit, openapi, html
                         (mockdata list formats)
      --validity <modo>  safe (por defecto), valid o invalid
      --blank <0-100>    porcentaje de valores vacíos
      --edge <0-100>     porcentaje de casos límite (añade la columna edge_cases)
      --edge-kind <tipo> both (por defecto), boundary o negative
      --age <min-max>    rango de edad de las personas, p. ej. 25-40
      --table <nombre>   tabla para SQL
      --no-marker        no añadir synthetic: true
      --raw-formulas     CSV/TSV: no anteponer ' a las celdas que empiezan por = + - @
      --config <fichero> configuración JSON (las opciones la sobrescriben)
  -o, --out <fichero>    escribir en un fichero en vez de en la salida estándar
      --bom              BOM UTF-8 al principio (para Excel con CSV/TSV)
  -h, --help             esta ayuda
  -v, --version          versión
`;

function fail(message, code = 2) {
  process.stderr.write(message + '\n');
  process.exit(code);
}

let args;
try {
  args = parseArgs({
    allowPositionals: true,
    options: {
      country: { type: 'string', short: 'c' },
      preset: { type: 'string', short: 'p' },
      profile: { type: 'string', short: 'P' },
      fields: { type: 'string', short: 'f' },
      count: { type: 'string', short: 'n' },
      batches: { type: 'string', short: 'b' },
      seed: { type: 'string', short: 's' },
      format: { type: 'string', short: 'F' },
      validity: { type: 'string' },
      blank: { type: 'string' },
      edge: { type: 'string' },
      'edge-kind': { type: 'string' },
      age: { type: 'string' },
      table: { type: 'string' },
      'no-marker': { type: 'boolean' },
      'raw-formulas': { type: 'boolean' },
      config: { type: 'string' },
      out: { type: 'string', short: 'o' },
      bom: { type: 'boolean' },
      help: { type: 'boolean', short: 'h' },
      version: { type: 'boolean', short: 'v' },
    },
  });
} catch (e) {
  fail(e.message + '\n\n' + HELP);
}
const { values: o, positionals } = args;

if (o.help) {
  process.stdout.write(HELP);
  process.exit(0);
}
if (o.version) {
  process.stdout.write(pkg.version + '\n');
  process.exit(0);
}

if (positionals[0] === 'list') {
  const what = positionals[1];
  const country = countries.find((c) => c.id === (o.country || 'es'));
  const lines = {
    countries: () => countries.map((c) => c.id + '\t' + c.name + '\t' + (c.level === 'full' ? 'completo' : 'básico')),
    fields: () =>
      categories.flatMap((cat) =>
        cat.fields.filter((f) => !country || isAvailable(f, country)).map((f) => cat.id + '.' + f.key + '\t' + f.label),
      ),
    presets: () => presets.map((p) => p.id + '\t' + p.label + '\t' + p.fields.join(',')),
    profiles: () => profiles.map((p) => p.id + '\t' + p.label + '\t' + p.config.tables.map((t) => t.name).join(' → ') + '\t' + p.description),
    formats: () => exporters.map((e) => e.id + '\t' + e.label),
    validity: () => VALIDITY,
  }[what];
  if (!lines) fail('Uso: mockdata list countries|fields|presets|profiles|formats|validity');
  process.stdout.write(lines().join('\n') + '\n');
  process.exit(0);
}
if (positionals.length) fail('Argumento inesperado: ' + positionals[0] + '\n\n' + HELP);

let config = {};
if (o.config) {
  try {
    config = JSON.parse(readFileSync(o.config, 'utf8'));
  } catch (e) {
    fail('No se pudo leer ' + o.config + ': ' + e.message);
  }
}
const num = (v) => (v === undefined ? undefined : Number(v));
function parseAge(s) {
  const m = /^(\d+)-(\d+)$/.exec(s);
  if (!m) fail('--age espera min-max, por ejemplo 25-40.');
  return { min: Number(m[1]), max: Number(m[2]) };
}
const flags = {
  country: o.country,
  preset: o.preset,
  profile: o.profile,
  fields: o.fields === undefined ? undefined : o.fields.split(',').map((s) => s.trim()).filter(Boolean),
  count: num(o.count),
  batches: num(o.batches),
  seed: o.seed,
  format: o.format,
  validity: o.validity,
  blankRate: num(o.blank),
  edgeRate: num(o.edge),
  edgeKind: o['edge-kind'],
  age: o.age === undefined ? undefined : parseAge(o.age),
  table: o.table,
  marker: o['no-marker'] ? false : undefined,
  escapeFormulas: o['raw-formulas'] ? false : undefined,
};
for (const [k, v] of Object.entries(flags)) if (v !== undefined) config[k] = v;

// Topes para que un -n o -b desmesurado no llene el disco ni deje el proceso horas generando.
const MAX_COUNT = 1000000;
const MAX_BATCHES = 1000;
const MAX_TOTAL = 10000000;
const cnt = config.count ?? 25;
const nb = config.batches ?? 1;
if (typeof cnt === 'number' && cnt > MAX_COUNT) fail('«count» no puede pasar de ' + MAX_COUNT + ' registros por lote.');
if (typeof nb === 'number' && nb > MAX_BATCHES) fail('«batches» no puede pasar de ' + MAX_BATCHES + ' lotes.');
if (typeof cnt === 'number' && typeof nb === 'number' && cnt * nb > MAX_TOTAL) fail('El total (count × batches) no puede pasar de ' + MAX_TOTAL + ' registros.');

let plan;
try {
  plan = normalizeConfig(config);
} catch (e) {
  if (e instanceof ConfigError) fail(e.errors.join('\n'));
  throw e;
}

// Escribe por trozos, esperando a que el destino los acepte: memoria constante aunque sean millones de filas.
const out = o.out ? createWriteStream(o.out) : process.stdout;
const write = async (chunk) => {
  if (chunk.length && !out.write(chunk)) await once(out, 'drain');
};
try {
  let first = true;
  for (const chunk of streamOutput(plan)) {
    await write(first && o.bom && typeof chunk === 'string' ? BOM + chunk : chunk);
    first = false;
  }
} catch (e) {
  if (e instanceof GenerationError) fail(e.message, 1);
  throw e;
}
if (o.out) {
  out.end();
  await once(out, 'finish');
}
