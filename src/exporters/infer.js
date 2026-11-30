// Tipos de cada columna a partir de los valores (para TypeScript y OpenAPI).
const FORMATS = [
  ['uuid', /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i],
  ['email', /^[^@\s]+@[^@\s]+\.[^@\s]+$/],
  ['date-time', /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:\d{2})$/],
  ['date', /^\d{4}-\d{2}-\d{2}$/],
  ['uri', /^https?:\/\/\S+$/],
];

/** { type: 'string'|'integer'|'number'|'boolean'|'mixed'|'null', nullable, format? } */
export function inferColumn(rows, col) {
  const types = new Set();
  let nullable = false;
  const strings = [];
  for (const r of rows) {
    const v = r[col];
    if (v === null || v === undefined || v === '') {
      nullable = true;
      if (v === '') types.add('string');
      continue;
    }
    if (typeof v === 'number') types.add(Number.isInteger(v) ? 'integer' : 'number');
    else if (typeof v === 'boolean') types.add('boolean');
    else {
      types.add('string');
      strings.push(String(v));
    }
  }
  if (types.has('number')) types.delete('integer');
  const type = types.size === 0 ? 'null' : types.size === 1 ? [...types][0] : 'mixed';
  const out = { type, nullable };
  if (type === 'string' && strings.length) {
    const f = FORMATS.find(([, re]) => strings.every((s) => re.test(s)));
    if (f) out.format = f[0];
  }
  return out;
}
