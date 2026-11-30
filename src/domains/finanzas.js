import { REF } from '../core/dates.js';

// Números de tarjeta de prueba que publican las redes y las pasarelas de pago (Visa, Stripe, PayPal…).
// Pasan Luhn y no están ligados a ninguna cuenta. PCI DSS prohíbe usar PAN reales en pruebas, así que
// el modo "valid" también usa esta lista: nunca se generan números al azar con prefijos reales.
export const TEST_CARDS = [
  ['Visa', '4111111111111111'],
  ['Visa', '4012888888881881'],
  ['Visa', '4242424242424242'],
  ['Mastercard', '5555555555554444'],
  ['Mastercard', '5105105105105100'],
  ['Mastercard', '2223003122003222'],
  ['American Express', '378282246310005'],
  ['American Express', '371449635398431'],
  ['Discover', '6011111111111117'],
  ['Discover', '6011000990139424'],
  ['Diners Club', '30569309025904'],
  ['JCB', '3530111333300000'],
  ['JCB', '3566002020360505'],
];

const card = (ctx) =>
  ctx.once('card:' + ctx.validity, () => {
    const [brand, number] = ctx.rng.pick(TEST_CARDS);
    if (ctx.validity !== 'invalid') return { brand, number };
    const last = (Number(number.at(-1)) + ctx.rng.int(1, 9)) % 10;
    return { brand, number: number.slice(0, -1) + last }; // Luhn roto
  });

// BIC (ISO 9362): banco (4 letras) + país + localidad (2) [+ sucursal]. Una localidad cuyo segundo carácter
// es "0" identifica un BIC de pruebas, que no puede mover dinero real.
function bic(ctx) {
  const { rng, country } = ctx;
  const cc = country.id.toUpperCase();
  const bank = rng.pattern('????');
  if (ctx.validity === 'invalid') return rng.chance(0.5) ? bank.slice(0, 2) + rng.pattern('##') + cc + rng.pattern('??') : bank + cc + rng.pattern('?');
  const location = ctx.validity === 'safe' ? rng.pattern('?') + '0' : rng.pattern('?') + rng.pick('ABCDEFGHJKLMNPQRSTUVWXYZ123456789');
  return bank + cc + location;
}

const CONCEPTS = ['Nómina', 'Transferencia recibida', 'Transferencia emitida', 'Recibo de luz', 'Recibo de agua', 'Compra con tarjeta', 'Retirada en cajero', 'Bizum', 'Suscripción', 'Devolución', 'Comisión de mantenimiento', 'Intereses'];

const formatCard = (n) => (n.length === 16 ? n.replace(/(\d{4})(?=\d)/g, '$1 ') : n.slice(0, 4) + ' ' + n.slice(4, 10) + ' ' + n.slice(10));

function expiry(ctx) {
  const ref = new Date(REF);
  const base = ref.getUTCFullYear() * 12 + ref.getUTCMonth();
  if (ctx.validity === 'invalid' && ctx.rng.chance(0.3)) return '13/' + String((ref.getUTCFullYear() + 1) % 100).padStart(2, '0');
  const m = ctx.validity === 'invalid' ? base - ctx.rng.int(1, 36) : base + ctx.rng.int(1, 60); // caducada o vigente
  return String((m % 12) + 1).padStart(2, '0') + '/' + String(Math.floor(m / 12) % 100).padStart(2, '0');
}

export default {
  id: 'finanzas',
  label: 'Finanzas',
  fields: [
    { key: 'cuenta', label: 'IBAN / cuenta', default: true, validity: true, gen: (ctx) => ctx.country.account(ctx.rng, ctx.validity) },
    { key: 'tipo_cuenta', label: 'Tipo de cuenta', gen: (ctx) => ctx.country.accountLabel },
    { key: 'tarjeta', label: 'Tarjeta de prueba', validity: true, gen: (ctx) => formatCard(card(ctx).number) },
    { key: 'marca_tarjeta', label: 'Marca de la tarjeta', gen: (ctx) => card(ctx).brand },
    { key: 'caducidad', label: 'Caducidad (MM/AA)', validity: true, gen: expiry },
    { key: 'cvv', label: 'CVV de prueba', gen: (ctx) => ctx.rng.pattern(card(ctx).brand === 'American Express' ? '####' : '###') },
    { key: 'bic', label: 'BIC / SWIFT', validity: true, gen: bic },
    { key: 'concepto', label: 'Concepto del movimiento', gen: (ctx) => ctx.rng.pick(CONCEPTS) },
    { key: 'importe_movimiento', label: 'Importe con signo (movimiento)', type: 'number', ranged: true, gen: (ctx) => ctx.num(-1500, 3000, 2) },
    { key: 'saldo', label: 'Saldo', type: 'number', ranged: true, gen: (ctx) => ctx.num(0, 50000, 2) },
    { key: 'moneda', label: 'Moneda (ISO 4217)', default: true, gen: (ctx) => ctx.country.currency },
    { key: 'importe', label: 'Importe', type: 'number', ranged: true, default: true, gen: (ctx) => ctx.num(1, 5000, 2) },
  ],
};
