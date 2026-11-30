// Módulo Python con los datos como lista de diccionarios (fixtures de pytest, seeds de Django…).
const NOTE = '# Datos sintéticos generados por MockData. No son datos reales.\n';
// JSON.stringify da cadenas válidas en Python; solo cambian null/true/false.
const lit = (v) => (v === null || v === undefined ? 'None' : v === true ? 'True' : v === false ? 'False' : typeof v === 'number' ? (Number.isFinite(v) ? String(v) : 'None') : JSON.stringify(String(v)));
const dict = (r, columns, pad) => pad + '{\n' + columns.map((c) => pad + '    ' + JSON.stringify(c) + ': ' + lit(r[c]) + ',').join('\n') + '\n' + pad + '}';
const chunk = (rows, { columns }, first) => (first || rows.length === 0 ? '' : ',\n') + rows.map((r) => dict(r, columns, '    ')).join(',\n');
const pyName = (s) => String(s).replace(/\W/g, '_').replace(/^\d/, '_$&').toUpperCase();

export default {
  id: 'py',
  label: 'Fixture Python',
  ext: 'py',
  mime: 'text/x-python',
  head: () => NOTE + 'DATA = [\n',
  chunk,
  tail: () => '\n]\n',
  serialize: (rows, o) => NOTE + 'DATA = [\n' + chunk(rows, o, true) + '\n]\n',
  dataset: (tables) => NOTE + tables.map((t) => pyName(t.name) + ' = [\n' + chunk(t.rows, t, true) + '\n]\n').join('\n'),
};
