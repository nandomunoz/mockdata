// Array PHP: return [...] listo para un seeder de Laravel o un fixture de Symfony.
const NOTE = '<?php\n// Datos sintéticos generados por MockData. No son datos reales.\n';
const str = (s) => "'" + String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'") + "'";
const lit = (v) => (v === null || v === undefined ? 'null' : v === true ? 'true' : v === false ? 'false' : typeof v === 'number' ? (Number.isFinite(v) ? String(v) : 'null') : str(v));
const item = (r, columns, pad) => pad + '[\n' + columns.map((c) => pad + '    ' + str(c) + ' => ' + lit(r[c]) + ',').join('\n') + '\n' + pad + ']';
const chunk = (rows, { columns }, first) => (first || rows.length === 0 ? '' : ',\n') + rows.map((r) => item(r, columns, '    ')).join(',\n');

export default {
  id: 'php',
  label: 'Array PHP (Laravel, Symfony)',
  ext: 'php',
  mime: 'application/x-php',
  head: () => NOTE + 'return [\n',
  chunk,
  tail: () => '\n];\n',
  serialize: (rows, o) => NOTE + 'return [\n' + chunk(rows, o, true) + '\n];\n',
  dataset: (tables) => NOTE + 'return [\n' + tables.map((t) => '    ' + str(t.name) + ' => [\n' + t.rows.map((r) => item(r, t.columns, '        ')).join(',\n') + '\n    ]').join(',\n') + ',\n];\n',
};
