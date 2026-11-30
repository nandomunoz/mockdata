// Protocolo de exportador:
//   serialize(rows, { columns, table })      → texto (o Uint8Array si binary)
//   head(opts) / chunk(rows, opts, first) / tail(opts)  → mismo texto por trozos, para streaming
//   dataset(tables, opts)                   → varias tablas [{ name, columns, rows }] en un solo fichero
const item = (r) => '  ' + JSON.stringify(r, null, 2).replace(/\n/g, '\n  ');

export default {
  id: 'json',
  label: 'JSON',
  ext: 'json',
  mime: 'application/json',
  head: () => '[\n',
  chunk: (rows, o, first) => (first || rows.length === 0 ? '' : ',\n') + rows.map(item).join(',\n'),
  tail: () => '\n]\n',
  serialize: (rows) => JSON.stringify(rows, null, 2) + '\n',
  dataset: (tables) => JSON.stringify(Object.fromEntries(tables.map((t) => [t.name, t.rows])), null, 2) + '\n',
};
