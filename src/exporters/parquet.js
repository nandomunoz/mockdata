// Apache Parquet mínimo, sin dependencias: un grupo de filas, una página PLAIN sin compresión por columna,
// todas las columnas OPTIONAL. Tipos: BOOLEAN, INT64 (enteros), DOUBLE y BYTE_ARRAY/UTF8 (texto, y cualquier
// columna con tipos mezclados, p. ej. por los casos límite). Metadatos en Thrift compact protocol.
const enc = new TextEncoder();

class Bytes {
  constructor() {
    this.parts = [];
    this.small = [];
    this.length = 0;
  }
  byte(b) {
    this.small.push(b & 0xff);
    this.length++;
  }
  flush() {
    if (this.small.length) {
      this.parts.push(Uint8Array.from(this.small));
      this.small = [];
    }
  }
  raw(u8) {
    this.flush();
    this.parts.push(u8);
    this.length += u8.length;
  }
  varint(n) {
    let v = BigInt(n);
    while (v >= 0x80n) {
      this.byte(Number(v & 0x7fn) | 0x80);
      v >>= 7n;
    }
    this.byte(Number(v));
  }
  zigzag(n) {
    const v = BigInt(n);
    this.varint(v >= 0n ? v << 1n : ((-v) << 1n) - 1n);
  }
  u32(n) {
    for (let i = 0; i < 4; i++) this.byte((n >>> (8 * i)) & 0xff);
  }
  out() {
    this.flush();
    const u = new Uint8Array(this.length);
    let p = 0;
    for (const part of this.parts) {
      u.set(part, p);
      p += part.length;
    }
    return u;
  }
}

// ---------- Thrift compact protocol ----------
const T = { i32: 5, i64: 6, str: 8, list: 9, struct: 12 };

function writeValue(o, t, v, elem) {
  if (t === 'i32' || t === 'i64') o.zigzag(v);
  else if (t === 'str') {
    const b = enc.encode(v);
    o.varint(b.length);
    o.raw(b);
  } else if (t === 'struct') writeStruct(o, v);
  else if (t === 'list') {
    if (v.length < 15) o.byte((v.length << 4) | T[elem]);
    else {
      o.byte(0xf0 | T[elem]);
      o.varint(v.length);
    }
    for (const x of v) writeValue(o, elem, x);
  }
}

// fields: [id, tipo, valor, tipoDeElemento?]; los undefined se omiten. Los id van en orden creciente.
function writeStruct(o, fields) {
  let last = 0;
  for (const [id, t, v, elem] of fields) {
    if (v === undefined) continue;
    const delta = id - last;
    last = id;
    if (delta > 0 && delta <= 15) o.byte((delta << 4) | T[t]);
    else {
      o.byte(T[t]);
      o.zigzag(id);
    }
    writeValue(o, t, v, elem);
  }
  o.byte(0);
}

// ---------- Columnas ----------
export const TYPE = { BOOLEAN: 0, INT64: 2, DOUBLE: 5, BYTE_ARRAY: 6 };
const PLAIN = 0;
const RLE = 3;

function physicalType(values) {
  const present = values.filter((v) => v !== null && v !== undefined);
  if (present.length && present.every((v) => typeof v === 'boolean')) return 'BOOLEAN';
  if (present.length && present.every((v) => typeof v === 'number' && Number.isFinite(v))) return present.every(Number.isSafeInteger) ? 'INT64' : 'DOUBLE';
  return 'BYTE_ARRAY';
}

const bitPack = (bits) => {
  const u = new Uint8Array(Math.ceil(bits.length / 8));
  bits.forEach((b, i) => {
    if (b) u[i >> 3] |= 1 << (i & 7);
  });
  return u;
};

function encodeValues(type, present) {
  if (type === 'BOOLEAN') return bitPack(present);
  if (type === 'INT64' || type === 'DOUBLE') {
    const dv = new DataView(new ArrayBuffer(present.length * 8));
    present.forEach((v, i) => (type === 'INT64' ? dv.setBigInt64(i * 8, BigInt(v), true) : dv.setFloat64(i * 8, v, true)));
    return new Uint8Array(dv.buffer);
  }
  const o = new Bytes();
  for (const v of present) {
    const b = enc.encode(String(v));
    o.u32(b.length);
    o.raw(b);
  }
  return o.out();
}

// Niveles de definición (1 = hay valor, 0 = null) en RLE/bit-packing híbrido, con su longitud delante.
function definitionLevels(values) {
  const o = new Bytes();
  o.varint((Math.ceil(values.length / 8) << 1) | 1); // un solo bloque bit-packed
  o.raw(bitPack(values.map((v) => v !== null && v !== undefined)));
  const body = o.out();
  const out = new Bytes();
  out.u32(body.length);
  out.raw(body);
  return out.out();
}

function serialize(rows, { columns }) {
  const file = new Bytes();
  file.raw(enc.encode('PAR1'));
  const chunks = [];
  for (const name of columns) {
    const values = rows.map((r) => r[name] ?? null);
    const type = physicalType(values);
    const present = values.filter((v) => v !== null);
    const data = new Bytes();
    data.raw(definitionLevels(values));
    data.raw(encodeValues(type, present));
    const page = data.out();
    const header = new Bytes();
    writeStruct(header, [
      [1, 'i32', 0], // DATA_PAGE
      [2, 'i32', page.length],
      [3, 'i32', page.length],
      [5, 'struct', [[1, 'i32', values.length], [2, 'i32', PLAIN], [3, 'i32', RLE], [4, 'i32', RLE]]],
    ]);
    const head = header.out();
    const offset = file.length;
    file.raw(head);
    file.raw(page);
    chunks.push({ name, type, offset, size: head.length + page.length, count: values.length });
  }
  const meta = new Bytes();
  const schema = [[[4, 'str', 'schema'], [5, 'i32', columns.length]]].concat(
    chunks.map((c) => [
      [1, 'i32', TYPE[c.type]],
      [3, 'i32', 1], // OPTIONAL
      [4, 'str', c.name],
      [6, 'i32', c.type === 'BYTE_ARRAY' ? 0 : undefined], // converted_type UTF8
      [10, 'struct', c.type === 'BYTE_ARRAY' ? [[1, 'struct', []]] : undefined], // logicalType STRING
    ]),
  );
  const columnChunks = chunks.map((c) => [
    [2, 'i64', c.offset],
    [3, 'struct', [
      [1, 'i32', TYPE[c.type]],
      [2, 'list', [PLAIN, RLE], 'i32'],
      [3, 'list', [c.name], 'str'],
      [4, 'i32', 0], // UNCOMPRESSED
      [5, 'i64', c.count],
      [6, 'i64', c.size],
      [7, 'i64', c.size],
      [9, 'i64', c.offset],
    ]],
  ]);
  const total = chunks.reduce((a, c) => a + c.size, 0);
  writeStruct(meta, [
    [1, 'i32', 1],
    [2, 'list', schema, 'struct'],
    [3, 'i64', rows.length],
    [4, 'list', [[[1, 'list', columnChunks, 'struct'], [2, 'i64', total], [3, 'i64', rows.length]]], 'struct'],
    [6, 'str', 'MockData'],
  ]);
  const m = meta.out();
  file.raw(m);
  file.u32(m.length);
  file.raw(enc.encode('PAR1'));
  return file.out();
}

export default {
  id: 'parquet',
  label: 'Parquet',
  ext: 'parquet',
  mime: 'application/vnd.apache.parquet',
  binary: true,
  serialize,
};
