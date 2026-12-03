import { test } from 'node:test';
import assert from 'node:assert/strict';
import { exporterById } from '../src/exporters/index.js';

const columns = ['a', 'b'];
const rows = [{ a: 'x,"y"', b: null }, { a: "o'k <&>", b: 3 }];
const out = (id) => exporterById(id).serialize(rows, { columns, table: 't' });

test('CSV entrecomilla comas y comillas', () => {
  assert.equal(out('csv'), 'a,b\r\n"x,""y""",\r\n' + "o'k <&>,3\r\n");
});
test('CSV y TSV neutralizan fórmulas salvo con escapeFormulas: false', () => {
  const f = [{ a: '=CMD|calc!A1', b: '-3' }, { a: '@SUM(1)', b: -3 }];
  assert.equal(exporterById('csv').serialize(f, { columns }), "a,b\r\n'=CMD|calc!A1,-3\r\n'@SUM(1),-3\r\n");
  assert.equal(exporterById('csv-es').serialize(f, { columns }), "a;b\r\n'=CMD|calc!A1;-3\r\n'@SUM(1);-3\r\n");
  assert.equal(exporterById('tsv').serialize(f, { columns }), "a\tb\n'=CMD|calc!A1\t-3\n'@SUM(1)\t-3\n");
  assert.equal(exporterById('csv').serialize(f, { columns, escapeFormulas: false }), 'a,b\r\n=CMD|calc!A1,-3\r\n@SUM(1),-3\r\n');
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

test('TypeScript declara la interfaz con tipos y nulos', () => {
  const ts = out('ts');
  assert.match(ts, /export interface T \{\n  a: string;\n  b: number \| null;\n\}/);
  assert.match(ts, /export const data: T\[\] = /);
});
test('Python usa None y se lee como JSON salvo los literales', () => {
  const py = out('py');
  assert.match(py, /"b": None,/);
  assert.match(py, /^DATA = \[$/m);
});
test('DBUnit omite los nulos y escapa atributos', () => {
  const x = out('dbunit');
  assert.match(x, /<t a="x,&quot;y&quot;"\/>/);
  assert.match(x, /<t a="o'k &lt;&amp;&gt;" b="3"\/>/);
});
test('OpenAPI incluye esquema con tipos anulables y ejemplos', () => {
  const y = out('openapi');
  assert.match(y, /^openapi: 3\.1\.0$/m);
  assert.match(y, /b:\n {10}type: \[integer, "null"\]/);
  assert.match(y, /TLista:/);
  assert.match(y, /T2:\n/);
});
test('HTML escapa celdas', () => {
  const h = out('html');
  assert.match(h, /<td>o'k &lt;&amp;&gt;<\/td><td>3<\/td>/);
  assert.match(h, /<td>x,&quot;y&quot;<\/td><td><\/td>/);
});

test('CSV para Excel ES usa punto y coma y coma decimal', () => {
  const rowsN = [{ a: 'x;y', b: 3.5 }];
  assert.equal(exporterById('csv-es').serialize(rowsN, { columns }), 'a;b\r\n"x;y";3,5\r\n');
});
test('SQL con CREATE TABLE declara tipos y NOT NULL', () => {
  const s = out('sql-ddl');
  assert.match(s, /^CREATE TABLE "t" \(\n  "a" VARCHAR\(16\) NOT NULL,\n  "b" INTEGER\n\);/);
  assert.match(s, /INSERT INTO "t"/);
});
test('PHP escapa comillas simples y usa null', () => {
  const p = out('php');
  assert.match(p, /'a' => 'o\\'k <&>',/);
  assert.match(p, /'b' => null,/);
});
test('Ruby usa nil y comillas simples', () => {
  const r = out('rb');
  assert.match(r, /'b' => nil,/);
  assert.match(r, /\]\.freeze\n$/);
});
