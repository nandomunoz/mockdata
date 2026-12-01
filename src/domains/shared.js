import { DAY, REF } from '../core/dates.js';

// Fecha en que se cumplen `years` años si se nace `years` años antes de la referencia (años de calendario).
const ref = new Date(REF);
const yearsBefore = (years) => Date.UTC(ref.getUTCFullYear() - years, ref.getUTCMonth(), ref.getUTCDate());

// Nacimiento con una edad cumplida en [age.min, age.max] en la fecha de referencia.
export function birthDate(rng, age = { min: 18, max: 85 }) {
  const years = rng.range(age.min, age.max, age.distribution || 'uniform');
  const latest = yearsBefore(years);
  const earliest = yearsBefore(years + 1) + DAY;
  return earliest + rng.int(0, (latest - earliest) / DAY) * DAY;
}

// Valores compartidos dentro de un registro: se calculan una vez para que los campos casen entre sí
// (nombre y email, ciudad y código postal, ciudad y prefijo telefónico…).
export const person = (ctx) =>
  ctx.once('person', () => {
    const { rng, country } = ctx;
    const female = rng.chance(0.5);
    const first = rng.pick(female ? country.firstF : country.firstM);
    const last1 = rng.pick(country.last);
    const last2 = country.twoSurnames ? rng.pick(country.last) : '';
    const born = birthDate(rng, ctx.age);
    return { female, first, last1, last2, born };
  });

export const place = (ctx) =>
  ctx.once('place', () => {
    const { rng, country } = ctx;
    const p = rng.pick(country.places);
    const street = rng.pick(country.streets);
    const num = rng.int(1, 240);
    const line = country.streetFmt.replace('{street}', street).replace('{num}', String(num));
    return { ...p, street, num, line };
  });

// Los que dependen del modo de validez se memorizan por modo.
export const postal = (ctx) =>
  ctx.once('postal:' + ctx.validity, () => ctx.country.postal(ctx.rng, place(ctx), ctx.validity));

export const phone = (ctx) =>
  ctx.once('phone:' + ctx.validity, () => {
    const { national, display } = ctx.country.phone(ctx.rng, place(ctx), ctx.validity);
    return { display, e164: '+' + ctx.country.callingCode + national };
  });

const round6 = (x) => Math.round(x * 1e6) / 1e6;
export const coords = (ctx) =>
  ctx.once('coords', () => {
    const p = place(ctx);
    const jitter = () => (ctx.rng.next() - 0.5) * 0.1; // ±0,05° alrededor del centro de la ciudad
    return { lat: round6(p.lat + jitter()), lon: round6(p.lon + jitter()) };
  });

export const isFull = (country) => country.level === 'full';

// Nombre en letras latinas para emails y usuarios (países con alfabeto no latino traen su transliteración).
export const latin = (country, s) => (country.latin && country.latin[s]) || s;
