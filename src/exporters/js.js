// Fixture como módulo ES, listo para importar en Playwright, Vitest, Jest, Cypress…
const NOTE = '// Datos sintéticos generados por MockData. No son datos reales.\n';
const item = (r) => '  ' + JSON.stringify(r, null, 2).replace(/\n/g, '\n  ');

export default {
  id: 'js',
  label: 'Fixture JS (módulo ES)',
  ext: 'mjs',
  mime: 'text/javascript',
  head: () => NOTE + 'export default [\n',
  chunk: (rows, o, first) => (first || rows.length === 0 ? '' : ',\n') + rows.map(item).join(',\n'),
  tail: () => '\n];\n',
  serialize: (rows) => NOTE + 'export default ' + JSON.stringify(rows, null, 2) + ';\n',
  dataset: (tables) => NOTE + 'export default ' + JSON.stringify(Object.fromEntries(tables.map((t) => [t.name, t.rows])), null, 2) + ';\n',
};
