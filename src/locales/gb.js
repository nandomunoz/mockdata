import { gbVatChecks, ibanFor, nhsCheck, ninoPrefixOk } from '../core/checksums.js';
import { pad } from '../core/text.js';

// Reino Unido, nivel completo (ver es.js para el significado de safe / valid / invalid).
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const INWARD = 'ABDEFGHJLNPQRSTUWXYZ'; // letras permitidas en la parte final del código postal

function nino(rng, validity) {
  const d = rng.pattern('######');
  const fmt = (prefix, suffix) => prefix + ' ' + d.slice(0, 2) + ' ' + d.slice(2, 4) + ' ' + d.slice(4) + ' ' + suffix;
  const validPrefix = () => {
    let p;
    do p = rng.pick(LETTERS) + rng.pick(LETTERS);
    while (!ninoPrefixOk(p));
    return p;
  };
  if (validity === 'valid') return fmt(validPrefix(), rng.pick('ABCD'));
  if (validity === 'invalid') {
    return rng.chance(0.5)
      ? fmt(validPrefix(), rng.pick('EFGHJKLMNPRSTWXYZ')) // sufijo fuera de A-D
      : fmt(rng.pick(['BG', 'GB', 'NK', 'KN', 'TN', 'NT', 'ZZ', 'DA', 'FA', 'IA']), rng.pick('ABCD'));
  }
  return fmt('QQ', rng.pick('ABCD')); // HMRC usa QQ en sus ejemplos; nunca se asigna
}

// NHS number. safe: rango 999 que NHS Digital reserva para pruebas; valid: rangos de Inglaterra (4xx, 6xx, 7xx).
function nhs(rng, validity) {
  const fmt = (d) => d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6);
  let nine;
  let c;
  do {
    nine = (validity === 'safe' ? '999' : rng.pick(['4', '6', '7']) + rng.pattern('##')) + rng.pattern('######');
    c = nhsCheck(nine);
  } while (c === 10);
  if (validity === 'invalid') return fmt(nine + ((c + rng.int(1, 9)) % 10));
  return fmt(nine + c);
}

function vat(rng, validity) {
  const seven = rng.pattern('#######');
  const checks = gbVatChecks(seven);
  let c = checks[0];
  if (validity !== 'valid') {
    do c = rng.int(0, 96);
    while (checks.includes(c));
  }
  let d = seven + pad(c, 2);
  if (validity === 'invalid' && rng.chance(0.5)) d = d.slice(0, 8); // 8 dígitos
  return 'GB ' + d.slice(0, 3) + ' ' + d.slice(3, 7) + ' ' + d.slice(7);
}

function account(rng, validity) {
  const bban = rng.pattern('????') + rng.pattern('######') + rng.pattern('########'); // banco + sort code + cuenta
  return ibanFor(rng, 'GB', bban, validity);
}

function phone(rng, place, validity) {
  let display;
  if (validity === 'valid') display = '7' + rng.int(4, 9) + rng.pattern('## ######');
  else if (validity === 'invalid') display = '07' + rng.int(4, 9) + rng.pattern('## ######'); // 0 tras el +44
  // Rangos reservados por Ofcom para ficción: 07700 900xxx y los "496 0xxx" / "7946 0xxx" de cada ciudad.
  else display = rng.chance(0.5) ? '7700 900' + rng.pattern('###') : place.drama + rng.pattern('###');
  return { national: display.replace(/\D/g, ''), display: '+44 ' + display };
}

function postal(rng, place, validity) {
  const outward = rng.pick(place.outward);
  if (validity === 'invalid') return outward + ' ' + rng.int(0, 9) + rng.pick('CIKMOV') + rng.pick('CIKMOV');
  return outward + ' ' + rng.int(0, 9) + rng.pick(INWARD) + rng.pick(INWARD);
}

export default {
  id: 'gb',
  name: 'Reino Unido',
  level: 'full',
  callingCode: '44',
  currency: 'GBP',
  timezone: 'Europe/London',
  twoSurnames: false,
  firstF: ['Amelia', 'Isla', 'Poppy', 'Freya', 'Evie', 'Ruby', 'Florence', 'Millie', 'Olivia', 'Ivy', 'Rosie', 'Sophia'],
  firstM: ['Oliver', 'George', 'Arthur', 'Harry', 'Jack', 'Alfie', 'Oscar', 'Theo', 'Noah', 'Leo', 'Freddie', 'Archie'],
  last: ['Smith', 'Jones', 'Taylor', 'Brown', 'Williams', 'Wilson', 'Evans', 'Thomas', 'Roberts', 'Walker', 'Wright', 'Hughes', 'Green', 'Hall'],
  places: [
    { city: 'London', region: 'Greater London', outward: ['E1', 'EC1A', 'N1', 'NW1', 'SE1', 'SW1A', 'W1D', 'WC2N'], drama: '20 7946 0', lat: 51.5072, lon: -0.1276 },
    { city: 'Manchester', region: 'Greater Manchester', outward: ['M1', 'M2', 'M4', 'M13', 'M20'], drama: '161 496 0', lat: 53.4808, lon: -2.2426 },
    { city: 'Leeds', region: 'West Yorkshire', outward: ['LS1', 'LS2', 'LS6', 'LS11'], drama: '113 496 0', lat: 53.8008, lon: -1.5491 },
    { city: 'Bristol', region: 'Bristol', outward: ['BS1', 'BS2', 'BS8'], drama: '117 496 0', lat: 51.4545, lon: -2.5879 },
    { city: 'Birmingham', region: 'West Midlands', outward: ['B1', 'B2', 'B5', 'B15'], drama: '121 496 0', lat: 52.4862, lon: -1.8904 },
    { city: 'Liverpool', region: 'Merseyside', outward: ['L1', 'L2', 'L3', 'L8'], drama: '151 496 0', lat: 53.4084, lon: -2.9916 },
    { city: 'Glasgow', region: 'Scotland', outward: ['G1', 'G2', 'G3', 'G12'], drama: '141 496 0', lat: 55.8642, lon: -4.2518 },
    { city: 'Edinburgh', region: 'Scotland', outward: ['EH1', 'EH2', 'EH3'], drama: '131 496 0', lat: 55.9533, lon: -3.1883 },
    { city: 'Cardiff', region: 'Wales', outward: ['CF10', 'CF11', 'CF24'], drama: '29 2018 0', lat: 51.4816, lon: -3.1791 },
  ],
  streets: ['High Street', 'Station Road', 'Church Lane', 'Park Avenue', 'Mill Road', 'Victoria Road', 'Queen Street', 'Green Lane', 'Manor Road', 'King Street'],
  streetFmt: '{num} {street}',
  postal,
  phone,
  docs: [
    { id: 'nino', label: 'NINO', make: nino },
    { id: 'nhs', label: 'NHS number', make: nhs },
  ],
  taxId: vat,
  taxLabel: 'VAT',
  account,
  accountLabel: 'IBAN',
};
