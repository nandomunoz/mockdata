import { neutralize } from './formula.js';

const cell = (v, safe) => {
  if (v === null || v === undefined) return '';
  const s = String(v).replace(/[\t\r\n]+/g, ' ');
  return safe && typeof v === 'string' ? neutralize(s) : s;
};

function chunk(rows, { columns, escapeFormulas = true }, first) {
  const out = first ? [columns.join('\t')] : [];
  for (const r of rows) out.push(columns.map((c) => cell(r[c], escapeFormulas)).join('\t'));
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
