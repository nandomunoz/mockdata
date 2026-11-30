// Ruby: constante con un array de hashes, lista para db/seeds.rb de Rails.
const NOTE = '# Datos sintéticos generados por MockData. No son datos reales.\n';
// Comillas simples: en Ruby no interpolan #{...}.
const str = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const lit = (v) => (v === null || v === undefined ? 'nil' : v === true ? 'true' : v === false ? 'false' : typeof v === 'number' ? (Number.isFinite(v) ? String(v) : 'nil') : str(v));
const item = (r, columns, pad) => pad + '{\n' + columns.map((c) => pad + '  ' + str(c) + ' => ' + lit(r[c]) + ',').join('\n') + '\n' + pad + '}';
const chunk = (rows, { columns }, first) => (first || rows.length === 0 ? '' : ',\n') + rows.map((r) => item(r, columns, '  ')).join(',\n');
const rbName = (s) => String(s).replace(/\W/g, '_').replace(/^\d/, '_$&').toUpperCase();

export default {
  id: 'rb',
  label: 'Ruby (seeds de Rails)',
  ext: 'rb',
  mime: 'text/x-ruby',
  head: () => NOTE + 'DATA = [\n',
  chunk,
  tail: () => '\n].freeze\n',
  serialize: (rows, o) => NOTE + 'DATA = [\n' + chunk(rows, o, true) + '\n].freeze\n',
  dataset: (tables) => NOTE + tables.map((t) => rbName(t.name) + ' = [\n' + chunk(t.rows, t, true) + '\n].freeze\n').join('\n'),
};
