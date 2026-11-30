const cell = (v) => (v === null || v === undefined ? '' : String(v).replace(/[\t\r\n]+/g, ' '));

function chunk(rows, { columns }, first) {
  const out = first ? [columns.join('\t')] : [];
  for (const r of rows) out.push(columns.map((c) => cell(r[c])).join('\t'));
  return out.length ? out.join('\n') + '\n' : '';
}

export default {
  id: 'tsv',
  label: 'TSV (tabulador)',
  ext: 'tsv',
  mime: 'text/tab-separated-values',
  bom: true,
  chunk,
  serialize: (rows, o) => chunk(rows, o, true),
};
