// FlatXmlDataSet de DBUnit (pruebas de integración en Java/JUnit): una fila = un elemento con atributos.
// Los valores nulos se omiten, que es como DBUnit representa NULL.
const esc = (s) =>
  String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/\n/g, '&#10;');
const tag = (s) => String(s || 'datos_qa').replace(/[^A-Za-z0-9_.-]/g, '_').replace(/^[^A-Za-z_]/, '_$&');
const row = (r, columns, table) =>
  '  <' + tag(table) + columns.filter((c) => r[c] !== null && r[c] !== undefined).map((c) => ' ' + tag(c) + '="' + esc(r[c]) + '"').join('') + '/>\n';
const HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n<dataset>\n';
const chunk = (rows, { columns, table }) => rows.map((r) => row(r, columns, table)).join('');

export default {
  id: 'dbunit',
  label: 'DBUnit XML (JUnit)',
  ext: 'dbunit.xml',
  mime: 'application/xml',
  head: () => HEAD,
  chunk,
  tail: () => '</dataset>\n',
  serialize: (rows, o) => HEAD + chunk(rows, o) + '</dataset>\n',
  // Padres antes que hijos: así se cargan sin romper las claves foráneas.
  dataset: (tables) => HEAD + tables.map((t) => chunk(t.rows, { columns: t.columns, table: t.name })).join('') + '</dataset>\n',
};
