// Utilidades de texto compartidas por categorías y exportadores.
// Las entradas son nombres de listas cortas: se memorizan (normalize es caro).
const slugCache = new Map();
export const slug = (s) => {
  const key = String(s);
  let out = slugCache.get(key);
  if (out === undefined) {
    out = slugRaw(key);
    if (slugCache.size < 5000) slugCache.set(key, out);
  }
  return out;
};

const slugRaw = (s) =>
  String(s)
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const pad = (n, width) => String(n).padStart(width, '0');

// Agrupa una cadena en bloques de los tamaños dados ("600123456", [3,3,3] → "600 123 456").
export function group(s, sizes) {
  const out = [];
  let i = 0;
  for (const n of sizes) {
    if (i >= s.length) break;
    out.push(s.slice(i, i + n));
    i += n;
  }
  if (i < s.length) out.push(s.slice(i));
  return out.join(' ');
}

export const compact = (s) => slug(s).replace(/-/g, '');
