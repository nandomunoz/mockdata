const ident = (s) => '"' + String(s).replace(/[^A-Za-z0-9_]/g, '_') + '"';
const literal = (v) => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v) : 'NULL';
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  return "'" + String(v).replace(/'/g, "''") + "'";
};
const GROUP = 100; // filas por INSERT; el streaming trocea en múltiplos de 100

function chunk(rows, { columns, table }, first) {
  const head = 'INSERT INTO ' + ident(table || 'datos_qa') + ' (' + columns.map(ident).join(', ') + ') VALUES\n';
  const groups = [];
  for (let i = 0; i < rows.length; i += GROUP) {
    groups.push(head + rows.slice(i, i + GROUP).map((r) => '  (' + columns.map((c) => literal(r[c])).join(', ') + ')').join(',\n') + ';');
  }
  return groups.length ? (first ? '' : '\n') + groups.join('\n\n') + '\n' : '';
}

export default {
  id: 'sql',
  label: 'SQL (INSERT)',
  ext: 'sql',
  mime: 'application/sql',
  chunk,
  serialize: (rows, o) => chunk(rows, o, true),
  // Tablas en orden (padres antes que hijos), así las claves foráneas ya existen al insertar.
  dataset: (tables) => tables.map((t) => '-- Tabla ' + t.name + '\n' + chunk(t.rows, { columns: t.columns, table: t.name }, true)).join('\n'),
};
