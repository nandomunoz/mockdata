const esc = (s) =>
  String(s).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const record = (r, columns, pad) =>
  pad + '<registro>\n' +
  columns.map((c) => (r[c] === null || r[c] === undefined ? pad + '  <' + c + ' />' : pad + '  <' + c + '>' + esc(r[c]) + '</' + c + '>')).join('\n') +
  '\n' + pad + '</registro>\n';

const HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n';
const chunk = (rows, { columns }) => rows.map((r) => record(r, columns, '  ')).join('');

export default {
  id: 'xml',
  label: 'XML',
  ext: 'xml',
  mime: 'application/xml',
  head: () => HEAD + '<registros>\n',
  chunk,
  tail: () => '</registros>\n',
  serialize: (rows, o) => HEAD + '<registros>\n' + chunk(rows, o) + '</registros>\n',
  dataset: (tables) =>
    HEAD + '<dataset>\n' +
    tables.map((t) => '  <' + t.name + '>\n' + t.rows.map((r) => record(r, t.columns, '    ')).join('') + '  </' + t.name + '>\n').join('') +
    '</dataset>\n',
};
