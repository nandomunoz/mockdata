import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigError, generateBatch, generateRows, normalizeConfig, serialize } from '../src/core/config.js';
import { countries } from '../src/locales/index.js';
import { aggregate } from '../src/core/engine.js';
import { categories, isAvailable } from '../src/domains/index.js';

const base = { country: 'es', preset: 'usuarios', count: 50, seed: 'det' };

test('misma configuración y semilla, mismos datos', () => {
  const a = serialize(normalizeConfig(base), generateRows(normalizeConfig(base)));
  const b = serialize(normalizeConfig(base), generateRows(normalizeConfig(base)));
  assert.equal(a, b);
});

test('otra semilla u otro lote cambian los datos', () => {
  const p = normalizeConfig(base);
  const q = normalizeConfig({ ...base, seed: 'otra' });
  assert.notDeepEqual(generateBatch(p, 0), generateBatch(q, 0));
  assert.notDeepEqual(generateBatch(p, 0), generateBatch(p, 1));
});

test('todos los campos de todos los países generan valores', () => {
  for (const country of countries) {
    const fields = categories.flatMap((c) => c.fields.filter((f) => isAvailable(f, country)).map((f) => c.id + '.' + f.key));
    for (const validity of ['safe', 'valid', 'invalid']) {
      const plan = normalizeConfig({ country: country.id, fields, count: 20, validity });
      for (const row of generateBatch(plan, 0)) {
        for (const col of plan.columns) assert.ok(row[col] !== undefined && row[col] !== '', country.id + ' ' + col);
      }
    }
  }
});

test('validez por campo y renombrado de columnas', () => {
  const plan = normalizeConfig({ country: 'es', count: 5, fields: ['documentos.dni', { id: 'documentos.dni', as: 'dni_ok', validity: 'valid' }] });
  assert.deepEqual(plan.columns, ['dni', 'dni_ok', 'synthetic']);
});

test('porcentaje de vacíos', () => {
  const rows = generateRows(normalizeConfig({ ...base, count: 2000, blankRate: 30, preset: undefined, fields: ['persona.nombre'] }));
  const blanks = rows.filter((r) => r.nombre === null).length / rows.length;
  assert.ok(blanks > 0.25 && blanks < 0.35, String(blanks));
});

test('errores de configuración, todos a la vez', () => {
  try {
    normalizeConfig({ country: 'us', count: 0, fields: ['documentos.dni', 'nada.x'], validity: 'casi', foo: 1 });
    assert.fail('debía lanzar');
  } catch (e) {
    assert.ok(e instanceof ConfigError);
    assert.equal(e.errors.length, 5, e.errors.join(' | '));
  }
  assert.throws(() => normalizeConfig({ country: 'es' }), ConfigError);
  assert.throws(() => normalizeConfig({ fields: ['persona.nombre', { id: 'persona.apellidos', as: 'nombre' }] }), /repetida/);
});

test('aggregate min/max no desborda la pila con muchos valores', () => {
  const big = Array.from({ length: 300000 }, (_, i) => i - 5);
  assert.equal(aggregate('min', big), -5);
  assert.equal(aggregate('max', big), 299994);
});
