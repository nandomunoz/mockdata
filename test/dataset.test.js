import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import {
  ConfigError, GenerationError, datasetFile, generateDataset, generateRows, normalizeConfig, serialize, serializeDataset, streamOutput,
} from '../src/core/config.js';
import { exporters } from '../src/exporters/index.js';
import { profiles } from '../src/profiles/profiles.js';
import { createRng } from '../src/core/prng.js';
import { isLuhnish, isValidImei, isValidNhs } from './helpers.js';
import gb from '../src/locales/gb.js';
import telecom from '../src/domains/telecom.js';

const CLI = new URL('../bin/mockdata.js', import.meta.url).pathname;
const byName = (tables) => Object.fromEntries(tables.map((t) => [t.name, t]));

test('e-commerce: claves foráneas, cardinalidad, copias, calculados y agregados', () => {
  const plan = normalizeConfig({ profile: 'ecommerce-us', count: 300, seed: 'fk' });
  const { clientes, pedidos, lineas } = byName(generateDataset(plan));
  assert.equal(clientes.rows.length, 300);
  const clientById = new Map(clientes.rows.map((c) => [c.id, c]));
  assert.equal(clientById.size, 300, 'ids de cliente únicos');
  const perClient = new Map();
  for (const p of pedidos.rows) {
    const c = clientById.get(p.cliente_id);
    assert.ok(c, 'todo pedido apunta a un cliente');
    assert.equal(p.email_envio, c.email);
    assert.equal(p.direccion_envio, c.direccion_completa);
    perClient.set(p.cliente_id, (perClient.get(p.cliente_id) || 0) + 1);
  }
  for (const n of perClient.values()) assert.ok(n >= 1 && n <= 5);
  assert.ok(perClient.size < 300, 'con skewed hay clientes sin pedidos');
  const orders = new Map(pedidos.rows.map((p) => [p.id, { p, lines: [] }]));
  for (const l of lineas.rows) {
    assert.ok(orders.has(l.pedido_id), 'toda línea apunta a un pedido');
    assert.equal(l.importe, Math.round(l.precio * l.cantidad * 100) / 100);
    orders.get(l.pedido_id).lines.push(l);
  }
  for (const { p, lines } of orders.values()) {
    assert.ok(lines.length >= 1 && lines.length <= 4);
    assert.equal(p.num_lineas, lines.length);
    assert.equal(p.total, Math.round(lines.reduce((a, l) => a + l.importe, 0) * 100) / 100);
  }
  assert.deepEqual(pedidos.columns, ['cliente_id', 'id', 'fecha_pedido', 'estado_pedido', 'email_envio', 'direccion_envio', 'num_lineas', 'total', 'synthetic']);
});

test('todos los perfiles generan, son deterministas y respetan la unicidad declarada', () => {
  for (const p of profiles) {
    const plan = normalizeConfig({ profile: p.id, seed: 'perfiles' });
    const a = generateDataset(plan);
    assert.deepEqual(generateDataset(normalizeConfig({ profile: p.id, seed: 'perfiles' })), a, p.id);
    for (const t of plan.tables) {
      const rows = a.find((x) => x.name === t.name).rows;
      for (const f of t.fields.filter((f) => f.unique)) {
        const values = rows.map((r) => r[f.column]);
        assert.equal(new Set(values).size, values.length, p.id + '.' + t.name + '.' + f.column);
      }
    }
  }
});

test('pacientes-gb: NHS de pruebas (999) válido e IMC coherente', () => {
  const { pacientes } = byName(generateDataset(normalizeConfig({ profile: 'pacientes-gb', count: 300 })));
  for (const r of pacientes.rows) {
    assert.ok(isValidNhs(r.nhs) && r.nhs.startsWith('999'), r.nhs);
    assert.ok(Math.abs(r.imc - r.peso_kg / (r.altura_cm / 100) ** 2) < 0.06, JSON.stringify(r));
    assert.ok(r.edad >= 18 && r.edad <= 95);
  }
});

test('NHS e IMEI: valid pasa el control, invalid no; safe usa rangos de prueba', () => {
  const rng = createRng('nhs');
  const nhs = gb.docs.find((d) => d.id === 'nhs').make;
  const imei = telecom.fields.find((f) => f.key === 'imei').gen;
  for (let i = 0; i < 2000; i++) {
    assert.ok(isValidNhs(nhs(rng, 'valid')));
    assert.ok(!isValidNhs(nhs(rng, 'invalid')));
    for (const validity of ['safe', 'valid', 'invalid']) {
      const v = imei({ rng, validity });
      assert.equal(isValidImei(v), validity !== 'invalid', v);
      if (validity === 'safe') assert.ok(v.startsWith('00'));
    }
  }
  assert.ok(isLuhnish('490154203237518'));
});

test('unicidad: rehace el registro y avisa cuando no hay valores suficientes', () => {
  const ok = generateRows(normalizeConfig({ count: 1500, fields: [{ id: 'persona.email', unique: true }, 'persona.nombre'] }));
  assert.equal(new Set(ok.map((r) => r.email)).size, 1500);
  for (const r of ok) assert.match(r.email, new RegExp('^' + r.nombre.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase() + '\\.'));
  assert.throws(() => generateRows(normalizeConfig({ count: 100, fields: [{ id: 'persona.sexo', unique: true }] })), GenerationError);
});

test('errores de tablas', () => {
  const bad = [
    { tables: [{ name: 'a', fields: ['persona.id'] }, { name: 'b', parent: 'zz', fields: ['persona.nombre'] }] },
    { tables: [{ name: 'b', parent: 'a', fields: ['persona.nombre'] }, { name: 'a', fields: ['persona.id'] }] },
    { tables: [{ name: 'a', fields: ['persona.nombre'] }, { name: 'b', parent: 'a', fields: ['persona.nombre'] }] }, // a no tiene «id»
    { tables: [{ name: 'a', fields: ['persona.id', { as: 'x', parent: 'id' }] }] },
    { tables: [{ name: 'a', fields: ['persona.id', { as: 'x', compute: { op: 'multiply', of: ['nada'] } }] }] },
    { tables: [{ name: 'a', fields: ['persona.id'], aggregates: [{ as: 't', table: 'b', op: 'sum', of: 'x' }] }] },
    { tables: [{ name: 'a', fields: ['persona.id'] }, { name: 'b', parent: 'a', per: { min: 3, max: 1 }, fields: ['persona.nombre'] }] },
    { tables: [{ name: 'a', count: 2, fields: ['persona.id'] }, { name: 'b', parent: 'a', count: 3, fields: ['persona.nombre'] }] },
    { tables: [{ name: 'a', fields: ['persona.id'] }], batches: 2 },
    { fields: [{ as: 'x', compute: { op: 'sum', of: ['a'] } }] },
    { profile: 'nada' },
    { profile: 'banca-es', fields: ['persona.nombre'] },
    { profile: 'banca-es', country: 'us' }, // el DNI no existe en EE. UU.
  ];
  for (const cfg of bad) assert.throws(() => normalizeConfig(cfg), ConfigError, JSON.stringify(cfg));
});

test('streaming: mismos bytes que serialize con trozos de cualquier tamaño', () => {
  for (const exp of exporters.filter((e) => e.chunk)) {
    const plan = normalizeConfig({ preset: 'usuarios', count: 237, batches: 3, format: exp.id, blankRate: 10, edgeRate: 10, seed: 'stream' });
    const whole = serialize(plan, generateRows(plan));
    for (const size of [100, 500, 5000]) assert.equal([...streamOutput(plan, size)].join(''), whole, exp.id + ' ' + size);
  }
});

test('varias tablas en cada formato', () => {
  const plan = normalizeConfig({ profile: 'ecommerce-us', count: 8, seed: 'fmt' });
  const tables = generateDataset(plan);
  const json = JSON.parse(serializeDataset(plan, tables, exporters.find((e) => e.id === 'json')));
  assert.deepEqual(Object.keys(json), ['clientes', 'pedidos', 'lineas']);
  const sql = serializeDataset(plan, tables, exporters.find((e) => e.id === 'sql'));
  assert.ok(sql.indexOf('INSERT INTO "clientes"') < sql.indexOf('INSERT INTO "pedidos"'));
  assert.ok(sql.indexOf('INSERT INTO "pedidos"') < sql.indexOf('INSERT INTO "lineas"'));
  const nd = serializeDataset(plan, tables, exporters.find((e) => e.id === 'ndjson')).trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(nd.length, tables.reduce((a, t) => a + t.rows.length, 0));
  assert.equal(nd[0]._table, 'clientes');
  for (const exp of exporters) {
    const out = serializeDataset(plan, tables, exp);
    const info = datasetFile(exp);
    assert.equal(out instanceof Uint8Array, info.binary, exp.id);
    if (info.ext === 'zip' || exp.id === 'xlsx') assert.equal(String.fromCharCode(out[0], out[1]), 'PK', exp.id);
  }
});

test('CLI: perfil con -n y el mismo resultado que el núcleo', () => {
  const plan = normalizeConfig({ profile: 'banca-es', count: 7, seed: 'cli', format: 'json' });
  const expected = serializeDataset(plan, generateDataset(plan));
  const got = execFileSync(process.execPath, [CLI, '-P', 'banca-es', '-n', '7', '-s', 'cli'], { encoding: 'utf8' });
  assert.equal(got, expected);
});
