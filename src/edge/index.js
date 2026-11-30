// Casos límite por tipo de campo. "boundary": valores extremos pero válidos;
// "negative": valores que un sistema bien hecho debería rechazar o tratar con cuidado.
export const EDGE_KINDS = ['both', 'boundary', 'negative'];

const LONG = 'a'.repeat(256);

export const EDGE_VALUES = {
  string: {
    boundary: ['', ' ', '  espacios alrededor  ', LONG, 'Zoë Ñúñez-Ågård', "O'Brien", 'דוד כהן', '王秀英', 'Ελένη', '😀🚀👩‍💻', 'Å'.normalize('NFD')],
    negative: ["' OR '1'='1", "'; DROP TABLE users;--", '<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', '$' + '{7*7}', '{{7*7}}', '../../etc/passwd', 'línea1\nlínea2', 'columna\tseparada', '=CMD|calc!A1', null, 12345],
  },
  email: {
    boundary: ['a@b.example', 'a'.repeat(64) + '@example.com', 'nombre+etiqueta@example.com', 'NOMBRE@EXAMPLE.COM', 'nombre.apellido@sub.example.org', '"con espacio"@example.com'],
    negative: ['', 'sin-arroba.example.com', 'a@@example.com', 'a@example', '@example.com', 'a b@example.com', 'a@example..com', 'a'.repeat(65) + '@example.com', null],
  },
  phone: {
    boundary: ['+1 2015550123', '+999999999999999', '+44 7700 900000', '+34 000 000 000'],
    negative: ['', 'abc', '123', '+', '++34 600 000 000', '+34 600-000-000 ext. 12', '0034600000000000000', null],
  },
  number: {
    boundary: [0, 1, -1, 0.01, 2147483647, -2147483648, 9007199254740991],
    negative: [-999999, 'NaN', 'abc', '1e309', '', '12,5', null],
  },
  date: {
    boundary: ['2024-02-29', '2000-02-29', '1900-01-01', '1970-01-01', '2038-01-19', '9999-12-31', '2025-12-31'],
    negative: ['2023-02-29', '1900-02-29', '2026-13-01', '2026-00-10', '2026-04-31', '31/12/2026', 'ayer', '', null],
  },
  datetime: {
    boundary: ['2024-02-29T23:59:59Z', '1970-01-01T00:00:00Z', '2038-01-19T03:14:07Z', '2025-12-31T23:59:59Z', '2026-03-29T01:30:00+01:00'],
    negative: ['2026-02-30T10:00:00Z', '2026-01-01T25:00:00Z', '2026-01-01T10:60:00Z', '2026-01-01 10:00', '1767225600', '', null],
  },
  uuid: {
    boundary: ['00000000-0000-0000-0000-000000000000', 'ffffffff-ffff-4fff-bfff-ffffffffffff', 'FFFFFFFF-FFFF-4FFF-BFFF-FFFFFFFFFFFF'],
    negative: ['no-es-un-uuid', '00000000-0000-0000-0000-00000000000', '{00000000-0000-0000-0000-000000000000}', '', null],
  },
};

export function edgeValue(rng, type, kind) {
  const set = EDGE_VALUES[type] || EDGE_VALUES.string;
  const list = kind === 'boundary' ? set.boundary : kind === 'negative' ? set.negative : set.boundary.concat(set.negative);
  return rng.pick(list);
}
