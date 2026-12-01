import { compact } from '../core/text.js';

const PREFIXES = ['Alfa', 'Delta', 'Nova', 'Orion', 'Vértice', 'Cobalto', 'Lumen', 'Argos', 'Atlas', 'Prisma', 'Zenit', 'Aurora'];
const NOUNS = ['Sistemas', 'Logística', 'Soluciones', 'Consultores', 'Industrias', 'Servicios', 'Tecnología', 'Comercial', 'Energía', 'Digital'];
const SECTORS = ['Tecnología', 'Logística', 'Comercio minorista', 'Salud', 'Educación', 'Energía', 'Finanzas', 'Turismo', 'Construcción', 'Alimentación'];
const SUFFIX = {
  es: ['S.L.', 'S.A.'],
  mx: ['S.A. de C.V.', 'S. de R.L.'],
  ar: ['S.A.', 'S.R.L.'],
  co: ['S.A.S.'],
  cl: ['SpA', 'Ltda.'],
  us: ['Inc.', 'LLC'],
  gb: ['Ltd', 'PLC'],
  fr: ['SARL', 'SAS'],
  de: ['GmbH', 'AG'],
  br: ['Ltda.', 'S.A.'],
  sa: ['LLC', 'JSC'],
  ae: ['LLC', 'FZE'],
  eg: ['S.A.E.', 'LLC'],
  ma: ['SARL', 'S.A.'],
};

export const company = (ctx) =>
  ctx.once('company', () => {
    const { rng, country } = ctx;
    const base = rng.pick(PREFIXES) + ' ' + rng.pick(NOUNS);
    const name = base + ' ' + rng.pick(SUFFIX[country.id] || ['S.A.']);
    return { base, name, host: compact(base) + '.example' };
  });

export default {
  id: 'empresa',
  label: 'Empresa',
  fields: [
    { key: 'razon_social', label: 'Razón social', default: true, gen: (ctx) => company(ctx).name },
    { key: 'sector', label: 'Sector', gen: (ctx) => ctx.rng.pick(SECTORS) },
    { key: 'sitio_web', label: 'Sitio web', gen: (ctx) => 'https://www.' + company(ctx).host },
    { key: 'email_corporativo', label: 'Email corporativo', gen: (ctx) => 'contacto@' + company(ctx).host },
    { key: 'id_fiscal', label: 'ID fiscal (CIF, EIN, VAT…)', validity: true, gen: (ctx) => ctx.country.taxId(ctx.rng, ctx.validity) },
    { key: 'tipo_id_fiscal', label: 'Tipo de ID fiscal', gen: (ctx) => ctx.country.taxLabel },
    { key: 'empleados', label: 'Número de empleados', type: 'number', ranged: true, gen: (ctx) => ctx.num(1, 5000, 0) },
    { key: 'fundacion', label: 'Año de fundación', type: 'number', ranged: true, gen: (ctx) => ctx.num(1960, 2025, 0) },
  ],
};
