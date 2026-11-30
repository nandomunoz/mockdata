import { DAY, REF, isoDate, isoDateTime } from '../core/dates.js';
import { place } from './shared.js';

// Desfase horario de una zona IANA en un instante ("+01:00"), con Intl (navegador y Node).
const formatters = new Map();
function offset(ms, timeZone) {
  if (!formatters.has(timeZone)) formatters.set(timeZone, new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'longOffset' }));
  const name = formatters.get(timeZone).formatToParts(new Date(ms)).find((p) => p.type === 'timeZoneName').value; // "GMT+01:00"
  return name === 'GMT' ? '+00:00' : name.slice(3);
}

// ISO 8601 con la hora local y el desfase de la zona: 2025-07-14T18:05:00+02:00.
export function localIso(ms, timeZone) {
  const off = offset(ms, timeZone);
  const minutes = (off[0] === '-' ? -1 : 1) * (Number(off.slice(1, 3)) * 60 + Number(off.slice(4, 6)));
  return new Date(ms + minutes * 60000).toISOString().slice(0, 19) + off;
}

// Un instante por registro, para que las variantes de fecha y hora coincidan.
const instant = (ctx) => ctx.once('instant', () => REF - ctx.rng.int(0, 730 * 1440) * 60000);
const zone = (ctx) => place(ctx).tz || ctx.country.timezone;

export default {
  id: 'fechas',
  label: 'Fechas y horas',
  fields: [
    { key: 'fecha', label: 'Fecha (ISO 8601)', type: 'date', gen: (ctx) => isoDate(instant(ctx)) },
    { key: 'fecha_hora_utc', label: 'Fecha y hora UTC', type: 'datetime', gen: (ctx) => isoDateTime(instant(ctx)) },
    { key: 'fecha_hora_local', label: 'Fecha y hora local (con desfase)', type: 'datetime', gen: (ctx) => localIso(instant(ctx), zone(ctx)) },
    { key: 'timestamp_unix', label: 'Timestamp Unix (s)', type: 'number', gen: (ctx) => Math.floor(instant(ctx) / 1000) },
    { key: 'fecha_pasada', label: 'Fecha pasada (hasta 10 años)', type: 'date', gen: (ctx) => isoDate(REF - ctx.rng.int(1, 3650) * DAY) },
    { key: 'fecha_futura', label: 'Fecha futura (hasta 5 años)', type: 'date', gen: (ctx) => isoDate(REF + ctx.rng.int(1, 1825) * DAY) },
    {
      key: 'fecha_29_febrero',
      label: 'Fecha bisiesta (29 de febrero)',
      type: 'date',
      gen: (ctx) => ctx.rng.pick([1972, 1984, 1996, 2000, 2004, 2008, 2012, 2016, 2020, 2024, 2028]) + '-02-29',
    },
  ],
};
