import { ageAt, isoDate } from '../core/dates.js';
import { compact } from '../core/text.js';
import { latin, person, phone } from './shared.js';

export default {
  id: 'persona',
  label: 'Persona',
  fields: [
    { key: 'id', label: 'ID (UUID)', type: 'uuid', default: true, blankable: false, gen: (ctx) => ctx.rng.uuid() },
    { key: 'nombre', label: 'Nombre', default: true, gen: (ctx) => person(ctx).first },
    {
      key: 'apellidos',
      label: 'Apellidos',
      default: true,
      gen: (ctx) => {
        const p = person(ctx);
        return p.last2 ? p.last1 + ' ' + p.last2 : p.last1;
      },
    },
    {
      key: 'nombre_completo',
      label: 'Nombre completo',
      gen: (ctx) => {
        const p = person(ctx);
        return [p.first, p.last1, p.last2].filter(Boolean).join(' ');
      },
    },
    { key: 'sexo', label: 'Sexo', gen: (ctx) => (person(ctx).female ? 'femenino' : 'masculino') },
    {
      key: 'email',
      label: 'Email',
      type: 'email',
      default: true,
      gen: (ctx) => {
        const p = person(ctx);
        const domain = ctx.rng.pick(['example.com', 'example.org', 'example.net']);
        return compact(latin(ctx.country, p.first)) + '.' + compact(latin(ctx.country, p.last1)) + ctx.rng.int(1, 99) + '@' + domain;
      },
    },
    { key: 'telefono', label: 'Teléfono', type: 'phone', default: true, validity: true, gen: (ctx) => phone(ctx).display },
    { key: 'telefono_e164', label: 'Teléfono (E.164)', type: 'phone', validity: true, gen: (ctx) => phone(ctx).e164 },
    { key: 'fecha_nacimiento', label: 'Fecha de nacimiento', type: 'date', gen: (ctx) => isoDate(person(ctx).born) },
    { key: 'edad', label: 'Edad', type: 'number', gen: (ctx) => ageAt(person(ctx).born) },
    {
      key: 'documento',
      label: 'Documento de identidad principal',
      validity: true,
      gen: (ctx) => ctx.country.docs[0].make(ctx.rng, ctx.validity),
    },
    { key: 'tipo_documento', label: 'Tipo de documento', gen: (ctx) => ctx.country.docs[0].label },
  ],
};
