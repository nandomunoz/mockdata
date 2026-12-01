import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import en from '../src/ui/i18n/en.js';
import ar from '../src/ui/i18n/ar.js';

// Cada t('…') del código tiene traducción en inglés y en árabe, con los mismos {marcadores}.
const keys = new Set();
for (const f of ['../src/ui/main.js', '../src/ui/tour.js', '../src/ui/components/md-field-search.js', '../src/ui/components/md-record.js']) {
  const src = readFileSync(new URL(f, import.meta.url), 'utf8');
  for (const m of src.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)) keys.add(m[1].replace(/\\'/g, "'"));
}
const marks = (s) => (s.match(/\{\{?\w+\}?\}/g) || []).sort().join(',');

for (const [name, dict] of [['en', en], ['ar', ar]]) {
  test('las cadenas del código están traducidas: ' + name, () => {
    const missing = [...keys].filter((k) => !dict[k]);
    assert.deepEqual(missing, []);
    const bad = [...keys].filter((k) => marks(k) !== marks(dict[k]));
    assert.deepEqual(bad, []);
  });
}
