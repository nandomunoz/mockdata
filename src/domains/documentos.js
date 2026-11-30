// Documentos nacionales concretos; cada uno solo aparece en su país.
const doc = (id, label) => ({
  key: id,
  label,
  validity: true,
  available: (country) => country.docs.some((d) => d.id === id),
  gen: (ctx) => ctx.country.docs.find((d) => d.id === id).make(ctx.rng, ctx.validity),
});

export default {
  id: 'documentos',
  label: 'Documentos',
  fields: [doc('dni', 'DNI'), doc('nie', 'NIE (extranjeros)'), doc('ssn', 'SSN'), doc('nino', 'National Insurance (NINO)'), doc('nhs', 'NHS number')],
};
