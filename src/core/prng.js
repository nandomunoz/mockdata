// Generador pseudoaleatorio con semilla (mulberry32 + hash xmur3): misma semilla, mismos datos.
function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return function () {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return (h ^= h >>> 16) >>> 0;
  };
}

/**
 * Plantilla de texto (pattern): '#' = dígito, '?' = letra mayúscula; cualquier otro
 * carácter se copia tal cual (incluido el '0', que se usa como ancla de invalidez).
 */
const DIGITS = '0123456789';
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const HEX = '0123456789abcdef';
const ALNUM = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export function createRng(seed) {
  let a = xmur3(String(seed))();
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (min, max) => Math.floor(next() * (max - min + 1)) + min;
  const pick = (list) => list[int(0, list.length - 1)];
  const chance = (p) => next() < p;
  // Bucles simples en lugar de Array.from: son la parte más caliente de la generación.
  const pattern = (tpl) => {
    let s = '';
    for (let i = 0; i < tpl.length; i++) {
      const c = tpl[i];
      s += c === '#' ? DIGITS[int(0, 9)] : c === '?' ? UPPER[int(0, 25)] : c;
    }
    return s;
  };
  const hex = (n) => {
    let s = '';
    for (let i = 0; i < n; i++) s += HEX[int(0, 15)];
    return s;
  };
  const alnum = (n) => {
    let s = '';
    for (let i = 0; i < n; i++) s += ALNUM[int(0, ALNUM.length - 1)];
    return s;
  };
  const uuid = () => {
    const h = hex(32);
    const v = '89ab'[int(0, 3)];
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-' + v + h.slice(17, 20) + '-' + h.slice(20);
  };
  // Normal aproximada por suma de 12 uniformes (Irwin-Hall): solo aritmética básica, así da
  // exactamente lo mismo en todos los motores de JavaScript (Math.log o Math.cos podrían no hacerlo).
  const normal = () => {
    let s = 0;
    for (let i = 0; i < 12; i++) s += next();
    return s - 6;
  };
  // Valor en [min, max] con distribución uniform, normal (centrada) o skewed (sesgada hacia min).
  const range = (min, max, distribution = 'uniform', decimals = 0) => {
    if (distribution === 'uniform' && decimals === 0) return int(Math.ceil(min), Math.floor(max));
    let x;
    if (distribution === 'normal') x = Math.min(max, Math.max(min, (min + max) / 2 + (normal() * (max - min)) / 6));
    else if (distribution === 'skewed') x = min + (max - min) * next() * next();
    else x = min + (max - min) * next();
    const f = 10 ** decimals;
    return Math.min(max, Math.max(min, Math.round(x * f) / f));
  };
  return { next, int, pick, chance, pattern, hex, alnum, uuid, normal, range };
}
