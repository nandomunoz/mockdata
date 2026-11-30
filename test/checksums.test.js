import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../src/core/prng.js';
import { isValidDni, isValidLuhn, isValidNie, isValidNino, isValidSsn } from '../src/core/checksums.js';
import es from '../src/locales/es.js';
import us from '../src/locales/us.js';
import gb from '../src/locales/gb.js';

test('validadores con valores de referencia', () => {
  assert.ok(isValidDni('12345678Z'));
  assert.ok(!isValidDni('12345678A'));
  assert.ok(!isValidDni('1234567Z'));
  assert.ok(isValidNie('X1234567L'));
  assert.ok(!isValidNie('X1234567A'));
  assert.ok(isValidSsn('123-45-6789'));
  for (const s of ['000-12-3456', '666-12-3456', '912-34-5678', '123-00-4567', '123-45-0000']) assert.ok(!isValidSsn(s), s);
  assert.ok(isValidNino('AB 12 34 56 C'));
  for (const s of ['QQ 12 34 56 C', 'AB 12 34 56 E', 'GB 12 34 56 A', 'AO 12 34 56 A']) assert.ok(!isValidNino(s), s);
  assert.ok(isValidLuhn('4111 1111 1111 1111'));
  assert.ok(!isValidLuhn('4111 1111 1111 1112'));
});

const N = 3000;
const docs = [
  ['DNI', es.docs[0].make, isValidDni, /^\d{8}[A-Z]$/],
  ['NIE', es.docs[1].make, isValidNie, /^[XYZ]\d{7}[A-Z]$/],
  ['SSN', us.docs[0].make, isValidSsn, /^\d{3}-\d{2}-\d{4}$/],
  ['NINO', gb.docs[0].make, isValidNino, /^[A-Z]{2} \d{2} \d{2} \d{2} [A-D]$/],
];

for (const [name, make, isValid, shape] of docs) {
  test(name + ': valid pasa el control, safe e invalid no', () => {
    const rng = createRng('docs-' + name);
    for (let i = 0; i < N; i++) {
      const v = make(rng, 'valid');
      assert.ok(isValid(v), 'valid: ' + v);
      const s = make(rng, 'safe');
      assert.ok(!isValid(s), 'safe: ' + s);
      assert.match(s, shape, 'safe conserva la forma: ' + s);
      const x = make(rng, 'invalid');
      assert.ok(!isValid(x), 'invalid: ' + x);
    }
  });
}
