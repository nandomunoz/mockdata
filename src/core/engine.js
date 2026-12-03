import { createRng } from './prng.js';
import { REF } from './dates.js';
import { edgeValue } from '../edge/index.js';

const MAX_ATTEMPTS = 1000;

export class GenerationError extends Error {}

const round = (x, decimals) => {
  const f = 10 ** decimals;
  return Math.round(x * f) / f;
};
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

// Campo calculado dentro del registro (p. ej. importe = precio × cantidad). Si algún operando no es un número
// (vacío o caso límite), el resultado es null.
function compute(op, values, decimals) {
  if (!values.every(isNum)) return null;
  if (op === 'multiply') return round(values.reduce((a, b) => a * b, 1), decimals);
  if (op === 'subtract') return round(values.slice(1).reduce((a, b) => a - b, values[0]), decimals);
  return round(values.reduce((a, b) => a + b, 0), decimals);
}

// Agregado sobre los registros hijos (p. ej. total del pedido = suma de sus líneas).
export function aggregate(op, values) {
  if (op === 'count') return values.length;
  const nums = values.filter(isNum);
  if (op === 'sum') return round(nums.reduce((a, b) => a + b, 0), 2);
  if (nums.length === 0) return null;
  // reduce y no Math.min(...nums): con muchos hijos, el spread desborda la pila.
  if (op === 'min') return nums.reduce((a, b) => (b < a ? b : a));
  if (op === 'max') return nums.reduce((a, b) => (b > a ? b : a));
  return round(nums.reduce((a, b) => a + b, 0) / nums.length, 2);
}

const uniqueSets = (fields) => new Map(fields.filter((f) => f.unique).map((f) => [f.column, new Set()]));

/**
 * Un registro. Si un campo único choca con uno ya generado, se rehace el registro entero (para que los
 * campos sigan casando entre sí) hasta MAX_ATTEMPTS veces.
 */
function buildRow(plan, rng, fields, { edgeColumn, unique, parent = null, head = null, placeholders = [] }) {
  let clash = '';
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    const memo = new Map();
    const ctx = {
      rng,
      country: plan.country,
      ref: REF,
      validity: plan.validity,
      age: plan.age,
      range: null,
      parent,
      once(name, fn) {
        if (!memo.has(name)) memo.set(name, fn());
        return memo.get(name);
      },
      num(min, max, decimals = 0) {
        const r = ctx.range || {};
        return rng.range(r.min ?? min, r.max ?? max, r.distribution || 'uniform', decimals);
      },
    };
    const row = head ? { ...head } : {};
    const edges = [];
    const taken = [];
    clash = '';
    for (const f of fields) {
      if (f.kind === 'copy') {
        row[f.column] = parent ? (parent[f.from] ?? null) : null;
        continue;
      }
      if (f.kind === 'compute') {
        row[f.column] = null; // se calcula al final, cuando ya están todos los operandos
        continue;
      }
      ctx.validity = f.validity || plan.validity;
      ctx.range = f.range;
      let value = f.field.gen(ctx);
      let edged = false;
      if (plan.blankRate > 0 && f.field.blankable !== false && rng.chance(plan.blankRate / 100)) value = null;
      else if (f.edgeRate > 0 && rng.chance(f.edgeRate / 100)) {
        value = edgeValue(rng, f.field.type || 'string', f.edgeKind);
        edges.push(f.column);
        edged = true;
      }
      if (f.unique && value !== null && !edged) {
        const set = unique.get(f.column);
        if (set.has(value) || taken.some(([s, v]) => s === set && v === value)) {
          clash = f.column;
          break;
        }
        taken.push([set, value]);
      }
      row[f.column] = value;
    }
    if (clash) continue;
    for (const [set, value] of taken) set.add(value);
    for (const f of fields) if (f.kind === 'compute') row[f.column] = compute(f.op, f.of.map((c) => row[c]), f.decimals);
    for (const col of placeholders) row[col] = null;
    if (edgeColumn) row.edge_cases = edges.join(',');
    if (plan.marker) row.synthetic = true;
    return row;
  }
  throw new GenerationError('No se pudieron generar valores únicos para «' + clash + '»: hay pocos valores posibles para tantos registros.');
}

/** Registros del lote número `index` (desde 0), uno a uno. La unicidad se garantiza dentro del lote. */
export function* iterateBatch(plan, index) {
  const rng = createRng(plan.seed + '|' + plan.country.id + '|' + (index + 1));
  const opts = { edgeColumn: plan.edgeColumn, unique: uniqueSets(plan.fields) };
  for (let i = 0; i < plan.count; i++) yield buildRow(plan, rng, plan.fields, opts);
}

export const generateBatch = (plan, index) => Array.from(iterateBatch(plan, index));

/**
 * Varias tablas relacionadas. Cada tabla hija genera, por cada registro del padre, entre per.min y per.max
 * registros con la clave foránea del padre. Los agregados se calculan al final, de las hojas a la raíz.
 * Devuelve [{ name, columns, rows }] en el orden de la configuración (padres antes que hijos).
 */
export function generateDataset(plan) {
  const out = new Map();
  const children = new Map(); // tabla hija → Map(registro padre → registros hijos)
  for (const t of plan.tables) {
    const rng = createRng(plan.seed + '|' + plan.country.id + '|tabla:' + t.name);
    const opts = { edgeColumn: t.edgeColumn, unique: uniqueSets(t.fields), placeholders: t.aggregates.map((a) => a.as) };
    const rows = [];
    if (!t.parent) {
      for (let i = 0; i < t.count; i++) rows.push(buildRow(plan, rng, t.fields, opts));
    } else {
      const byParent = new Map();
      for (const p of out.get(t.parent).rows) {
        const n = rng.range(t.per.min, t.per.max, t.per.distribution || 'uniform');
        const kids = [];
        for (let k = 0; k < n; k++) kids.push(buildRow(plan, rng, t.fields, { ...opts, parent: p, head: { [t.foreignKey]: p[t.references] } }));
        byParent.set(p, kids);
        rows.push(...kids);
      }
      children.set(t.name, byParent);
    }
    out.set(t.name, { name: t.name, columns: t.columns, rows });
  }
  for (const t of [...plan.tables].reverse()) {
    for (const a of t.aggregates) {
      const byParent = children.get(a.table);
      for (const r of out.get(t.name).rows) r[a.as] = aggregate(a.op, (byParent.get(r) || []).map((k) => (a.of ? k[a.of] : 1)));
    }
  }
  return [...out.values()];
}
