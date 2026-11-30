// Documento HTML con una tabla por conjunto de datos.
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cell = (v) => (v === null || v === undefined ? '' : esc(v));
const STYLE = 'body{font:14px system-ui,sans-serif;margin:24px}table{border-collapse:collapse}th,td{border:1px solid #ccc;padding:4px 8px;text-align:left}th{background:#f3f0e8}caption{text-align:left;font-weight:600;margin:16px 0 6px}';
const DOC_HEAD = '<!doctype html>\n<html lang="es">\n<head>\n<meta charset="utf-8">\n<title>MockData</title>\n<style>' + STYLE + '</style>\n</head>\n<body>\n<p>Datos sintéticos generados por MockData. No son datos reales.</p>\n';
const DOC_TAIL = '</body>\n</html>\n';
const thead = (columns, caption) => '<table>\n' + (caption ? '<caption>' + esc(caption) + '</caption>\n' : '') + '<thead><tr>' + columns.map((c) => '<th>' + esc(c) + '</th>').join('') + '</tr></thead>\n<tbody>\n';
const chunk = (rows, { columns }) => rows.map((r) => '<tr>' + columns.map((c) => '<td>' + cell(r[c]) + '</td>').join('') + '</tr>\n').join('');
const END = '</tbody>\n</table>\n';

export default {
  id: 'html',
  label: 'Tabla HTML',
  ext: 'html',
  mime: 'text/html',
  head: (o) => DOC_HEAD + thead(o.columns),
  chunk,
  tail: () => END + DOC_TAIL,
  serialize: (rows, o) => DOC_HEAD + thead(o.columns) + chunk(rows, o) + END + DOC_TAIL,
  dataset: (tables) => DOC_HEAD + tables.map((t) => thead(t.columns, t.name) + chunk(t.rows, t) + END).join('') + DOC_TAIL,
};
