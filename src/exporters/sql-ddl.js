// SQL con CREATE TABLE (tipos deducidos de los datos) seguido de los INSERT.
import sql from './sql.js';
import { inferColumn } from './infer.js';

const ident = (s) => '"' + String(s).replace(/[^A-Za-z0-9_]/g, '_') + '"';
// Columnas con casos límite inyectados: texto, para que la base de datos acepte también los valores imposibles.
const hasEdges = (rows, col) => rows.some((r) => typeof r.edge_cases === 'string' && r.edge_cases.split(',').includes(col));
function sqlType(rows, col) {
  if (hasEdges(rows, col)) return 'TEXT';
  const t = inferColumn(rows, col);
  if (t.type === 'integer') return rows.some((r) => Math.abs(r[col]) > 2147483647) ? 'BIGINT' : 'INTEGER';
  if (t.type === 'number') return 'NUMERIC';
  if (t.type === 'boolean') return 'BOOLEAN';
  if (t.format === 'date') return 'DATE';
  if (t.format === 'date-time') return 'TIMESTAMP';
  const max = rows.reduce((m, r) => Math.max(m, r[col] === null || r[col] === undefined ? 0 : String(r[col]).length), 1);
  return max > 255 ? 'TEXT' : 'VARCHAR(' + Math.min(255, Math.ceil(max / 16) * 16) + ')';
}
function create(rows, columns, table) {
  const cols = columns.map((c) => {
    const nullable = rows.some((r) => r[c] === null || r[c] === undefined);
    const pk = c === 'id' && !nullable && new Set(rows.map((r) => r[c])).size === rows.length;
    return '  ' + ident(c) + ' ' + sqlType(rows, c) + (pk ? ' PRIMARY KEY' : nullable ? '' : ' NOT NULL');
  });
  return 'CREATE TABLE ' + ident(table || 'datos_qa') + ' (\n' + cols.join(',\n') + '\n);\n\n';
}

export default {
  id: 'sql-ddl',
  label: 'SQL (CREATE TABLE + INSERT)',
  ext: 'sql',
  mime: 'application/sql',
  serialize: (rows, o) => create(rows, o.columns, o.table) + sql.serialize(rows, o),
  dataset: (tables) => tables.map((t) => '-- Tabla ' + t.name + '\n' + create(t.rows, t.columns, t.name) + sql.serialize(t.rows, { columns: t.columns, table: t.name })).join('\n'),
};
