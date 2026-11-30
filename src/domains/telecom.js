import { DAY, REF, isoDate } from '../core/dates.js';
import { luhnComplete } from '../core/checksums.js';
import { phone } from './shared.js';

// IMEI: TAC (8) + serie (6) + Luhn. Un TAC que empieza por "00" corresponde a equipos de prueba.
function imei(ctx) {
  const { rng, validity } = ctx;
  const tac = validity === 'safe' ? '00' + rng.pattern('######') : '35' + rng.pattern('######');
  const full = luhnComplete(tac + rng.pattern('######'));
  if (validity !== 'invalid') return full;
  return full.slice(0, -1) + ((Number(full.at(-1)) + rng.int(1, 9)) % 10);
}

// ICCID de la SIM: 89 + prefijo del país + emisor + cuenta + Luhn (19 dígitos).
function iccid(ctx) {
  const { rng, country } = ctx;
  const body = ('89' + country.callingCode + rng.pattern('##################')).slice(0, 18);
  const full = luhnComplete(body);
  if (ctx.validity !== 'invalid') return full;
  return full.slice(0, -1) + ((Number(full.at(-1)) + rng.int(1, 9)) % 10);
}

const PLANS = ['Tarifa S (5 GB)', 'Tarifa M (25 GB)', 'Tarifa L (100 GB)', 'Ilimitada', 'Prepago', 'Solo voz'];
const STATES = ['activa', 'activa', 'activa', 'suspendida', 'baja', 'portabilidad en curso'];

export default {
  id: 'telecom',
  label: 'Telecomunicaciones',
  fields: [
    { key: 'msisdn', label: 'MSISDN (E.164)', type: 'phone', validity: true, gen: (ctx) => phone(ctx).e164 },
    { key: 'imei', label: 'IMEI', validity: true, gen: imei },
    { key: 'iccid', label: 'ICCID (SIM)', validity: true, gen: iccid },
    { key: 'plan', label: 'Plan contratado', gen: (ctx) => ctx.rng.pick(PLANS) },
    { key: 'datos_mb', label: 'Datos consumidos (MB)', type: 'number', ranged: true, gen: (ctx) => ctx.num(0, 50000, 0) },
    { key: 'minutos', label: 'Minutos de voz', type: 'number', ranged: true, gen: (ctx) => ctx.num(0, 3000, 0) },
    { key: 'estado_linea', label: 'Estado de la línea', gen: (ctx) => ctx.rng.pick(STATES) },
    { key: 'fecha_alta', label: 'Fecha de alta', type: 'date', gen: (ctx) => isoDate(REF - ctx.rng.int(1, 3650) * DAY) },
  ],
};
