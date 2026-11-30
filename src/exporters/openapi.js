// Documento OpenAPI 3.1 (YAML) con el esquema de cada tabla y los registros como ejemplos,
// para servir respuestas de prueba (mocks) o documentar una API con datos sintéticos.
import { inferColumn } from './infer.js';

const MAX_EXAMPLES = 50; // ejemplos individuales; la lista completa va en un ejemplo aparte
const scalar = (v) => (v === null || v === undefined ? 'null' : typeof v === 'string' ? JSON.stringify(v) : String(v));
const key = (k) => (/^[A-Za-z_][\w-]*$/.test(k) ? k : JSON.stringify(k));
const schemaName = (t) => {
  const s = String(t || 'registro').replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : ''));
  return s.charAt(0).toUpperCase() + s.slice(1);
};
const JSON_TYPE = { string: 'string', integer: 'integer', number: 'number', boolean: 'boolean' };

function schema(rows, columns, pad) {
  const lines = [pad + 'type: object', pad + 'required: [' + columns.map(key).join(', ') + ']', pad + 'properties:'];
  for (const c of columns) {
    const t = inferColumn(rows, c);
    lines.push(pad + '  ' + key(c) + ':');
    if (t.type === 'mixed') lines.push(pad + '    type: [string, number, boolean' + (t.nullable ? ', "null"' : '') + ']');
    else if (t.type === 'null') lines.push(pad + '    type: "null"');
    else if (t.nullable) lines.push(pad + '    type: [' + JSON_TYPE[t.type] + ', "null"]');
    else lines.push(pad + '    type: ' + JSON_TYPE[t.type]);
    if (t.format) lines.push(pad + '    format: ' + t.format);
  }
  return lines.join('\n') + '\n';
}
const object = (r, columns, pad) => columns.map((c) => pad + key(c) + ': ' + scalar(r[c])).join('\n') + '\n';
const list = (rows, columns, pad) => rows.map((r) => columns.map((c, i) => pad + (i === 0 ? '- ' : '  ') + key(c) + ': ' + scalar(r[c])).join('\n')).join('\n') + '\n';

function components(tables) {
  let out = 'components:\n  schemas:\n';
  for (const t of tables) out += '    ' + schemaName(t.name) + ':\n' + schema(t.rows, t.columns, '      ');
  out += '  examples:\n';
  for (const t of tables) {
    const n = schemaName(t.name);
    out += '    ' + n + 'Lista:\n      summary: ' + JSON.stringify(t.rows.length + ' registros de ' + t.name) + '\n      value:' + (t.rows.length ? '\n' + list(t.rows, t.columns, '        ') : ' []\n');
    t.rows.slice(0, MAX_EXAMPLES).forEach((r, i) => {
      out += '    ' + n + (i + 1) + ':\n      summary: ' + JSON.stringify(t.name + ' · registro ' + (i + 1)) + '\n      value:\n' + object(r, t.columns, '        ');
    });
  }
  return out;
}
const HEAD = 'openapi: 3.1.0\ninfo:\n  title: MockData · datos sintéticos\n  version: 1.0.0\n  description: Ejemplos generados por MockData. No son datos reales.\npaths: {}\n';

export default {
  id: 'openapi',
  label: 'OpenAPI 3.1 (ejemplos)',
  ext: 'openapi.yaml',
  mime: 'application/yaml',
  serialize: (rows, { columns, table }) => HEAD + components([{ name: table || 'registro', columns, rows }]),
  dataset: (tables) => HEAD + components(tables),
};
