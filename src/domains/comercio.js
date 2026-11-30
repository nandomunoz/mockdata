import { DAY, REF, isoDate } from '../core/dates.js';

const ADJ = ['Compacto', 'Premium', 'Básico', 'Ligero', 'Resistente', 'Plegable', 'Inteligente', 'Clásico', 'Portátil', 'Ecológico'];
const ITEMS = ['Auriculares', 'Mochila', 'Lámpara', 'Termo', 'Teclado', 'Cuaderno', 'Altavoz', 'Botella', 'Cargador', 'Soporte'];
const CATEGORIES = ['Electrónica', 'Hogar', 'Oficina', 'Deporte', 'Viaje', 'Papelería'];
const STATES = ['pendiente', 'pagado', 'enviado', 'entregado', 'cancelado'];

export default {
  id: 'comercio',
  label: 'Comercio',
  fields: [
    { key: 'sku', label: 'SKU', default: true, gen: (ctx) => 'SKU-' + ctx.rng.pattern('??-#####') },
    { key: 'producto', label: 'Producto', default: true, gen: (ctx) => ctx.rng.pick(ITEMS) + ' ' + ctx.rng.pick(ADJ).toLowerCase() },
    { key: 'categoria_producto', label: 'Categoría de producto', gen: (ctx) => ctx.rng.pick(CATEGORIES) },
    { key: 'precio', label: 'Precio', type: 'number', ranged: true, default: true, gen: (ctx) => ctx.num(2.99, 499, 2) },
    { key: 'stock', label: 'Stock', type: 'number', ranged: true, gen: (ctx) => ctx.num(0, 500, 0) },
    { key: 'cantidad', label: 'Cantidad pedida', type: 'number', ranged: true, gen: (ctx) => ctx.num(1, 12, 0) },
    { key: 'estado_pedido', label: 'Estado del pedido', gen: (ctx) => ctx.rng.pick(STATES) },
    { key: 'fecha_pedido', label: 'Fecha del pedido', type: 'date', gen: (ctx) => isoDate(REF - ctx.rng.int(0, 730) * DAY) },
  ],
};
