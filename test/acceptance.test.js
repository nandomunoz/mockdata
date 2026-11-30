import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { AGGREGATE_OPS, COMPUTE_OPS, DISTRIBUTIONS, EDGE_KINDS, generateRows, normalizeConfig, serialize, VALIDITY } from '../src/core/config.js';
import { profiles } from '../src/profiles/profiles.js';
import { ageAt } from '../src/core/dates.js';
import { isValidDni, isValidNino, isValidSsn } from '../src/core/checksums.js';
import { countries } from '../src/locales/index.js';
import { presets } from '../src/profiles/presets.js';
import { exporters } from '../src/exporters/index.js';
import es from '../src/locales/es.js';

const CLI = new URL('../bin/mockdata.js', import.meta.url).pathname;

test('1000 usuarios ES con todos los campos y sin errores de formato', () => {
  const fields = ['persona.id', 'persona.nombre', 'persona.apellidos', 'persona.email', 'persona.telefono', 'persona.telefono_e164',
    'persona.fecha_nacimiento', 'persona.edad', 'persona.documento', 'direccion.calle', 'direccion.ciudad', 'direccion.region',
    'direccion.codigo_postal', 'direccion.latitud', 'direccion.longitud', 'documentos.nie'];
  const rows = generateRows(normalizeConfig({ country: 'es', count: 1000, seed: 'acept', fields }));
  assert.equal(rows.length, 1000);
  for (const r of rows) {
    assert.match(r.id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    assert.match(r.email, /^[a-z]+\.[a-z]+\d{1,2}@example\.(com|org|net)$/);
    assert.match(r.telefono, /^\+34 0\d{2} \d{3} \d{3}$/);
    assert.equal(r.telefono_e164, r.telefono.replace(/ /g, ''));
    assert.match(r.fecha_nacimiento, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(r.edad, ageAt(Date.parse(r.fecha_nacimiento)));
    assert.ok(r.edad >= 18 && r.edad <= 85);
    assert.match(r.documento, /^\d{8}[A-Z]$/);
    assert.ok(!isValidDni(r.documento), 'safe nunca pasa el control');
    const place = es.places.find((p) => p.city === r.ciudad);
    assert.equal(place.region, r.region);
    const cp = Number(r.codigo_postal);
    assert.ok(/^\d{5}$/.test(r.codigo_postal) && cp >= place.postal[0] && cp <= place.postal[1], r.ciudad + ' ' + r.codigo_postal);
    assert.ok(Math.abs(r.latitud - place.lat) <= 0.05 && Math.abs(r.longitud - place.lon) <= 0.05);
  }
});

test('modo valid en ES, US y GB pasa los validadores oficiales', () => {
  const check = { es: ['documentos.dni', isValidDni], us: ['documentos.ssn', isValidSsn], gb: ['documentos.nino', isValidNino] };
  for (const [country, [field, ok]] of Object.entries(check)) {
    const plan = normalizeConfig({ country, count: 1000, validity: 'valid', fields: [field, 'persona.telefono_e164'] });
    for (const r of generateRows(plan)) {
      assert.ok(ok(r[plan.columns[0]]), country + ' ' + r[plan.columns[0]]);
      assert.match(r.telefono_e164, /^\+[1-9]\d{9,13}$/);
    }
  }
});

test('10 000 registros en menos de 1 s', () => {
  const plan = normalizeConfig({ country: 'es', preset: 'usuarios', count: 10000, seed: 'perf' });
  const t = performance.now();
  serialize(plan, generateRows(plan));
  const ms = performance.now() - t;
  assert.ok(ms < 1000, ms.toFixed(0) + ' ms');
});

test('el CLI produce los mismos bytes que el núcleo (que usa la web)', () => {
  for (const format of ['csv', 'json', 'sql']) {
    const cfg = { country: 'gb', preset: 'usuarios', count: 40, batches: 3, seed: 'cli', format, validity: 'valid' };
    const expected = serialize(normalizeConfig(cfg), generateRows(normalizeConfig(cfg)));
    const got = execFileSync(process.execPath, [CLI, '-c', 'gb', '-p', 'usuarios', '-n', '40', '-b', '3', '-s', 'cli', '-F', format, '--validity', 'valid'], { encoding: 'utf8' });
    assert.equal(got, expected, format);
  }
});

test('el CLI rechaza una configuración incorrecta con código 2', () => {
  try {
    execFileSync(process.execPath, [CLI, '-c', 'zz', '-f', 'persona.nombre'], { encoding: 'utf8', stdio: 'pipe' });
    assert.fail('debía fallar');
  } catch (e) {
    assert.equal(e.status, 2);
    assert.match(e.stderr, /País desconocido/);
  }
});

test('el JSON Schema enumera lo mismo que el código', () => {
  const schema = JSON.parse(readFileSync(new URL('../schemas/config.schema.json', import.meta.url), 'utf8'));
  assert.deepEqual(schema.properties.country.enum, countries.map((c) => c.id));
  assert.deepEqual(schema.properties.preset.enum, presets.map((p) => p.id));
  assert.deepEqual(schema.properties.format.enum, exporters.map((e) => e.id));
  assert.deepEqual(schema.$defs.validity.enum, VALIDITY);
  assert.deepEqual(schema.$defs.edgeKind.enum, EDGE_KINDS);
  assert.deepEqual(schema.$defs.distribution.enum, DISTRIBUTIONS);
  assert.deepEqual(schema.properties.profile.enum, profiles.map((p) => p.id));
  assert.deepEqual(schema.properties.tables.items.properties.aggregates.items.properties.op.enum, AGGREGATE_OPS);
  assert.deepEqual(schema.$defs.field.oneOf[3].properties.compute.properties.op.enum, COMPUTE_OPS);
});
