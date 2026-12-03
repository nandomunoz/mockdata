import { countries } from '../locales/index.js';
import { findField, isAvailable } from '../domains/index.js';
import { presets } from '../profiles/presets.js';
import { profiles } from '../profiles/profiles.js';
import { exporters } from '../exporters/index.js';
import { zipStore } from './zip.js';
import { GenerationError, generateBatch, generateDataset, iterateBatch } from './engine.js';
import { EDGE_KINDS } from '../edge/index.js';

// Configuración declarativa (ver schemas/config.schema.json). La usan igual la web, el worker y el CLI.
export const VALIDITY = ['safe', 'valid', 'invalid'];
export const DISTRIBUTIONS = ['uniform', 'normal', 'skewed'];
export const COMPUTE_OPS = ['multiply', 'sum', 'subtract'];
export const AGGREGATE_OPS = ['count', 'sum', 'min', 'max', 'avg'];
export { EDGE_KINDS, GenerationError };

export const DEFAULTS = {
  country: 'es',
  count: 25,
  batches: 1,
  seed: 'qa-demo',
  blankRate: 0,
  marker: true,
  escapeFormulas: true,
  validity: 'safe',
  format: 'json',
  table: 'datos_qa',
  edgeRate: 0,
  edgeKind: 'both',
  age: { min: 18, max: 85, distribution: 'uniform' },
};
const KEYS = new Set([...Object.keys(DEFAULTS), 'preset', 'fields', 'tables', 'profile']);
const SPEC_KEYS = new Set(['id', 'as', 'validity', 'edgeRate', 'edgeKind', 'range', 'unique', 'parent', 'compute']);
const TABLE_KEYS = new Set(['name', 'count', 'parent', 'per', 'foreignKey', 'references', 'preset', 'fields', 'aggregates']);
const IDENT = /^[A-Za-z_][A-Za-z0-9_]*$/;

export class ConfigError extends Error {
  constructor(errors) {
    super(errors.join('\n'));
    this.name = 'ConfigError';
    this.errors = errors;
  }
}

const isInt = (v, min) => Number.isInteger(v) && v >= min;
const isRate = (v) => typeof v === 'number' && v >= 0 && v <= 100;
const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function rangeErrors(r, what, lo = -Infinity, hi = Infinity, integer = false) {
  if (!isObject(r)) return [what + ' debe ser un objeto {min, max, distribution}.'];
  const errs = [];
  for (const k of Object.keys(r)) if (!['min', 'max', 'distribution'].includes(k)) errs.push(what + ': opción desconocida «' + k + '».');
  for (const k of ['min', 'max']) {
    const v = r[k];
    if (v !== undefined && !(typeof v === 'number' && Number.isFinite(v) && v >= lo && v <= hi && (!integer || Number.isInteger(v)))) {
      errs.push(what + ': «' + k + '» debe ser un ' + (integer ? 'entero' : 'número') + (lo > -Infinity ? ' entre ' + lo + ' y ' + hi : '') + '.');
    }
  }
  if (typeof r.min === 'number' && typeof r.max === 'number' && r.min > r.max) errs.push(what + ': «min» es mayor que «max».');
  if (r.distribution !== undefined && !DISTRIBUTIONS.includes(r.distribution)) errs.push(what + ': distribución desconocida «' + r.distribution + '» (' + DISTRIBUTIONS.join(', ') + ').');
  return errs;
}

/**
 * Normaliza la lista de campos de una tabla. Cada campo es:
 *  - "categoria.campo" o { id, as, validity, edgeRate, edgeKind, range, unique }  → generado
 *  - { as, parent: "columna" }                                                   → copia del registro padre
 *  - { as, compute: { op, of: [columnas], decimals } }                           → calculado en el registro
 */
function normalizeFields(specs, c, country, errors, { where = '', parentColumns = null, reserved = [] } = {}) {
  const fields = [];
  const columns = new Set(reserved);
  const ids = new Set();
  const at = where ? ' (tabla «' + where + '»)' : '';
  const claim = (column) => {
    if (columns.has(column) || column === 'edge_cases' || (c.marker && column === 'synthetic')) {
      errors.push('Columna repetida: «' + column + '»' + at + '. Usa «as» para renombrarla.');
      return false;
    }
    columns.add(column);
    return true;
  };
  for (const spec of specs) {
    const s = typeof spec === 'string' ? { id: spec } : isObject(spec) ? spec : {};
    const name = s.id || s.as || '?';
    for (const k of Object.keys(s)) if (!SPEC_KEYS.has(k)) errors.push('Opción desconocida en «' + name + '»' + at + ': «' + k + '».');
    if (s.as !== undefined && !IDENT.test(String(s.as))) errors.push('Nombre de columna no válido: «' + s.as + '»' + at + '.');

    if (s.id === undefined) {
      if (s.as === undefined || (s.parent === undefined) === (s.compute === undefined)) {
        errors.push('Un campo sin «id» necesita «as» y una de estas opciones: «parent» o «compute»' + at + '.');
        continue;
      }
      if (s.parent !== undefined) {
        if (!parentColumns) errors.push('«' + s.as + '» copia del padre, pero la tabla no tiene padre' + at + '.');
        else if (!parentColumns.has(s.parent)) errors.push('La tabla padre no tiene la columna «' + s.parent + '» que copia «' + s.as + '»' + at + '.');
        if (claim(s.as)) fields.push({ kind: 'copy', column: s.as, from: s.parent });
        continue;
      }
      const k = s.compute;
      if (!isObject(k) || !COMPUTE_OPS.includes(k.op) || !Array.isArray(k.of) || k.of.length === 0) {
        errors.push('«compute» de «' + s.as + '» necesita { op: ' + COMPUTE_OPS.join(' | ') + ', of: [columnas] }' + at + '.');
        continue;
      }
      if (k.decimals !== undefined && !(Number.isInteger(k.decimals) && k.decimals >= 0 && k.decimals <= 10)) errors.push('«decimals» de «' + s.as + '» debe ser un entero de 0 a 10' + at + '.');
      if (claim(s.as)) fields.push({ kind: 'compute', column: s.as, op: k.op, of: k.of, decimals: k.decimals ?? 2 });
      continue;
    }

    if (s.parent !== undefined || s.compute !== undefined) errors.push('«' + s.id + '»: un campo con «id» no lleva «parent» ni «compute»' + at + '.');
    const field = findField(s.id);
    if (!field) {
      errors.push('Campo desconocido: «' + s.id + '»' + at + '.');
      continue;
    }
    if (country && !isAvailable(field, country)) {
      errors.push('El campo «' + s.id + '» no existe para ' + country.name + at + '.');
      continue;
    }
    if (s.validity !== undefined && !VALIDITY.includes(s.validity)) errors.push('Validez desconocida en «' + s.id + '»: «' + s.validity + '».');
    if (s.edgeRate !== undefined && !isRate(s.edgeRate)) errors.push('«edgeRate» de «' + s.id + '» debe estar entre 0 y 100.');
    if (s.edgeKind !== undefined && !EDGE_KINDS.includes(s.edgeKind)) errors.push('«edgeKind» de «' + s.id + '» debe ser ' + EDGE_KINDS.join(', ') + '.');
    if (s.unique !== undefined && typeof s.unique !== 'boolean') errors.push('«unique» de «' + s.id + '» debe ser true o false.');
    if (s.range !== undefined) {
      if (!field.ranged) errors.push('El campo «' + s.id + '» no admite «range».');
      else errors.push(...rangeErrors(s.range, '«range» de «' + s.id + '»'));
    }
    if (typeof spec === 'string' && ids.has(s.id)) continue; // el mismo campo dos veces (p. ej. preajuste + lista)
    const column = s.as || field.key;
    if (!claim(column)) continue;
    ids.add(s.id);
    fields.push({
      kind: 'gen',
      id: s.id,
      column,
      field,
      validity: s.validity || null,
      edgeRate: s.edgeRate ?? c.edgeRate,
      edgeKind: s.edgeKind || c.edgeKind,
      range: s.range || null,
      unique: s.unique === true,
    });
  }
  for (const f of fields) {
    if (f.kind !== 'compute') continue;
    for (const col of f.of) {
      const op = fields.find((x) => x.column === col);
      if (!op) errors.push('«' + f.column + '» calcula con «' + col + '», que no es una columna de la tabla' + at + '.');
      else if (op.kind === 'compute') errors.push('«' + f.column + '» no puede calcular con otro campo calculado («' + col + '»)' + at + '.');
    }
  }
  return fields;
}

function specsOf(holder, errors, where) {
  const specs = [];
  if (holder.preset !== undefined) {
    const p = presets.find((x) => x.id === holder.preset);
    if (p) specs.push(...p.fields);
    else errors.push('Preajuste desconocido: «' + holder.preset + '»' + where + '. Disponibles: ' + presets.map((x) => x.id).join(', ') + '.');
  }
  if (holder.fields !== undefined) {
    if (Array.isArray(holder.fields)) specs.push(...holder.fields);
    else errors.push('«fields» debe ser una lista' + where + '.');
  }
  if (specs.length === 0 && holder.preset === undefined) errors.push('No hay campos' + where + ': indica «fields» o «preset».');
  return specs;
}

const columnsOf = (fields, extra, edgeColumn, marker, head = []) =>
  head.concat(fields.map((f) => f.column), extra, edgeColumn ? ['edge_cases'] : [], marker ? ['synthetic'] : []);
const hasEdges = (fields) => fields.some((f) => f.kind === 'gen' && f.edgeRate > 0);

function normalizeTables(c, raw, country, errors) {
  if (!Array.isArray(c.tables) || c.tables.length === 0) {
    errors.push('«tables» debe ser una lista con al menos una tabla.');
    return [];
  }
  if (raw.batches !== undefined && raw.batches !== 1) errors.push('Con «tables» no hay lotes: quita «batches».');
  const tables = [];
  let rootCountApplied = false;
  for (const [i, t] of c.tables.entries()) {
    if (!isObject(t)) {
      errors.push('La tabla ' + (i + 1) + ' debe ser un objeto.');
      continue;
    }
    const name = t.name;
    const where = ' (tabla «' + name + '»)';
    for (const k of Object.keys(t)) if (!TABLE_KEYS.has(k)) errors.push('Opción desconocida' + where + ': «' + k + '».');
    if (!IDENT.test(String(name))) {
      errors.push('Nombre de tabla no válido: «' + name + '».');
      continue;
    }
    if (tables.some((x) => x.name === name)) errors.push('Tabla repetida: «' + name + '».');
    let parent = null;
    let count = null;
    let per = null;
    let foreignKey = null;
    let references = null;
    if (t.parent === undefined) {
      count = t.count ?? 25;
      if (raw.count !== undefined && !rootCountApplied) count = raw.count; // «count» de fuera = tamaño de la primera tabla raíz
      rootCountApplied = true;
      if (!isInt(count, 1)) errors.push('«count»' + where + ' debe ser un entero mayor o igual que 1.');
      for (const k of ['per', 'foreignKey', 'references']) if (t[k] !== undefined) errors.push('«' + k + '» solo vale en tablas con «parent»' + where + '.');
    } else {
      parent = tables.find((x) => x.name === t.parent);
      if (!parent) errors.push('La tabla padre «' + t.parent + '» no existe o va después' + where + '. Declara los padres antes que los hijos.');
      if (t.count !== undefined) errors.push('Una tabla hija no lleva «count»: usa «per»' + where + '.');
      per = { min: 1, max: 3, distribution: 'uniform', ...(t.per || {}) };
      errors.push(...rangeErrors(t.per ?? {}, '«per»' + where, 0, 1000, true));
      foreignKey = t.foreignKey ?? t.parent + '_id';
      references = t.references ?? 'id';
      if (!IDENT.test(String(foreignKey))) errors.push('«foreignKey» no válido' + where + ': «' + foreignKey + '».');
      if (parent && !parent.columns.includes(references)) errors.push('La tabla «' + t.parent + '» no tiene la columna «' + references + '» a la que apunta «' + foreignKey + '». Usa «references».');
    }
    const fields = normalizeFields(specsOf(t, errors, where), c, country, errors, {
      where: name,
      parentColumns: parent ? new Set(parent.columns) : null,
      reserved: foreignKey ? [foreignKey] : [],
    });
    tables.push({ name, parent: parent ? parent.name : null, count, per, foreignKey, references, fields, rawAggregates: t.aggregates, aggregates: [], columns: [] });
    const me = tables.at(-1);
    me.edgeColumn = hasEdges(fields);
    me.columns = columnsOf(fields, [], me.edgeColumn, c.marker, foreignKey ? [foreignKey] : []);
  }
  // Agregados: se validan cuando ya se conocen todas las tablas hijas.
  for (const t of tables) {
    const list = t.rawAggregates ?? [];
    delete t.rawAggregates;
    if (!Array.isArray(list)) {
      errors.push('«aggregates» debe ser una lista (tabla «' + t.name + '»).');
      continue;
    }
    for (const a of list) {
      const where = ' (agregado «' + (a && a.as) + '» de «' + t.name + '»)';
      if (!isObject(a) || !IDENT.test(String(a.as)) || !AGGREGATE_OPS.includes(a.op)) {
        errors.push('Cada agregado necesita { as, table, op: ' + AGGREGATE_OPS.join(' | ') + ', of }' + where + '.');
        continue;
      }
      const child = tables.find((x) => x.name === a.table && x.parent === t.name);
      if (!child) errors.push('«' + a.table + '» no es una tabla hija de «' + t.name + '»' + where + '.');
      else if (a.op !== 'count' && !child.columns.includes(a.of)) errors.push('La tabla «' + a.table + '» no tiene la columna «' + a.of + '»' + where + '.');
      if (t.columns.includes(a.as)) errors.push('Columna repetida: «' + a.as + '»' + where + '.');
      t.aggregates.push({ as: a.as, table: a.table, op: a.op, of: a.op === 'count' ? null : a.of });
    }
    const head = t.foreignKey ? [t.foreignKey] : [];
    t.columns = columnsOf(t.fields, t.aggregates.map((a) => a.as), t.edgeColumn, c.marker, head);
  }
  return tables;
}

/** Valida una configuración y devuelve el plan de generación; lanza ConfigError con todos los fallos. */
export function normalizeConfig(raw = {}) {
  const errors = [];
  if (!isObject(raw)) throw new ConfigError(['La configuración debe ser un objeto.']);
  for (const k of Object.keys(raw)) if (!KEYS.has(k)) errors.push('Opción desconocida: «' + k + '».');

  let base = {};
  let profile = null;
  if (raw.profile !== undefined) {
    profile = profiles.find((p) => p.id === raw.profile);
    if (profile) base = profile.config;
    else errors.push('Perfil desconocido: «' + raw.profile + '». Disponibles: ' + profiles.map((p) => p.id).join(', ') + '.');
  }
  const c = { ...DEFAULTS, ...base };
  for (const [k, v] of Object.entries(raw)) if (v !== undefined && k !== 'profile') c[k] = v;
  if (profile && (raw.fields !== undefined || raw.preset !== undefined)) errors.push('Un perfil ya define sus tablas: no uses «fields» ni «preset» con «profile».');

  const country = countries.find((x) => x.id === c.country);
  if (!country) errors.push('País desconocido: «' + c.country + '». Disponibles: ' + countries.map((x) => x.id).join(', ') + '.');
  if (!isInt(c.count, 1)) errors.push('«count» debe ser un entero mayor o igual que 1.');
  if (!isInt(c.batches, 1)) errors.push('«batches» debe ser un entero mayor o igual que 1.');
  if (!isRate(c.blankRate)) errors.push('«blankRate» debe estar entre 0 y 100.');
  if (!VALIDITY.includes(c.validity)) errors.push('«validity» debe ser ' + VALIDITY.join(', ') + '.');
  const exporter = exporters.find((e) => e.id === c.format);
  if (!exporter) errors.push('Formato desconocido: «' + c.format + '». Disponibles: ' + exporters.map((e) => e.id).join(', ') + '.');
  if (!IDENT.test(String(c.table))) errors.push('«table» solo admite letras, números y guion bajo, y no empieza por número.');
  if (String(c.seed).length === 0) errors.push('«seed» no puede estar vacía.');
  if (typeof c.marker !== 'boolean') errors.push('«marker» debe ser true o false.');
  if (typeof c.escapeFormulas !== 'boolean') errors.push('«escapeFormulas» debe ser true o false.');
  if (!isRate(c.edgeRate)) errors.push('«edgeRate» debe estar entre 0 y 100.');
  if (!EDGE_KINDS.includes(c.edgeKind)) errors.push('«edgeKind» debe ser ' + EDGE_KINDS.join(', ') + '.');
  const ageErrors = rangeErrors(c.age, '«age»', 0, 120, true);
  errors.push(...ageErrors);
  const age = ageErrors.length ? null : { ...DEFAULTS.age, ...c.age };
  if (age && age.min > age.max) errors.push('«age»: «min» es mayor que «max».');

  const common = { ...c, seed: String(c.seed), age, country, exporter, profile: profile ? profile.id : null };
  if (c.tables !== undefined) {
    if (c.fields !== undefined || c.preset !== undefined) errors.push('Usa «tables» o «fields»/«preset», no los dos.');
    const tables = normalizeTables(c, raw, country, errors);
    if (errors.length) throw new ConfigError(errors);
    return { ...common, mode: 'dataset', tables };
  }

  const fields = normalizeFields(specsOf(c, errors, ''), c, country, errors);
  if (fields.some((f) => f.kind !== 'gen')) errors.push('«parent» y «compute» solo se pueden usar dentro de «tables».');
  if (errors.length) throw new ConfigError(errors);
  const edgeColumn = hasEdges(fields);
  return { ...common, mode: 'single', fields, edgeColumn, columns: columnsOf(fields, [], edgeColumn, c.marker) };
}

export { generateBatch, generateDataset, iterateBatch };

/** Todos los lotes seguidos, en orden (modo de una tabla). */
export function generateRows(plan) {
  const rows = [];
  for (let i = 0; i < plan.batches; i++) rows.push(...generateBatch(plan, i));
  return rows;
}

export const serialize = (plan, rows, exporter = plan.exporter) => exporter.serialize(rows, { columns: plan.columns, table: plan.table, escapeFormulas: plan.escapeFormulas });

/** Extensión, tipo y si es binario el fichero de un conjunto de tablas con este exportador. */
export const datasetFile = (exporter) =>
  exporter.dataset ? { ext: exporter.ext, mime: exporter.mime, binary: Boolean(exporter.binary) } : { ext: 'zip', mime: 'application/zip', binary: true };

/** Varias tablas en un fichero; si el formato no admite varias tablas (CSV, TSV), un ZIP con un fichero por tabla. */
export function serializeDataset(plan, tables, exporter = plan.exporter) {
  if (exporter.dataset) return exporter.dataset(tables, {});
  return zipStore(tables.map((t) => ({ name: t.name + '.' + exporter.ext, data: exporter.serialize(t.rows, { columns: t.columns, table: t.name, escapeFormulas: plan.escapeFormulas }) })));
}

/**
 * La salida completa por trozos de texto, sin tener todos los registros en memoria (formatos con «chunk»).
 * Da exactamente los mismos bytes que serialize/serializeDataset. Para formatos binarios o varias tablas,
 * produce un único trozo.
 */
export function* streamOutput(plan, chunkSize = 5000) {
  const exp = plan.exporter;
  if (plan.mode === 'dataset') {
    yield serializeDataset(plan, generateDataset(plan));
    return;
  }
  if (!exp.chunk) {
    yield serialize(plan, generateRows(plan));
    return;
  }
  const o = { columns: plan.columns, table: plan.table, escapeFormulas: plan.escapeFormulas };
  if (exp.head) yield exp.head(o);
  let buffer = [];
  let first = true;
  for (let i = 0; i < plan.batches; i++) {
    for (const row of iterateBatch(plan, i)) {
      buffer.push(row);
      if (buffer.length === chunkSize) {
        yield exp.chunk(buffer, o, first);
        first = false;
        buffer = [];
      }
    }
  }
  if (buffer.length || first) yield exp.chunk(buffer, o, first);
  if (exp.tail) yield exp.tail(o);
}
