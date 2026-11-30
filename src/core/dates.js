// Fecha de referencia fija: así los datos no cambian según el día en que se generan.
export const REF = Date.UTC(2026, 0, 1);
export const DAY = 86400000;

export const isoDate = (ms) => new Date(ms).toISOString().slice(0, 10);
export const isoDateTime = (ms) => new Date(ms).toISOString().replace(/\.\d{3}Z$/, 'Z');

export function ageAt(birthMs, refMs = REF) {
  const b = new Date(birthMs);
  const r = new Date(refMs);
  const age = r.getUTCFullYear() - b.getUTCFullYear();
  const before =
    r.getUTCMonth() < b.getUTCMonth() || (r.getUTCMonth() === b.getUTCMonth() && r.getUTCDate() < b.getUTCDate());
  return before ? age - 1 : age;
}
