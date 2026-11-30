import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ConfigError, generateRows, normalizeConfig, serialize } from '../src/core/config.js';
import { EDGE_VALUES } from '../src/edge/index.js';
import { crc32 } from '../src/core/zip.js';
import { columnName } from '../src/exporters/xlsx.js';

test('casos límite: porcentaje, columna edge_cases y valores del catálogo', () => {
  const plan = normalizeConfig({ country: 'es', count: 3000, seed: 'edge', edgeRate: 20, edgeKind: 'negative', fields: ['persona.email', 'persona.edad'] });
  assert.deepEqual(plan.columns, ['email', 'edad', 'edge_cases', 'synthetic']);
  const rows = generateRows(plan);
  let altered = 0;
  for (const r of rows) {
    const cols = r.edge_cases ? r.edge_cases.split(',') : [];
    altered += cols.length;
    if (cols.includes('email')) assert.ok(EDGE_VALUES.email.negative.includes(r.email), String(r.email));
    else assert.match(r.email, /@example\./);
    if (cols.includes('edad')) assert.ok(EDGE_VALUES.number.negative.includes(r.edad), String(r.edad));
  }
  const rate = altered / (rows.length * 2);
  assert.ok(rate > 0.17 && rate < 0.23, String(rate));
});

test('casos límite solo en un campo', () => {
  const plan = normalizeConfig({ country: 'es', count: 500, fields: ['persona.nombre', { id: 'fechas.fecha', edgeRate: 100, edgeKind: 'boundary' }] });
  for (const r of generateRows(plan)) {
    assert.equal(r.edge_cases, 'fecha');
    assert.ok(EDGE_VALUES.date.boundary.includes(r.fecha));
  }
});

test('rangos y distribuciones en campos numéricos', () => {
  const rows = generateRows(normalizeConfig({ country: 'es', count: 4000, fields: [{ id: 'comercio.precio', range: { min: 10, max: 20, distribution: 'normal' } }, { id: 'comercio.stock', range: { min: 5, max: 7 } }] }));
  const mean = rows.reduce((a, r) => a + r.precio, 0) / rows.length;
  assert.ok(Math.abs(mean - 15) < 0.2, String(mean));
  const central = rows.filter((r) => r.precio >= 13.33 && r.precio <= 16.67).length / rows.length;
  assert.ok(central > 0.6, 'normal concentra valores en el centro: ' + central);
  for (const r of rows) {
    assert.ok(r.precio >= 10 && r.precio <= 20);
    assert.ok([5, 6, 7].includes(r.stock));
  }
  const skewed = generateRows(normalizeConfig({ country: 'es', count: 4000, fields: [{ id: 'finanzas.importe', range: { min: 0, max: 100, distribution: 'skewed' } }] }));
  const m2 = skewed.reduce((a, r) => a + r.importe, 0) / skewed.length;
  assert.ok(m2 < 35, 'skewed se acerca al mínimo: ' + m2);
});

test('rango de edad configurable', () => {
  const rows = generateRows(normalizeConfig({ country: 'gb', count: 2000, age: { min: 65, max: 70 }, fields: ['persona.edad', 'persona.fecha_nacimiento'] }));
  for (const r of rows) assert.ok(r.edad >= 65 && r.edad <= 70, String(r.edad));
  const kids = generateRows(normalizeConfig({ country: 'es', count: 500, age: { min: 0, max: 0 }, fields: ['persona.edad'] }));
  assert.ok(kids.every((r) => r.edad === 0));
});

test('errores de las opciones nuevas', () => {
  const bad = [
    { fields: [{ id: 'persona.nombre', range: { min: 1, max: 2 } }] },
    { fields: [{ id: 'comercio.precio', range: { min: 5, max: 1 } }] },
    { fields: ['persona.nombre'], age: { min: 50, max: 20 } },
    { fields: ['persona.nombre'], age: { min: 10.5, max: 20 } },
    { fields: ['persona.nombre'], edgeRate: 101 },
    { fields: ['persona.nombre'], edgeKind: 'raros' },
    { fields: [{ id: 'persona.nombre', extra: 1 }] },
  ];
  for (const cfg of bad) assert.throws(() => normalizeConfig(cfg), ConfigError, JSON.stringify(cfg));
});

test('fechas: hora local con el desfase de la zona del país', () => {
  const rows = generateRows(normalizeConfig({ country: 'es', count: 300, fields: ['fechas.fecha_hora_utc', 'fechas.fecha_hora_local', 'fechas.timestamp_unix'] }));
  for (const r of rows) {
    assert.match(r.fecha_hora_local, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+0[12]:00$/);
    assert.equal(Date.parse(r.fecha_hora_local), Date.parse(r.fecha_hora_utc));
    assert.equal(r.timestamp_unix * 1000, Date.parse(r.fecha_hora_utc));
  }
});

// Lector mínimo de ZIP "stored" para comprobar el XLSX sin dependencias.
function unzip(bytes) {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const end = bytes.length - 22;
  assert.equal(dv.getUint32(end, true), 0x06054b50);
  const count = dv.getUint16(end + 10, true);
  let p = dv.getUint32(end + 16, true);
  const files = {};
  const dec = new TextDecoder();
  for (let i = 0; i < count; i++) {
    assert.equal(dv.getUint32(p, true), 0x02014b50);
    const crc = dv.getUint32(p + 16, true);
    const size = dv.getUint32(p + 24, true);
    const nameLen = dv.getUint16(p + 28, true);
    const offset = dv.getUint32(p + 42, true);
    const name = dec.decode(bytes.subarray(p + 46, p + 46 + nameLen));
    const start = offset + 30 + dv.getUint16(offset + 26, true);
    const data = bytes.subarray(start, start + size);
    assert.equal(crc32(data), crc, name);
    files[name] = dec.decode(data);
    p += 46 + nameLen;
  }
  return files;
}

test('XLSX: ZIP válido, partes OOXML, tipos y escapes', () => {
  const plan = normalizeConfig({ country: 'es', count: 30, format: 'xlsx', fields: ['persona.nombre', 'persona.edad', { id: 'persona.email', edgeRate: 100, edgeKind: 'negative' }] });
  const bytes = serialize(plan, generateRows(plan));
  assert.ok(bytes instanceof Uint8Array);
  const files = unzip(bytes);
  assert.deepEqual(Object.keys(files).sort(), ['[Content_Types].xml', '_rels/.rels', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/workbook.xml', 'xl/worksheets/sheet1.xml'].sort());
  const sheet = files['xl/worksheets/sheet1.xml'];
  assert.match(sheet, /<c r="A1" s="1" t="inlineStr"><is><t xml:space="preserve">nombre<\/t>/);
  assert.match(sheet, /<c r="B2"><v>\d+<\/v><\/c>/);
  assert.match(sheet, /<c r="E2" t="b"><v>1<\/v><\/c>/);
  assert.ok(!/<script>/.test(sheet));
  assert.deepEqual(serialize(plan, generateRows(plan)), bytes, 'determinista');
  assert.equal(columnName(0), 'A');
  assert.equal(columnName(25), 'Z');
  assert.equal(columnName(26), 'AA');
  assert.equal(columnName(701), 'ZZ');
  assert.equal(columnName(702), 'AAA');
});

test('fixture JS es un módulo importable con los mismos datos', async () => {
  const plan = normalizeConfig({ country: 'us', preset: 'usuarios', count: 5, format: 'js' });
  const rows = generateRows(plan);
  const mod = await import('data:text/javascript,' + encodeURIComponent(serialize(plan, rows)));
  assert.deepEqual(mod.default, JSON.parse(JSON.stringify(rows)));
});
