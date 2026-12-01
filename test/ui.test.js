import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { highlight, esc } from '../src/ui/highlight.js';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

test('highlight: escapa HTML y marca claves, cadenas, números y palabras clave', () => {
  assert.equal(esc('<a & b>'), '&lt;a &amp; b&gt;');
  const out = highlight('{"a": "x<y", "n": 12, "ok": true}', 'json');
  assert.match(out, /<span class="t-key">"a"<\/span>/);
  assert.match(out, /<span class="t-str">"x&lt;y"<\/span>/);
  assert.match(out, /<span class="t-num">12<\/span>/);
  assert.match(out, /<span class="t-kw">true<\/span>/);
  assert.ok(!out.includes('<y'), 'el HTML del dato no se cuela sin escapar');
});

test('highlight: CSV resalta solo la cabecera', () => {
  const out = highlight('a,b\n1,2', 'csv');
  assert.equal(out, '<span class="t-key">a,b</span>\n1,2');
});

// Cada $('id') de main.js existe en index.html, en un componente o se crea desde el código.
test('los id que usa main.js existen en index.html o en los componentes', () => {
  const main = read('../src/ui/main.js');
  const html = read('../index.html');
  const parts = readdirSync(new URL('../src/ui/components/', import.meta.url)).map((f) => read('../src/ui/components/' + f));
  const known = (id) =>
    html.includes('id="' + id + '"') || parts.some((p) => p.includes('id="' + id + '"')) ||
    new RegExp("id: '" + id + "'|id = '" + id + "'|\\bid:\\s*[^,}]*'" + id.split('-')[0] + "-").test(main);
  const used = new Set([...main.matchAll(/\$\('([\w-]+)'\)/g)].map((m) => m[1]));
  const missing = [...used].filter((id) => !known(id));
  assert.deepEqual(missing, []);
});

test('index.html: los web components y LUZ están conectados', () => {
  const html = read('../index.html');
  assert.match(html, /<md-field-search class="search">/);
  assert.equal((html.match(/<md-record /g) || []).length, 2);
  assert.match(html, /<luz-theme-mode inline>/);
  assert.match(html, /luz\.min\.css[\s\S]*luz-bridge\.css[\s\S]*theme\.css[\s\S]*site\.css/);
  assert.ok(!html.includes('data-close'), 'los diálogos legales se cierran con commandfor/command');
});
