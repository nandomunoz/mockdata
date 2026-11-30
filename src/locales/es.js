import { DNI_LETTERS, cccDigit, cifControl, dniLetter, ibanFor } from '../core/checksums.js';
import { group, pad } from '../core/text.js';

// España, nivel completo. Validez de los campos sensibles:
//   safe    → forma correcta pero imposible (letra de control errónea, teléfono nacional que empieza por 0)
//   valid   → pasa el control oficial; puede coincidir con uno emitido
//   invalid → falla a propósito (para pruebas negativas)
const wrongLetter = (rng, right) => DNI_LETTERS[(DNI_LETTERS.indexOf(right) + rng.int(1, 22)) % 23];

function dni(rng, validity) {
  const n = rng.int(0, 99999999);
  const num = pad(n, 8);
  const right = dniLetter(n);
  if (validity === 'valid') return num + right;
  if (validity === 'invalid') {
    const kind = rng.int(0, 2);
    if (kind === 0) return num + wrongLetter(rng, right);
    if (kind === 1) return num.slice(1) + right; // 7 dígitos
    return num + rng.pick(['I', 'Ñ', 'O', 'U']); // letra que no está en la tabla
  }
  return num + wrongLetter(rng, right);
}

function nie(rng, validity) {
  const prefix = rng.pick(['X', 'Y', 'Z']);
  const body = pad(rng.int(0, 9999999), 7);
  const right = dniLetter('XYZ'.indexOf(prefix) + body);
  if (validity === 'valid') return prefix + body + right;
  if (validity === 'invalid') {
    const kind = rng.int(0, 2);
    if (kind === 0) return prefix + body + wrongLetter(rng, right);
    if (kind === 1) return 'W' + body + right; // prefijo inexistente
    return prefix + body.slice(1) + right; // 6 dígitos
  }
  return prefix + body + wrongLetter(rng, right);
}

function cif(rng, validity) {
  const letter = rng.pick('AB'); // A = sociedad anónima, B = limitada: control numérico
  const seven = pad(rng.int(1, 52), 2) + rng.pattern('#####'); // provincia + número
  const c = cifControl(seven);
  const wrong = () => (c + rng.int(1, 9)) % 10;
  if (validity === 'valid') return letter + seven + c;
  if (validity === 'invalid') {
    const kind = rng.int(0, 2);
    if (kind === 0) return letter + seven + wrong();
    if (kind === 1) return rng.pick('IOT') + seven + c; // letra que no existe en el CIF
    return letter + seven.slice(1) + c; // 6 dígitos
  }
  return letter + seven + wrong();
}

function account(rng, validity) {
  const bank = rng.pattern('####');
  const branch = rng.pattern('####');
  const number = rng.pattern('##########');
  const bban = bank + branch + cccDigit('00' + bank + branch) + cccDigit(number) + number;
  return ibanFor(rng, 'ES', bban, validity);
}

function phone(rng, place, validity) {
  let national;
  if (validity === 'valid') national = rng.pick(['6', '7']) + rng.pattern('########');
  else if (validity === 'invalid') national = rng.pick(['6', '9']) + rng.pattern('######'); // longitud errónea
  else national = '0' + rng.pattern('########'); // ningún número nacional empieza por 0
  return { national, display: '+34 ' + group(national, [3, 3, 3]) };
}

function postal(rng, place, validity) {
  if (validity === 'invalid') return '00' + rng.pattern('###'); // no hay provincia 00
  return pad(rng.int(place.postal[0], place.postal[1]), 5);
}

export default {
  id: 'es',
  name: 'España',
  level: 'full',
  callingCode: '34',
  currency: 'EUR',
  timezone: 'Europe/Madrid',
  twoSurnames: true,
  firstF: ['Lucía', 'Carmen', 'Marta', 'Elena', 'Paula', 'Sofía', 'Irene', 'Laura', 'Andrea', 'Nuria', 'María', 'Ana', 'Julia', 'Sara', 'Cristina', 'Alba', 'Noelia', 'Rocío', 'Beatriz', 'Claudia'],
  firstM: ['Javier', 'Carlos', 'Pablo', 'Álvaro', 'Sergio', 'Daniel', 'Miguel', 'Adrián', 'Diego', 'Hugo', 'Manuel', 'David', 'Jorge', 'Raúl', 'Iván', 'Rubén', 'Alberto', 'Marcos', 'Óscar', 'Antonio'],
  last: ['García', 'Martínez', 'López', 'Sánchez', 'Fernández', 'Gómez', 'Ruiz', 'Díaz', 'Moreno', 'Navarro', 'Torres', 'Romero', 'Hernández', 'Jiménez', 'Álvarez', 'Muñoz', 'Alonso', 'Gutiérrez', 'Castillo', 'Ortega', 'Delgado', 'Rubio', 'Molina', 'Vidal'],
  // Código postal: rango de la ciudad (los dos primeros dígitos son la provincia). Coordenadas del centro.
  places: [
    { city: 'Madrid', region: 'Comunidad de Madrid', postal: [28001, 28055], lat: 40.4168, lon: -3.7038 },
    { city: 'Barcelona', region: 'Cataluña', postal: [8001, 8042], lat: 41.3874, lon: 2.1686 },
    { city: 'Valencia', region: 'Comunitat Valenciana', postal: [46001, 46026], lat: 39.4699, lon: -0.3763 },
    { city: 'Sevilla', region: 'Andalucía', postal: [41001, 41020], lat: 37.3891, lon: -5.9845 },
    { city: 'Zaragoza', region: 'Aragón', postal: [50001, 50021], lat: 41.6488, lon: -0.8891 },
    { city: 'Málaga', region: 'Andalucía', postal: [29001, 29018], lat: 36.7213, lon: -4.4214 },
    { city: 'Murcia', region: 'Región de Murcia', postal: [30001, 30012], lat: 37.9922, lon: -1.1307 },
    { city: 'Bilbao', region: 'País Vasco', postal: [48001, 48015], lat: 43.263, lon: -2.935 },
    { city: 'Valladolid', region: 'Castilla y León', postal: [47001, 47017], lat: 41.6523, lon: -4.7245 },
    { city: 'A Coruña', region: 'Galicia', postal: [15001, 15011], lat: 43.3623, lon: -8.4115 },
  ],
  streets: ['Mayor', 'del Prado', 'de los Olivos', 'Nueva', 'del Sol', 'de la Luna', 'Real', 'de las Flores', 'del Carmen', 'de la Paz', 'San Juan', 'de Cervantes'],
  streetFmt: 'Calle {street}, {num}',
  postal,
  phone,
  docs: [
    { id: 'dni', label: 'DNI', make: dni },
    { id: 'nie', label: 'NIE', make: nie },
  ],
  taxId: cif,
  taxLabel: 'CIF',
  account,
  accountLabel: 'IBAN',
};
