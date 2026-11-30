const cell = (v) => {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const EOL = '\r\n';

function chunk(rows, { columns }, first) {
  const out = first ? [columns.map(cell).join(',')] : [];
  for (const r of rows) out.push(columns.map((c) => cell(r[c])).join(','));
  return out.length ? out.join(EOL) + EOL : '';
}

export default {
  id: 'csv',
  label: 'CSV',
  ext: 'csv',
  mime: 'text/csv',
  bom: true,
  chunk,
  serialize: (rows, o) => chunk(rows, o, true),
};
