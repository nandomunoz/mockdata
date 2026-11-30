// CSV para Excel en español: punto y coma como separador y coma decimal.
const cell = (v) => {
  if (v === null || v === undefined) return '';
  const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v);
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const EOL = '\r\n';

function chunk(rows, { columns }, first) {
  const out = first ? [columns.map(cell).join(';')] : [];
  for (const r of rows) out.push(columns.map((c) => cell(r[c])).join(';'));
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
