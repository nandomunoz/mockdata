import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exporterById } from '../src/exporters/index.js';

const columns = ['a', 'b'];
const rows = [{ a: 'x,"y"', b: null }, { a: "o'k <&>", b: 3 }];
const out = (id) => exporterById(id).serialize(rows, { columns, table: 't' });

test('CSV entrecomilla comas y comillas', () => {
  assert.equal(out('csv'), 'a,b\r\n"x,""y""",\r\n' + "o'k <&>,3\r\n");
});
test('SQL escapa comillas y usa NULL', () => {
  assert.match(out('sql'), /\('x,"y"', NULL\)/);
  assert.match(out('sql'), /\('o''k <&>', 3\)/);
});
test('XML escapa entidades', () => {
  assert.match(out('xml'), /<a>o'k &lt;&amp;&gt;<\/a>/);
  assert.match(out('xml'), /<b \/>/);
});
test('JSON y NDJSON se vuelven a leer igual', () => {
  assert.deepEqual(JSON.parse(out('json')), rows);
  assert.deepEqual(out('ndjson').trim().split('\n').map((l) => JSON.parse(l)), rows);
});
test('YAML entrecomilla cadenas', () => {
  assert.equal(out('yaml'), '- a: "x,\\"y\\""\n  b: null\n- a: "o\'k <&>"\n  b: 3\n');
});
