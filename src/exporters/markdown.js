const cell = (v) => (v === null || v === undefined ? '' : String(v).replace(/\|/g, '\\|').replace(/\r?\n/g, ' '));

function chunk(rows, { columns }, first) {
  const out = first ? ['| ' + columns.join(' | ') + ' |', '| ' + columns.map(() => '---').join(' | ') + ' |'] : [];
  for (const r of rows) out.push('| ' + columns.map((c) => cell(r[c])).join(' | ') + ' |');
  return out.length ? out.join('\n') + '\n' : '';
}

export default {
  id: 'markdown',
  label: 'Markdown (tabla)',
  ext: 'md',
  mime: 'text/markdown',
  chunk,
  serialize: (rows, o) => chunk(rows, o, true),
  dataset: (tables) => tables.map((t) => '## ' + t.name + '\n\n' + chunk(t.rows, { columns: t.columns }, true)).join('\n'),
};
