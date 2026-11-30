import { coords, isFull, place, postal } from './shared.js';

export default {
  id: 'direccion',
  label: 'Dirección',
  fields: [
    { key: 'calle', label: 'Calle y número', default: true, gen: (ctx) => place(ctx).line },
    { key: 'ciudad', label: 'Ciudad', default: true, gen: (ctx) => place(ctx).city },
    { key: 'region', label: 'Región', gen: (ctx) => place(ctx).region },
    { key: 'codigo_postal', label: 'Código postal', default: true, validity: true, gen: (ctx) => postal(ctx) },
    { key: 'pais', label: 'País', gen: (ctx) => ctx.country.name },
    { key: 'codigo_pais', label: 'Código de país (ISO 3166-1)', gen: (ctx) => ctx.country.id.toUpperCase() },
    {
      key: 'direccion_completa',
      label: 'Dirección completa en una línea',
      validity: true,
      gen: (ctx) => {
        const p = place(ctx);
        return p.line + ', ' + postal(ctx) + ' ' + p.city + ', ' + ctx.country.name;
      },
    },
    { key: 'latitud', label: 'Latitud', type: 'number', available: isFull, gen: (ctx) => coords(ctx).lat },
    { key: 'longitud', label: 'Longitud', type: 'number', available: isFull, gen: (ctx) => coords(ctx).lon },
    { key: 'zona_horaria', label: 'Zona horaria (IANA)', gen: (ctx) => place(ctx).tz || ctx.country.timezone },
  ],
};
