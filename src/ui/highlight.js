// Resaltado de sintaxis de la salida (JSON, YAML, SQL, XML…): devuelve HTML con <span class="t-…">.
// Es una función pura (texto → HTML) y solo conoce los formatos de MockData, por eso no usa highlight de LUZ,
// que cubre otros lenguajes. Sale de main.js tal cual estaba.

export const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const LANGS = {
  code: /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')(\s*(?::(?!:)|=>))?|(\/\/[^\n]*|#[^\n]*|<\?php)|(-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)|\b(true|false|null|None|True|False|nil|export|const|default|interface|return|DATA|freeze)\b/g,
  yaml: /^(\s*(?:- )?)([^\s:#][^:\n]*?)(:)(?=\s|$)|("(?:\\.|[^"\\\n])*")|(#[^\n]*)|(-?\b\d+(?:\.\d+)?\b)|\b(true|false|null)\b/gm,
  sql: /('(?:''|[^'])*')|("(?:[^"])*")|(--[^\n]*)|(-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)|\b(INSERT|INTO|VALUES|CREATE|TABLE|NULL|TRUE|FALSE|PRIMARY|KEY|NOT|VARCHAR|INTEGER|BIGINT|NUMERIC|BOOLEAN|DATE|TIMESTAMP|TEXT)\b/g,
  markup: /(<!--[\s\S]*?-->)|(<\/?[\w:.-]+|\/?>|<\?xml|\?>|<!doctype)|([\w:.-]+)(=)("[^"]*")/gi,
};
const LANG_OF = { json: 'code', ndjson: 'code', js: 'code', ts: 'code', py: 'code', php: 'code', rb: 'code', yaml: 'yaml', openapi: 'yaml', sql: 'sql', 'sql-ddl': 'sql', xml: 'markup', dbunit: 'markup', html: 'markup' };

export function highlight(text, lang) {
  const kind = LANG_OF[lang];
  if (!kind) {
    // CSV, TSV, Markdown: solo la cabecera resaltada.
    const nl = text.indexOf('\n');
    return nl < 0 ? '<span class="t-key">' + esc(text) + '</span>' : '<span class="t-key">' + esc(text.slice(0, nl)) + '</span>' + esc(text.slice(nl));
  }
  const re = LANGS[kind];
  re.lastIndex = 0;
  let out = '';
  let last = 0;
  let m;
  const span = (cls, s) => '<span class="t-' + cls + '">' + esc(s) + '</span>';
  while ((m = re.exec(text))) {
    if (m[0] === '') {
      re.lastIndex++;
      continue;
    }
    out += esc(text.slice(last, m.index));
    if (kind === 'code') {
      if (m[1]) out += span(m[2] ? 'key' : 'str', m[1]) + (m[2] ? esc(m[2]) : '');
      else if (m[3]) out += span('com', m[3]);
      else if (m[4]) out += span('num', m[4]);
      else out += span('kw', m[5]);
    } else if (kind === 'yaml') {
      if (m[2]) out += esc(m[1]) + span('key', m[2]) + esc(m[3]);
      else if (m[4]) out += span('str', m[4]);
      else if (m[5]) out += span('com', m[5]);
      else if (m[6]) out += span('num', m[6]);
      else out += span('kw', m[7]);
    } else if (kind === 'sql') {
      if (m[1]) out += span('str', m[1]);
      else if (m[2]) out += span('key', m[2]);
      else if (m[3]) out += span('com', m[3]);
      else if (m[4]) out += span('num', m[4]);
      else out += span('kw', m[5]);
    } else {
      if (m[1]) out += span('com', m[1]);
      else if (m[2]) out += span('kw', m[2]);
      else out += span('key', m[3]) + esc(m[4]) + span('str', m[5]);
    }
    last = re.lastIndex;
  }
  return out + esc(text.slice(last));
}
