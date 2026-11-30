import { DAY, REF, isoDate } from '../core/dates.js';
import { person } from './shared.js';

// Datos clínicos inventados. Los códigos son de la CIE-10 (OMS), una clasificación pública:
// el código no es un dato personal; la asignación a cada "paciente" es aleatoria.
const DIAGNOSES = [
  ['J06.9', 'Infección aguda de las vías respiratorias superiores'],
  ['I10', 'Hipertensión esencial'],
  ['E11.9', 'Diabetes mellitus tipo 2 sin complicaciones'],
  ['E78.5', 'Hiperlipidemia no especificada'],
  ['M54.5', 'Lumbago'],
  ['J45.9', 'Asma no especificada'],
  ['K21.9', 'Enfermedad por reflujo gastroesofágico'],
  ['F41.1', 'Trastorno de ansiedad generalizada'],
  ['N39.0', 'Infección de vías urinarias'],
  ['G43.9', 'Migraña no especificada'],
  ['J18.9', 'Neumonía no especificada'],
  ['L20.9', 'Dermatitis atópica'],
  ['H10.9', 'Conjuntivitis'],
  ['B34.9', 'Infección viral no especificada'],
  ['R51', 'Cefalea'],
];
const MEDICATIONS = [
  ['Paracetamol', '1 g cada 8 h'],
  ['Ibuprofeno', '600 mg cada 8 h'],
  ['Amoxicilina', '500 mg cada 8 h'],
  ['Omeprazol', '20 mg cada 24 h'],
  ['Metformina', '850 mg cada 12 h'],
  ['Enalapril', '10 mg cada 24 h'],
  ['Atorvastatina', '20 mg cada 24 h'],
  ['Salbutamol', '2 inhalaciones si precisa'],
  ['Sertralina', '50 mg cada 24 h'],
  ['Loratadina', '10 mg cada 24 h'],
];
const ALLERGIES = ['Ninguna conocida', 'Ninguna conocida', 'Ninguna conocida', 'Penicilina', 'Ácaros', 'Polen', 'Frutos secos', 'Látex', 'AINE'];
const BLOOD = [['O+', 35], ['A+', 34], ['B+', 8], ['AB+', 3], ['O-', 9], ['A-', 7], ['B-', 2], ['AB-', 2]];

const weighted = (rng, list) => {
  let r = rng.int(1, list.reduce((a, [, w]) => a + w, 0));
  for (const [v, w] of list) if ((r -= w) <= 0) return v;
  return list[0][0];
};

// Altura según el sexo y peso a partir de un IMC plausible: los tres campos casan. Pensado para adultos.
const body = (ctx) =>
  ctx.once('body', () => {
    const female = person(ctx).female;
    const height = Math.round((female ? 163 : 176) + ctx.rng.normal() * (female ? 6 : 7));
    const bmi = Math.min(45, Math.max(16, 25 + ctx.rng.normal() * 4));
    const weight = Math.round(bmi * (height / 100) ** 2 * 10) / 10;
    return { height, weight, bmi: Math.round((weight / (height / 100) ** 2) * 10) / 10 };
  });
const diagnosis = (ctx) => ctx.once('diagnosis', () => ctx.rng.pick(DIAGNOSES));
const medication = (ctx) => ctx.once('medication', () => ctx.rng.pick(MEDICATIONS));

export default {
  id: 'salud',
  label: 'Salud (ficticia)',
  fields: [
    { key: 'grupo_sanguineo', label: 'Grupo sanguíneo', gen: (ctx) => weighted(ctx.rng, BLOOD) },
    { key: 'altura_cm', label: 'Altura (cm)', type: 'number', gen: (ctx) => body(ctx).height },
    { key: 'peso_kg', label: 'Peso (kg)', type: 'number', gen: (ctx) => body(ctx).weight },
    { key: 'imc', label: 'IMC (coherente con altura y peso)', type: 'number', gen: (ctx) => body(ctx).bmi },
    { key: 'diagnostico_codigo', label: 'Diagnóstico (código CIE-10)', gen: (ctx) => diagnosis(ctx)[0] },
    { key: 'diagnostico', label: 'Diagnóstico (descripción)', gen: (ctx) => diagnosis(ctx)[1] },
    { key: 'medicacion', label: 'Medicación', gen: (ctx) => medication(ctx)[0] },
    { key: 'dosis', label: 'Dosis', gen: (ctx) => medication(ctx)[1] },
    { key: 'alergia', label: 'Alergias', gen: (ctx) => ctx.rng.pick(ALLERGIES) },
    { key: 'fecha_consulta', label: 'Fecha de consulta', type: 'date', gen: (ctx) => isoDate(REF - ctx.rng.int(0, 1095) * DAY) },
  ],
};
