// CSV para Excel en español: punto y coma como separador y coma decimal.
import { neutralize } from './formula.js';

const cell = (v, safe) => {
  if (v === null || v === undefined) return '';
  let s = typeof v === 'number' ? String(v).replace('.', ',') : String(v);
  if (safe && typeof v === 'string') s = neutralize(s);
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const EOL = '\r\n';

function chunk(rows, { columns, escapeFormulas = true }, first) {
  const out = first ? [columns.map((c) => cell(c, escapeFormulas)).join(';')] : [];
  for (const r of rows) out.push(columns.map((c) => cell(r[c], escapeFormulas)).join(';'));
  return out.length ? out.join(EOL) + EOL : '';
}

export default {
  id: 'csv-es',
  label: 'CSV con punto y coma (Excel ES)',
  ext: 'csv',
  mime: 'text/csv',
  bom: true,
  chunk,
  serialize: (rows, o) => chunk(rows, o, true),
};
