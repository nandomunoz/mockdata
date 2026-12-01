import { REF, isoDateTime } from '../core/dates.js';
import { latin } from './shared.js';
import { compact } from '../core/text.js';

// Rangos de documentación (RFC 5737 y RFC 3849) y MAC administrada localmente: no enrutables.
const DOC_V4 = ['192.0.2', '198.51.100', '203.0.113'];

export default {
  id: 'internet',
  label: 'Internet y cuentas',
  fields: [
    { key: 'uuid', label: 'UUID v4', type: 'uuid', blankable: false, gen: (ctx) => ctx.rng.uuid() },
    {
      key: 'usuario',
      label: 'Nombre de usuario',
      gen: (ctx) => {
        const { rng, country } = ctx;
        return compact(latin(country, rng.pick(country.firstF.concat(country.firstM)))) + '_' + rng.hex(4);
      },
    },
    { key: 'ip_v4', label: 'IPv4', gen: (ctx) => ctx.rng.pick(DOC_V4) + '.' + ctx.rng.int(1, 254) },
    {
      key: 'ip_v6',
      label: 'IPv6',
      gen: (ctx) => '2001:db8:' + Array.from({ length: 4 }, () => ctx.rng.hex(4)).join(':') + '::' + ctx.rng.int(1, 9),
    },
    {
      key: 'mac',
      label: 'MAC',
      gen: (ctx) => '02:' + Array.from({ length: 5 }, () => ctx.rng.hex(2)).join(':'),
    },
    { key: 'url', label: 'URL', gen: (ctx) => 'https://example.com/' + ctx.rng.hex(6) },
    { key: 'password', label: 'Contraseña de prueba', gen: (ctx) => 'Test-' + ctx.rng.alnum(10) },
    { key: 'token', label: 'Token', gen: (ctx) => ctx.rng.hex(32) },
    { key: 'user_agent', label: 'User-Agent', gen: () => 'MockData/1.0 (+synthetic-test-agent)' },
    {
      key: 'fecha_registro',
      label: 'Fecha de registro',
      type: 'datetime',
      gen: (ctx) => isoDateTime(REF - ctx.rng.int(0, 1500 * 24 * 60) * 60000),
    },
  ],
};
