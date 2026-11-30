const chunk = (rows) => rows.map((r) => JSON.stringify(r) + '\n').join('');

export default {
  id: 'ndjson',
  label: 'NDJSON (JSON por línea)',
  ext: 'ndjson',
  mime: 'application/x-ndjson',
  chunk,
  serialize: chunk,
  // Varias tablas: cada línea lleva "_table" con el nombre de su tabla.
  dataset: (tables) => tables.map((t) => chunk(t.rows.map((r) => ({ _table: t.name, ...r })))).join(''),
};
