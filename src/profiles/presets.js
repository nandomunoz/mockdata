// Conjuntos de campos listos para usar ("categoria.campo").
export const presets = [
  {
    id: 'usuarios',
    label: 'Usuarios',
    fields: ['persona.id', 'persona.nombre', 'persona.apellidos', 'persona.email', 'persona.telefono', 'persona.fecha_nacimiento', 'internet.usuario', 'internet.password', 'internet.fecha_registro'],
  },
  {
    id: 'clientes-b2b',
    label: 'Clientes B2B',
    fields: ['empresa.razon_social', 'empresa.sector', 'empresa.sitio_web', 'empresa.email_corporativo', 'empresa.id_fiscal', 'empresa.empleados', 'direccion.calle', 'direccion.ciudad', 'direccion.codigo_postal', 'direccion.pais'],
  },
  {
    id: 'pedidos',
    label: 'Pedidos',
    fields: ['persona.id', 'persona.nombre_completo', 'comercio.sku', 'comercio.producto', 'comercio.precio', 'comercio.cantidad', 'comercio.estado_pedido', 'comercio.fecha_pedido', 'direccion.direccion_completa'],
  },
  {
    id: 'pagos',
    label: 'Pagos',
    fields: ['persona.nombre_completo', 'finanzas.cuenta', 'finanzas.tarjeta', 'finanzas.caducidad', 'finanzas.cvv', 'finanzas.moneda', 'finanzas.importe'],
  },
];
