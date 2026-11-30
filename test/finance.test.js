import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/prng.js';
import {
  isValidAba, isValidCcc, isValidCif, isValidEin, isValidGbVat, isValidIban, isValidLuhn,
} from '../src/core/checksums.js';
import { TEST_CARDS } from '../src/domains/finanzas.js';
import { generateRows, normalizeConfig } from '../src/core/config.js';
import es from '../src/locales/es.js';
import us from '../src/locales/us.js';
import gb from '../src/locales/gb.js';

test('validadores con valores de referencia', () => {
  assert.ok(isValidIban('ES91 2100 0418 4502 0005 1332'));
  assert.ok(isValidIban('GB29 NWBK 6016 1331 9268 19'));
  assert.ok(!isValidIban('ES00 2100 0418 4502 0005 1332'));
  assert.ok(!isValidIban('GB29 NWBK 6016 1331 9268 1'));
  assert.ok(isValidCcc('21000418450200051332'));
  assert.ok(isValidAba('021000021'));
  assert.ok(!isValidAba('021000022'));
  assert.ok(isValidCif('B12345674'));
  assert.ok(!isValidCif('B12345675'));
  assert.ok(isValidEin('12-3456789'));
  assert.ok(!isValidEin('00-3456789'));
  assert.ok(isValidGbVat('GB 980 7806 84'));
  assert.ok(!isValidGbVat('GB 980 7806 85'));
});

test('todas las tarjetas de prueba pasan Luhn', () => {
  for (const [brand, n] of TEST_CARDS) assert.ok(isValidLuhn(n), brand + ' ' + n);
});

const N = 2000;
const cases = [
  ['IBAN ES', es.account, (s) => isValidIban(s) && isValidCcc(s.replace(/\s/g, '').slice(4))],
  ['IBAN GB', gb.account, isValidIban],
  ['ABA US', us.account, (s) => isValidAba(s.split(' ')[0])],
  ['CIF', es.taxId, isValidCif],
  ['EIN', us.taxId, isValidEin],
  ['VAT GB', gb.taxId, isValidGbVat],
];
for (const [name, make, isValid] of cases) {
  test(name + ': valid pasa el control, safe e invalid no', () => {
    const rng = createRng('fin-' + name);
    for (let i = 0; i < N; i++) {
      const v = make(rng, 'valid');
      assert.ok(isValid(v), 'valid: ' + v);
      const s = make(rng, 'safe');
      assert.ok(!isValid(s), 'safe: ' + s);
      const x = make(rng, 'invalid');
      assert.ok(!isValid(x), 'invalid: ' + x);
    }
  });
}

test('tarjetas: safe y valid son de la lista de pruebas; invalid rompe Luhn; caducidad coherente', () => {
  const official = new Set(TEST_CARDS.map(([, n]) => n));
  for (const validity of ['safe', 'valid', 'invalid']) {
    const plan = normalizeConfig({ country: 'us', count: 500, validity, fields: ['finanzas.tarjeta', 'finanzas.marca_tarjeta', 'finanzas.caducidad', 'finanzas.cvv'] });
    for (const r of generateRows(plan)) {
      const n = r.tarjeta.replace(/\s/g, '');
      if (validity === 'invalid') assert.ok(!isValidLuhn(n), n);
      else assert.ok(official.has(n), n);
      assert.equal(r.cvv.length, r.marca_tarjeta === 'American Express' ? 4 : 3);
      const [mm, yy] = r.caducidad.split('/').map(Number);
      const months = (2000 + yy) * 12 + mm - 1;
      const ref = 2026 * 12;
      if (validity === 'invalid') assert.ok(mm === 13 || months < ref, r.caducidad);
      else assert.ok(mm >= 1 && mm <= 12 && months > ref, r.caducidad);
    }
  }
});
