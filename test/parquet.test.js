import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateRows, normalizeConfig, serialize } from '../src/core/config.js';

// Decodificador mínimo (Thrift compact + página PLAIN) para comprobar la estructura del fichero.
// Comprueba coherencia interna; no sustituye a un lector de referencia (pyarrow, DuckDB…).
function reader(u8) {
  let p = 0;
  const byte = () => u8[p++];
  const varint = () => {
    let r = 0n;
    let s = 0n;
    for (;;) {
      const b = byte();
      r |= BigInt(b & 0x7f) << s;
      if (!(b & 0x80)) return r;
      s += 7n;
    }
  };
  const zz = () => {
    const v = varint();
    return Number((v >> 1n) ^ -(v & 1n));
  };
  const value = (t) => {
    if (t === 1) return true;
    if (t === 2) return false;
    if (t === 5 || t === 6 || t === 4) return zz();
    if (t === 8) {
      const n = Number(varint());
      const s = new TextDecoder().decode(u8.subarray(p, p + n));
      p += n;
      return s;
    }
    if (t === 9) {
      const h = byte();
      let n = h >> 4;
      if (n === 15) n = Number(varint());
      return Array.from({ length: n }, () => value(h & 15));
    }
    if (t === 12) return struct();
    throw new Error('tipo thrift ' + t);
  };
  const struct = () => {
    const out = {};
    let last = 0;
    for (;;) {
      const h = byte();
      if (h === 0) return out;
      const delta = h >> 4;
      const id = delta ? last + delta : zz();
      last = id;
      out[id] = value(h & 15);
    }
  };
  return { struct, at: (q) => (p = q), pos: () => p };
}

function readParquet(u8) {
  const dec = new TextDecoder();
  assert.equal(dec.decode(u8.subarray(0, 4)), 'PAR1');
  assert.equal(dec.decode(u8.subarray(u8.length - 4)), 'PAR1');
  const len = new DataView(u8.buffer, u8.byteOffset).getUint32(u8.length - 8, true);
  const r = reader(u8);
  r.at(u8.length - 8 - len);
  const meta = r.struct();
  const [root, ...schema] = meta[2];
  assert.equal(root[5], schema.length);
  const rows = Array.from({ length: meta[3] }, () => ({}));
  meta[4][0][1].forEach((chunk, i) => {
    const col = schema[i];
    const md = chunk[3];
    r.at(md[9]);
    const header = r.struct();
    const start = r.pos();
    const page = u8.subarray(start, start + header[2]);
    const dv = new DataView(page.buffer, page.byteOffset);
    const defLen = dv.getUint32(0, true);
    const n = header[5][1];
    let h = 4; // cabecera del bloque bit-packed: varint (grupos << 1 | 1)
    let groups = 0;
    for (let shift = 0; ; shift += 7) {
      const b = page[h++];
      groups |= (b & 0x7f) << shift;
      if (!(b & 0x80)) break;
    }
    assert.equal(groups & 1, 1, 'bloque bit-packed');
    assert.equal(groups >> 1, Math.ceil(n / 8));
    const defined = Array.from({ length: n }, (_, k) => (page[h + (k >> 3)] >> (k & 7)) & 1);
    let q = 4 + defLen;
    for (let k = 0; k < n; k++) {
      let v = null;
      if (defined[k]) {
        if (col[1] === 2) (v = Number(dv.getBigInt64(q, true))), (q += 8);
        else if (col[1] === 5) (v = dv.getFloat64(q, true)), (q += 8);
        else if (col[1] === 6) {
          const l = dv.getUint32(q, true);
          v = dec.decode(page.subarray(q + 4, q + 4 + l));
          q += 4 + l;
        } else throw new Error('tipo ' + col[1]);
      }
      rows[k][col[4]] = v;
    }
    assert.equal(q, header[2], 'la página se consume entera: ' + col[4]);
  });
  return { rows, schema };
}

test('Parquet: estructura, tipos y valores (con nulos y casos límite)', () => {
  const plan = normalizeConfig({ count: 777, format: 'parquet', blankRate: 5, edgeRate: 5, marker: false, fields: ['persona.id', 'persona.nombre', 'persona.edad', 'finanzas.importe', 'persona.email'] });
  const rows = generateRows(plan);
  const out = serialize(plan, rows);
  const { rows: back, schema } = readParquet(out);
  const types = Object.fromEntries(schema.map((s) => [s[4], s[1]]));
  assert.equal(types.persona_id ?? types.id, 6);
  for (const [i, r] of rows.entries()) {
    for (const c of plan.columns) {
      const t = types[c];
      const expected = r[c] === null ? null : t === 6 ? String(r[c]) : r[c];
      assert.equal(back[i][c], expected, c + ' fila ' + i);
    }
  }
  const clean = normalizeConfig({ count: 50, format: 'parquet', marker: false, fields: ['persona.edad', 'finanzas.importe'] });
  const { schema: s2 } = readParquet(serialize(clean, generateRows(clean)));
  assert.deepEqual(s2.map((s) => s[1]), [2, 5], 'edad INT64, importe DOUBLE');
});
