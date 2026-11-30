import { EIN_BAD_PREFIXES, abaComplete, abaPrefixOk, einPrefixOk } from '../core/checksums.js';
import { pad } from '../core/text.js';

// Estados Unidos, nivel completo (ver es.js para el significado de safe / valid / invalid).
function ssn(rng, validity) {
  const g = pad(rng.int(1, 99), 2);
  const s = pad(rng.int(1, 9999), 4);
  if (validity === 'valid') {
    let a;
    do a = rng.int(1, 899);
    while (a === 666);
    return pad(a, 3) + '-' + g + '-' + s;
  }
  if (validity === 'invalid') {
    const kind = rng.int(0, 3);
    if (kind === 0) return '666-' + g + '-' + s;
    if (kind === 1) return rng.int(900, 999) + '-' + g + '-' + s;
    if (kind === 2) return pad(rng.int(1, 665), 3) + '-00-' + s;
    return pad(rng.int(1, 665), 3) + '-' + g + '-0000';
  }
  return '000-' + g + '-' + s; // el área 000 nunca se asigna
}

function ein(rng, validity) {
  const body = rng.pattern('#######');
  if (validity === 'valid') {
    let p;
    do p = pad(rng.int(1, 99), 2);
    while (!einPrefixOk(p));
    return p + '-' + body;
  }
  if (validity === 'invalid') return rng.pick(EIN_BAD_PREFIXES.slice(1)) + '-' + body;
  return '00-' + body; // el IRS nunca usa el prefijo 00
}

// Routing number (ABA) + número de cuenta.
function account(rng, validity) {
  const prefix = () => {
    let p;
    do p = pad(rng.int(1, 80), 2);
    while (!abaPrefixOk(p));
    return p;
  };
  let routing;
  if (validity === 'valid') routing = abaComplete(prefix() + rng.pattern('######'));
  else if (validity === 'invalid') routing = abaComplete(pad(rng.int(13, 20), 2) + rng.pattern('######')); // prefijo sin asignar
  else {
    const ok = abaComplete(prefix() + rng.pattern('######'));
    routing = ok.slice(0, 8) + ((Number(ok[8]) + rng.int(1, 9)) % 10); // dígito de control erróneo
  }
  return routing + ' ' + rng.pattern('##########');
}

function phone(rng, place, validity) {
  let national;
  if (validity === 'valid') {
    let ex;
    do ex = rng.int(200, 999);
    while (ex === 555 || ex % 100 === 11);
    national = place.area + ex + rng.pattern('####');
  } else if (validity === 'invalid') {
    national = place.area + rng.pick(['0', '1']) + rng.pattern('#####'); // central office no puede empezar por 0 ni 1
  } else {
    national = place.area + '55501' + rng.pattern('##'); // 555-0100…0199: reservados para ficción (NANP)
  }
  return { national, display: '+1 ' + national.slice(0, 3) + '-' + national.slice(3, 6) + '-' + national.slice(6) };
}

function postal(rng, place, validity) {
  if (validity === 'invalid') return '000' + rng.pattern('##'); // ningún ZIP empieza por 000
  return pad(rng.int(place.postal[0], place.postal[1]), 5);
}

export default {
  id: 'us',
  name: 'Estados Unidos',
  level: 'full',
  callingCode: '1',
  currency: 'USD',
  timezone: 'America/New_York',
  twoSurnames: false,
  firstF: ['Emma', 'Olivia', 'Ava', 'Grace', 'Chloe', 'Hannah', 'Natalie', 'Abigail', 'Emily', 'Madison', 'Ella', 'Lily', 'Zoe', 'Mia'],
  firstM: ['Liam', 'Noah', 'Ethan', 'Mason', 'Logan', 'Caleb', 'Owen', 'Jack', 'James', 'Lucas', 'Henry', 'Wyatt', 'Ryan', 'Nathan'],
  last: ['Smith', 'Johnson', 'Miller', 'Davis', 'Wilson', 'Anderson', 'Taylor', 'Moore', 'Clark', 'Lewis', 'Brown', 'Thomas', 'Walker', 'Hall', 'Young', 'King'],
  // ZIP: rango aproximado de la ciudad; area: prefijo telefónico de la ciudad.
  places: [
    { city: 'New York', region: 'NY', postal: [10001, 10282], area: '212', lat: 40.7128, lon: -74.006, tz: 'America/New_York' },
    { city: 'Los Angeles', region: 'CA', postal: [90001, 90089], area: '213', lat: 34.0522, lon: -118.2437, tz: 'America/Los_Angeles' },
    { city: 'Chicago', region: 'IL', postal: [60601, 60661], area: '312', lat: 41.8781, lon: -87.6298, tz: 'America/Chicago' },
    { city: 'Houston', region: 'TX', postal: [77001, 77099], area: '713', lat: 29.7604, lon: -95.3698, tz: 'America/Chicago' },
    { city: 'Phoenix', region: 'AZ', postal: [85001, 85054], area: '602', lat: 33.4484, lon: -112.074, tz: 'America/Phoenix' },
    { city: 'Philadelphia', region: 'PA', postal: [19102, 19154], area: '215', lat: 39.9526, lon: -75.1652, tz: 'America/New_York' },
    { city: 'Seattle', region: 'WA', postal: [98101, 98199], area: '206', lat: 47.6062, lon: -122.3321, tz: 'America/Los_Angeles' },
    { city: 'Denver', region: 'CO', postal: [80202, 80239], area: '303', lat: 39.7392, lon: -104.9903, tz: 'America/Denver' },
    { city: 'Boston', region: 'MA', postal: [2108, 2137], area: '617', lat: 42.3601, lon: -71.0589, tz: 'America/New_York' },
    { city: 'Atlanta', region: 'GA', postal: [30303, 30363], area: '404', lat: 33.749, lon: -84.388, tz: 'America/New_York' },
    { city: 'Miami', region: 'FL', postal: [33125, 33199], area: '305', lat: 25.7617, lon: -80.1918, tz: 'America/New_York' },
  ],
  streets: ['Maple Street', 'Oak Avenue', 'Cedar Lane', 'Pine Road', 'Elm Street', 'Lakeview Drive', 'Washington Avenue', 'Park Place', 'Sunset Boulevard', 'Hillcrest Road'],
  streetFmt: '{num} {street}',
  postal,
  phone,
  docs: [{ id: 'ssn', label: 'SSN', make: ssn }],
  taxId: ein,
  taxLabel: 'EIN',
  account,
  accountLabel: 'Routing + cuenta',
};
