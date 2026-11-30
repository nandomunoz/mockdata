// Fixture TypeScript: una interfaz con los tipos de cada columna y los datos tipados.
import { inferColumn } from './infer.js';

const NOTE = '// Datos sintéticos generados por MockData. No son datos reales.\n';
const TS = { string: 'string', integer: 'number', number: 'number', boolean: 'boolean', null: 'null', mixed: 'string | number | boolean' };
const ident = (s) => (/^[A-Za-z_$][\w$]*$/.test(s) ? s : JSON.stringify(s));
const typeName = (table) => {
  const base = String(table || 'registro').replace(/[^A-Za-z0-9]+(.)?/g, (_, c) => (c ? c.toUpperCase() : '')).replace(/^\d/, '_$&');
  return base.charAt(0).toUpperCase() + base.slice(1);
};

function iface(name, rows, columns) {
  const props = columns.map((c) => {
    const t = inferColumn(rows, c);
    return '  ' + ident(c) + ': ' + TS[t.type] + (t.nullable && t.type !== 'null' ? ' | null' : '') + ';';
  });
  return 'export interface ' + name + ' {\n' + props.join('\n') + '\n}\n';
}

export default {
  id: 'ts',
  label: 'Fixture TypeScript',
  ext: 'ts',
  mime: 'text/typescript',
  serialize: (rows, { columns, table }) => {
    const name = typeName(table);
    return NOTE + iface(name, rows, columns) + '\nexport const data: ' + name + '[] = ' + JSON.stringify(rows, null, 2) + ';\n\nexport default data;\n';
  },
  dataset: (tables) =>
    NOTE +
    tables.map((t) => iface(typeName(t.name), t.rows, t.columns)).join('\n') +
    '\n' +
    tables.map((t) => 'export const ' + ident(t.name.replace(/\W/g, '_')) + ': ' + typeName(t.name) + '[] = ' + JSON.stringify(t.rows, null, 2) + ';\n').join('\n'),
};
