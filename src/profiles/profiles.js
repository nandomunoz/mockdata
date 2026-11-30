// Perfiles: configuraciones completas, de una o varias tablas relacionadas, listas para usar.
// Cualquier opción de la configuración las puede sobrescribir (country, seed, count para la tabla raíz…).
export const profiles = [
  {
    id: 'ecommerce-us',
    label: 'E-commerce (EE. UU.)',
    description: 'Clientes con 0-5 pedidos y 1-4 líneas por pedido; importe = precio × cantidad, total = suma de líneas.',
    config: {
      country: 'us',
      tables: [
        {
          name: 'clientes',
          count: 50,
          fields: [{ id: 'persona.id', unique: true }, 'persona.nombre', 'persona.apellidos', { id: 'persona.email', unique: true }, 'persona.telefono', 'direccion.direccion_completa', 'internet.fecha_registro'],
        },
        {
          name: 'pedidos',
          parent: 'clientes',
          per: { min: 0, max: 5, distribution: 'skewed' },
          foreignKey: 'cliente_id',
          fields: [{ id: 'internet.uuid', as: 'id', unique: true }, 'comercio.fecha_pedido', 'comercio.estado_pedido', { as: 'email_envio', parent: 'email' }, { as: 'direccion_envio', parent: 'direccion_completa' }],
          aggregates: [
            { as: 'num_lineas', table: 'lineas', op: 'count' },
            { as: 'total', table: 'lineas', op: 'sum', of: 'importe' },
          ],
        },
        {
          name: 'lineas',
          parent: 'pedidos',
          per: { min: 1, max: 4 },
          foreignKey: 'pedido_id',
          fields: ['comercio.sku', 'comercio.producto', 'comercio.precio', { id: 'comercio.cantidad', range: { min: 1, max: 5, distribution: 'skewed' } }, { as: 'importe', compute: { op: 'multiply', of: ['precio', 'cantidad'] } }],
        },
      ],
    },
  },
  {
    id: 'banca-es',
    label: 'Banca (España)',
    description: 'Clientes con DNI, IBAN y BIC únicos, y sus movimientos; cada cliente lleva el número y la suma de movimientos.',
    config: {
      country: 'es',
      tables: [
        {
          name: 'clientes',
          count: 40,
          fields: [{ id: 'persona.id', unique: true }, 'persona.nombre', 'persona.apellidos', { id: 'documentos.dni', unique: true }, 'persona.email', { id: 'finanzas.cuenta', as: 'iban', unique: true }, 'finanzas.bic', { id: 'internet.fecha_registro', as: 'fecha_alta' }, { id: 'finanzas.saldo', as: 'saldo_inicial' }],
          aggregates: [
            { as: 'num_movimientos', table: 'movimientos', op: 'count' },
            { as: 'suma_movimientos', table: 'movimientos', op: 'sum', of: 'importe' },
          ],
        },
        {
          name: 'movimientos',
          parent: 'clientes',
          per: { min: 0, max: 15, distribution: 'normal' },
          foreignKey: 'cliente_id',
          fields: [{ id: 'internet.uuid', as: 'id', unique: true }, { as: 'iban', parent: 'iban' }, 'fechas.fecha', 'finanzas.concepto', { id: 'finanzas.importe_movimiento', as: 'importe' }, 'finanzas.moneda'],
        },
      ],
    },
  },
  {
    id: 'pacientes-gb',
    label: 'Pacientes (Reino Unido)',
    description: 'Pacientes con NHS number de pruebas, datos clínicos coherentes y 0-6 consultas con diagnóstico CIE-10.',
    config: {
      country: 'gb',
      age: { min: 18, max: 95 },
      tables: [
        {
          name: 'pacientes',
          count: 40,
          fields: [{ id: 'persona.id', unique: true }, { id: 'documentos.nhs', unique: true }, 'documentos.nino', 'persona.nombre_completo', 'persona.fecha_nacimiento', 'persona.edad', 'persona.sexo', 'salud.grupo_sanguineo', 'salud.altura_cm', 'salud.peso_kg', 'salud.imc', 'salud.alergia'],
          aggregates: [{ as: 'num_consultas', table: 'consultas', op: 'count' }],
        },
        {
          name: 'consultas',
          parent: 'pacientes',
          per: { min: 0, max: 6, distribution: 'skewed' },
          foreignKey: 'paciente_id',
          fields: [{ id: 'internet.uuid', as: 'id', unique: true }, 'salud.fecha_consulta', 'salud.diagnostico_codigo', 'salud.diagnostico', 'salud.medicacion', 'salud.dosis'],
        },
      ],
    },
  },
  {
    id: 'empleados-mx',
    label: 'Empleados (México)',
    description: 'Plantilla con departamento, puesto, contrato, salario y fecha de ingreso posterior a los 18 años.',
    config: {
      country: 'mx',
      tables: [
        {
          name: 'empleados',
          count: 100,
          fields: [{ id: 'persona.id', unique: true }, 'persona.nombre', 'persona.apellidos', { id: 'persona.documento', unique: true }, 'persona.fecha_nacimiento', 'empleo.email_empleado', 'empleo.departamento', 'empleo.puesto', 'empleo.tipo_contrato', 'empleo.salario_anual', 'empleo.fecha_ingreso'],
        },
      ],
    },
  },
  {
    id: 'telecom-es',
    label: 'Telecomunicaciones (España)',
    description: 'Clientes con 1-3 líneas móviles: MSISDN, IMEI de pruebas, ICCID, plan y consumo.',
    config: {
      country: 'es',
      tables: [
        {
          name: 'clientes',
          count: 50,
          fields: [{ id: 'persona.id', unique: true }, 'persona.nombre_completo', { id: 'documentos.dni', unique: true }, 'direccion.ciudad'],
          aggregates: [
            { as: 'num_lineas', table: 'lineas', op: 'count' },
            { as: 'datos_mb_total', table: 'lineas', op: 'sum', of: 'datos_mb' },
          ],
        },
        {
          name: 'lineas',
          parent: 'clientes',
          per: { min: 1, max: 3, distribution: 'skewed' },
          foreignKey: 'cliente_id',
          fields: [{ id: 'telecom.msisdn', unique: true }, { id: 'telecom.imei', unique: true }, { id: 'telecom.iccid', unique: true }, 'telecom.plan', 'telecom.datos_mb', 'telecom.minutos', 'telecom.estado_linea', 'telecom.fecha_alta'],
        },
      ],
    },
  },
];
