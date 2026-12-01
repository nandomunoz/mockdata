import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uniqueSeed, randomPart } from '../src/core/seed.js';

test('la semilla por defecto lleva país, fecha, hora y una parte aleatoria', () => {
  const s = uniqueSeed('ES', new Date(2026, 11, 1, 7, 6, 52), 'abc123');
  assert.equal(s, 'es-20261201-070652-abc123');
});

test('dos semillas creadas en el mismo segundo son distintas', () => {
  const when = new Date(2026, 11, 1, 7, 6, 52);
  const seen = new Set(Array.from({ length: 200 }, () => uniqueSeed('es', when)));
  assert.ok(seen.size > 195);
  assert.match(randomPart(), /^[0-9a-z]{6}$/);
});
