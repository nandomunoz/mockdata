// Algoritmos de control de documentos y tarjetas. Solo comprueban la forma:
// que un número pase el control no lo convierte en el de una persona real.

export const DNI_LETTERS = 'TRWAGMYFPDXBNJZSQVHLCKE';
export const dniLetter = (n) => DNI_LETTERS[Number(n) % 23];

// DNI: 8 dígitos + letra; la letra es DNI_LETTERS[número mod 23] (Ministerio del Interior).
export function isValidDni(s) {
  const m = /^(\d{8})([A-Z])$/.exec(String(s));
  return Boolean(m) && dniLetter(m[1]) === m[2];
}

// NIE: X, Y o Z + 7 dígitos + letra; X, Y y Z cuentan como 0, 1 y 2 en el cálculo.
export function isValidNie(s) {
  const m = /^([XYZ])(\d{7})([A-Z])$/.exec(String(s));
  return Boolean(m) && dniLetter('XYZ'.indexOf(m[1]) + m[2]) === m[3];
}

// SSN: AAA-GG-SSSS. La SSA nunca asigna el área 000, la 666 ni la 900-999, el grupo 00 ni la serie 0000.
export function isValidSsn(s) {
  const m = /^(\d{3})-(\d{2})-(\d{4})$/.exec(String(s));
  if (!m) return false;
  const [, area, group, serial] = m;
  return area !== '000' && area !== '666' && area[0] !== '9' && group !== '00' && serial !== '0000';
}

// NINO: 2 letras + 6 dígitos + A, B, C o D (HMRC). Hay letras y prefijos que nunca se asignan.
const NINO_BAD_FIRST = 'DFIQUV';
const NINO_BAD_SECOND = 'DFIOQUV';
const NINO_BAD_PREFIX = ['BG', 'GB', 'NK', 'KN', 'TN', 'NT', 'ZZ'];
export const ninoPrefixOk = (p) =>
  /^[A-Z]{2}$/.test(p) && !NINO_BAD_FIRST.includes(p[0]) && !NINO_BAD_SECOND.includes(p[1]) && !NINO_BAD_PREFIX.includes(p);

export function isValidNino(s) {
  const m = /^([A-Z]{2})(\d{6})([A-D])$/.exec(String(s).replace(/\s/g, ''));
  return Boolean(m) && ninoPrefixOk(m[1]);
}

// Devuelve los dígitos recibidos más su dígito de control Luhn.
export function luhnComplete(digits) {
  let sum = 0;
  for (let i = 0; i < digits.length; i++) {
    let n = Number(digits[digits.length - 1 - i]);
    if (i % 2 === 0) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return digits + ((10 - (sum % 10)) % 10);
}

export function isValidLuhn(s) {
  const d = String(s).replace(/[\s-]/g, '');
  return /^\d{2,}$/.test(d) && luhnComplete(d.slice(0, -1)) === d;
}

// ---------- Cuentas bancarias ----------

// CCC (España): dos dígitos de control, uno sobre "00"+entidad+oficina y otro sobre la cuenta.
const CCC_W = [1, 2, 4, 8, 5, 10, 9, 7, 3, 6];
export function cccDigit(ten) {
  const s = CCC_W.reduce((a, w, i) => a + w * Number(ten[i]), 0);
  const d = 11 - (s % 11);
  return d === 11 ? 0 : d === 10 ? 1 : d;
}
export function isValidCcc(s) {
  const d = String(s).replace(/\D/g, '');
  return d.length === 20 && String(cccDigit('00' + d.slice(0, 8))) + cccDigit(d.slice(10)) === d.slice(8, 10);
}

// IBAN (ISO 13616): mueve los 4 primeros caracteres al final, letras a números (A=10…Z=35) y mod 97 = 1.
function mod97(numeric) {
  let r = 0;
  for (const ch of numeric) r = (r * 10 + Number(ch)) % 97;
  return r;
}
const toDigits = (s) => s.replace(/[A-Z]/g, (c) => String(c.charCodeAt(0) - 55));
export const ibanCheckDigits = (cc, bban) => String(98 - mod97(toDigits(bban + cc + '00'))).padStart(2, '0');
const IBAN_LENGTH = { ES: 24, GB: 22, FR: 27, DE: 22, BR: 29 };
export function isValidIban(s) {
  const t = String(s).replace(/\s/g, '');
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(t)) return false;
  const len = IBAN_LENGTH[t.slice(0, 2)];
  if (len && t.length !== len) return false;
  return mod97(toDigits(t.slice(4) + t.slice(0, 4))) === 1;
}
export const formatIban = (s) => s.replace(/(.{4})(?=.)/g, '$1 ');

// IBAN según el modo: valid → control correcto; invalid → otro de 02-98;
// safe → 00 o 01, fuera del rango que asigna la norma (02-98). Ojo: 00 ≡ 97 y 01 ≡ 98 en mod 97,
// así que se elige el que tampoco pase el cálculo.
export function ibanFor(rng, cc, bban, validity) {
  const right = ibanCheckDigits(cc, bban);
  let check = right;
  if (validity === 'safe') check = right === '97' ? '01' : '00';
  else if (validity === 'invalid') {
    do check = String(rng.int(2, 98)).padStart(2, '0');
    while (check === right);
  }
  return formatIban(cc + check + bban);
}

// ABA routing number (EE. UU.): pesos 3-7-1 y suma múltiplo de 10; prefijos 01-12, 21-32, 61-72 y 80.
const ABA_W = [3, 7, 1, 3, 7, 1, 3, 7, 1];
export const abaPrefixOk = (p) => {
  const n = Number(p);
  return /^\d{2}$/.test(p) && ((n >= 1 && n <= 12) || (n >= 21 && n <= 32) || (n >= 61 && n <= 72) || n === 80);
};
export function abaComplete(eight) {
  const s = ABA_W.slice(0, 8).reduce((a, w, i) => a + w * Number(eight[i]), 0);
  return eight + ((10 - (s % 10)) % 10);
}
export function isValidAba(s) {
  const d = String(s);
  return /^\d{9}$/.test(d) && abaPrefixOk(d.slice(0, 2)) && ABA_W.reduce((a, w, i) => a + w * Number(d[i]), 0) % 10 === 0;
}

// ---------- Identificadores fiscales ----------

// CIF (España): letra + 7 dígitos + control. A, B, E y H llevan dígito; N, P, Q, R, S y W, letra.
const CIF_CONTROL = 'JABCDEFGHI';
export function cifControl(seven) {
  let even = 0;
  let odd = 0;
  for (let i = 0; i < 7; i++) {
    const n = Number(seven[i]);
    if (i % 2 === 1) even += n;
    else odd += Math.floor((n * 2) / 10) + ((n * 2) % 10);
  }
  return (10 - ((even + odd) % 10)) % 10;
}
export function isValidCif(s) {
  const m = /^([ABCDEFGHJNPQRSUVW])(\d{7})([0-9A-J])$/.exec(String(s));
  if (!m) return false;
  const c = cifControl(m[2]);
  if ('ABEH'.includes(m[1])) return m[3] === String(c);
  if ('NPQRSW'.includes(m[1])) return m[3] === CIF_CONTROL[c];
  return m[3] === String(c) || m[3] === CIF_CONTROL[c];
}

// EIN (EE. UU.): NN-NNNNNNN; el IRS no usa estos prefijos.
export const EIN_BAD_PREFIXES = ['00', '07', '08', '09', '17', '18', '19', '28', '29', '49', '69', '70', '78', '79', '89', '96', '97'];
export const einPrefixOk = (p) => /^\d{2}$/.test(p) && !EIN_BAD_PREFIXES.includes(p);
export const isValidEin = (s) => {
  const m = /^(\d{2})-(\d{7})$/.exec(String(s));
  return Boolean(m) && einPrefixOk(m[1]);
};

// VAT (Reino Unido): 9 dígitos; pesos 8…2 sobre los 7 primeros y los 2 últimos cierran mod 97 (o mod 97 con +55).
const vatSum = (d) => d.slice(0, 7).split('').reduce((a, x, i) => a + Number(x) * (8 - i), 0);
export const gbVatChecks = (seven) => {
  const sum = vatSum(seven);
  return [(97 - (sum % 97)) % 97, (97 - ((sum + 55) % 97)) % 97];
};
export function isValidGbVat(s) {
  const d = String(s).replace(/^GB/, '').replace(/\s/g, '');
  if (!/^\d{9}$/.test(d)) return false;
  const sum = vatSum(d);
  const last = Number(d.slice(7));
  return (sum + last) % 97 === 0 || (sum + 55 + last) % 97 === 0;
}

// NHS number (Reino Unido): 10 dígitos; pesos 10…2 y control = 11 − (suma mod 11); un control de 10 no existe.
export function nhsCheck(nine) {
  const s = nine.split('').reduce((a, d, i) => a + Number(d) * (10 - i), 0);
  const c = 11 - (s % 11);
  return c === 11 ? 0 : c; // 10 = número imposible
}
export function isValidNhs(s) {
  const d = String(s).replace(/\s/g, '');
  if (!/^\d{10}$/.test(d)) return false;
  const c = nhsCheck(d.slice(0, 9));
  return c !== 10 && c === Number(d[9]);
}

// CPF (Brasil) con el primer dígito verificador erróneo a propósito (país en nivel básico).
export function brCpfInvalid(rng) {
  const d = Array.from({ length: 9 }, () => rng.int(0, 9));
  const dv1 = ((d.reduce((s, x, i) => s + x * (10 - i), 0) * 10) % 11) % 10;
  const wrong1 = (dv1 + rng.int(1, 9)) % 10;
  const s = d.join('') + wrong1 + rng.int(0, 9);
  return s.slice(0, 3) + '.' + s.slice(3, 6) + '.' + s.slice(6, 9) + '-' + s.slice(9);
}
