import { DAY, REF, isoDate } from '../core/dates.js';
import { compact } from '../core/text.js';
import { company } from './empresa.js';
import { latin, person } from './shared.js';

const DEPARTMENTS = {
  Tecnología: ['Desarrolladora de software', 'Ingeniero QA', 'Administradora de sistemas', 'Analista de datos'],
  Finanzas: ['Contable', 'Controller', 'Analista financiero'],
  'Recursos humanos': ['Técnica de selección', 'Responsable de nóminas'],
  Ventas: ['Comercial', 'Key account manager', 'Responsable de zona'],
  Operaciones: ['Técnico de logística', 'Jefa de almacén', 'Planificador'],
  Atención: ['Agente de soporte', 'Coordinadora de atención al cliente'],
};
const CONTRACTS = ['indefinido', 'indefinido', 'indefinido', 'temporal', 'prácticas', 'autónomo'];

const job = (ctx) =>
  ctx.once('job', () => {
    const department = ctx.rng.pick(Object.keys(DEPARTMENTS));
    return { department, title: ctx.rng.pick(DEPARTMENTS[department]) };
  });

// Fecha de ingreso posterior a los 18 años de la persona y como mucho 25 años atrás.
function hireDate(ctx) {
  const born = new Date(person(ctx).born);
  const adult = Date.UTC(born.getUTCFullYear() + 18, born.getUTCMonth(), born.getUTCDate());
  const earliest = Math.max(adult, REF - 25 * 365 * DAY);
  return isoDate(earliest + ctx.rng.int(0, Math.max(0, Math.floor((REF - earliest) / DAY))) * DAY);
}

export default {
  id: 'empleo',
  label: 'Empleo',
  fields: [
    { key: 'departamento', label: 'Departamento', gen: (ctx) => job(ctx).department },
    { key: 'puesto', label: 'Puesto', gen: (ctx) => job(ctx).title },
    { key: 'tipo_contrato', label: 'Tipo de contrato', gen: (ctx) => ctx.rng.pick(CONTRACTS) },
    { key: 'salario_anual', label: 'Salario anual', type: 'number', ranged: true, gen: (ctx) => ctx.num(18000, 90000, 0) },
    { key: 'fecha_ingreso', label: 'Fecha de ingreso', type: 'date', gen: hireDate },
    {
      key: 'email_empleado',
      label: 'Email corporativo del empleado',
      type: 'email',
      gen: (ctx) => {
        const p = person(ctx);
        return compact(latin(ctx.country, p.first)) + '.' + compact(latin(ctx.country, p.last1)) + '@' + company(ctx).host;
      },
    },
  ],
};
