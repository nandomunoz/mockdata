// Las cadenas siempre van entre comillas dobles (JSON es YAML válido para escalares).
const scalar = (v) => (v === null || v === undefined ? 'null' : typeof v === 'string' ? JSON.stringify(v) : String(v));
const item = (r, columns, pad = '') => columns.map((c, i) => pad + (i === 0 ? '- ' : '  ') + c + ': ' + scalar(r[c])).join('\n') + '\n';
const chunk = (rows, { columns }) => rows.map((r) => item(r, columns)).join('');

export default {
  id: 'yaml',
  label: 'YAML',
  ext: 'yaml',
  mime: 'application/yaml',
  chunk,
  serialize: chunk,
  dataset: (tables) => tables.map((t) => t.name + ':' + (t.rows.length ? '\n' + t.rows.map((r) => item(r, t.columns, '  ')).join('') : ' []\n')).join(''),
};
