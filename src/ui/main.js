import { countries, countryById } from '../locales/index.js';
import { categories, findField, isAvailable } from '../domains/index.js';
import { presets } from '../profiles/presets.js';
import { profiles } from '../profiles/profiles.js';
import { exporters, exporterById } from '../exporters/index.js';
import {
  ConfigError, GenerationError, datasetFile, generateBatch, generateDataset, normalizeConfig, serializeDataset,
} from '../core/config.js';
import { CATEGORY_ICONS, FALLBACK_ICON, FLAGS, SORT_ICON } from './icons.js';

const $ = (id) => document.getElementById(id);
const OUTPUT_LIMIT = 60000;
const MAX_TOTAL_ROWS = 1000000; // descarga completa (en el worker); la vista previa solo genera un lote
const MAX_PROFILE_ROOT = 2000; // los perfiles se generan enteros para la vista previa
const BOM = String.fromCharCode(0xfeff); // para que Excel lea bien los acentos en CSV/TSV
const THEME_KEY = 'mockdata-theme';

const ICON = {
  copy: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H9"/></svg>',
  check: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  open: '<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  links: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg>',
  extra: '<svg class="icon" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18M3 12h18"/></svg>',
};

// Modo campos: cache = lotes ya generados (se generan al pedirlos).
// Modo perfil: dataset = [{ name, columns, rows }] y "current" es la tabla visible.
const state = {
  key: '', cache: [], dataset: null, opts: null, plan: null, config: null, columns: [],
  current: 0, page: 0, record: 0, sort: { col: null, dir: 1 },
};

const VALIDITY_HELP = {
  safe: 'Forma correcta pero imposible: ningún documento ni teléfono puede pertenecer a nadie.',
  valid: 'Pasan el control oficial y podrían coincidir con uno emitido. Úsalos solo en entornos de prueba.',
  invalid: 'Fallan a propósito el formato o el control, para probar validaciones.',
};
const VALIDITY_LABEL = { safe: 'Seguros', valid: 'Válidos', invalid: 'Inválidos' };

const form = $('gen-form');
const isProfile = () => Boolean(state.dataset);
const profileId = () => (form.elements.mode.value === 'profile' ? $('profile').value : '');

const say = (message, kind = 'ok') => {
  $('status').textContent = message;
  $('state').dataset.kind = kind;
};
const debounce = (fn, ms) => {
  let t;
  return () => {
    clearTimeout(t);
    t = setTimeout(fn, ms);
  };
};
const checkboxes = () => Array.from($('field-groups').querySelectorAll('input[type="checkbox"]:not(:disabled)'));
const fmt = (n) => n.toLocaleString('es');
const show = (v) => (v === null || v === undefined ? '∅' : v === '' ? '""' : String(v));
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

// ---------- Construcción de los controles ----------

function fillSelects() {
  for (const c of countries) $('country').append(new Option(c.name + (c.level === 'basic' ? ' (básico)' : ''), c.id));
  for (const e of exporters) $('format').append(new Option(e.label, e.id));
  for (const p of profiles) $('profile').append(new Option(p.label, p.id));
  $('profile-count').textContent = String(profiles.length);
}

function buildFieldGroups() {
  const host = $('field-groups');
  for (const cat of categories) {
    const card = document.createElement('section');
    card.className = 'card field-card';
    const head = document.createElement('header');
    head.className = 'card-head';
    const h = document.createElement('h3');
    h.innerHTML = CATEGORY_ICONS[cat.id] || FALLBACK_ICON;
    h.append(cat.label);
    const count = document.createElement('span');
    count.className = 'count';
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'link-btn small';
    toggle.textContent = 'Todos';
    toggle.addEventListener('click', () => {
      const boxes = Array.from(card.querySelectorAll('input:not(:disabled)'));
      const all = boxes.every((b) => b.checked);
      boxes.forEach((b) => (b.checked = !all));
      updateCounts();
      refresh();
    });
    head.append(h, count, toggle);
    const group = document.createElement('div');
    group.className = 'check-list';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', cat.label);
    for (const field of cat.fields) {
      const label = document.createElement('label');
      label.className = 'check';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = cat.id + '.' + field.key;
      input.dataset.default = field.default ? '1' : '0';
      input.checked = Boolean(field.default);
      const text = document.createElement('span');
      text.textContent = field.label;
      label.append(input, text);
      group.append(label);
    }
    card.append(head, group);
    host.append(card);
  }
}

function buildPresets() {
  const host = $('presets');
  for (const p of presets) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip';
    b.textContent = p.label + ' (' + p.fields.length + ')';
    b.dataset.fields = p.fields.join(',');
    b.dataset.label = p.label;
    b.setAttribute('aria-pressed', 'false');
    b.addEventListener('click', () => applySelection(p.fields, 'Preajuste «' + p.label + '» aplicado.'));
    host.append(b);
  }
}

function applyCountry() {
  const country = countryById($('country').value);
  $('country-flag').innerHTML = FLAGS[country.id] || '';
  for (const card of $('field-groups').querySelectorAll('.field-card')) {
    let visible = 0;
    for (const input of card.querySelectorAll('input[type="checkbox"]')) {
      const ok = isAvailable(findField(input.value), country);
      input.disabled = !ok;
      input.closest('label').hidden = !ok;
      if (ok) visible++;
    }
    card.hidden = visible === 0;
  }
  filterFields();
  $('validity').disabled = country.level !== 'full';
  updateValidityHelp();
}

function filterFields() {
  const needle = norm($('field-search').value.trim());
  for (const card of $('field-groups').querySelectorAll('.field-card')) {
    let visible = 0;
    for (const input of card.querySelectorAll('input[type="checkbox"]')) {
      const label = input.closest('label');
      const ok = !input.disabled && (!needle || norm(label.textContent + ' ' + input.value).includes(needle));
      label.hidden = !ok;
      if (ok) visible++;
    }
    card.hidden = visible === 0;
  }
}

function updateValidityHelp() {
  $('validity-help').textContent = $('validity').disabled
    ? 'En los países de nivel básico los datos son siempre del tipo «Seguros».'
    : VALIDITY_HELP[$('validity').value];
}

function applyProfile(fromUser) {
  const p = profiles.find((x) => x.id === profileId());
  $('profile-field').hidden = !p;
  $('tab-fields').hidden = Boolean(p);
  if (p && $('tab-fields').getAttribute('aria-selected') === 'true') $('tab-record').click();
  $('batches').disabled = Boolean(p);
  $('batches-field').hidden = Boolean(p);
  $('country').disabled = Boolean(p);
  $('count-label').textContent = p ? 'Registros (tabla principal)' : 'Registros por lote';
  $('count-help').textContent = p
    ? 'De 1 a ' + MAX_PROFILE_ROOT + ' en la tabla principal; las tablas hijas crecen en proporción.'
    : 'Hasta 5000 por lote y 200 lotes (1 000 000 en total).';
  $('profile-help').textContent = p ? p.description + ' Tablas: ' + p.config.tables.map((t) => t.name).join(' → ') + '.' : '';
  if (p) $('country').value = p.config.country;
  if (p && fromUser) {
    const age = p.config.age || { min: 18, max: 85 };
    $('age-min').value = age.min;
    $('age-max').value = age.max;
    $('count').value = p.config.tables[0].count;
    state.current = 0;
  }
  if (p) applyCountry();
  setLabels(Boolean(p));
}

function setLabels(profile) {
  const set = (id, text) => {
    const el = $(id).querySelector('.label') || $(id);
    el.textContent = text;
    el.dataset.text = text;
  };
  set('copy', profile ? 'Copiar tabla' : 'Copiar lote');
  set('download-batch', profile ? 'Descargar tabla' : 'Descargar lote');
  set('download-all', profile ? 'Descargar todas las tablas' : 'Descargar todo');
  $('stat-batches-label').textContent = profile ? 'Tablas' : 'Lotes';
  $('batch-label').textContent = profile ? 'Tabla' : 'Lote';
  $('stat-size-label').textContent = profile ? 'Tamaño total' : 'Tamaño del lote';
}

function applySelection(list, message) {
  const set = new Set(list);
  checkboxes().forEach((c) => (c.checked = set.has(c.value)));
  updateCounts();
  refresh();
  if (message && state.opts) say(message);
}

function activePreset() {
  return Array.from($('presets').children).find((b) => b.getAttribute('aria-pressed') === 'true');
}

function updateCounts() {
  for (const card of $('field-groups').querySelectorAll('.field-card')) {
    const boxes = Array.from(card.querySelectorAll('input[type="checkbox"]:not(:disabled)'));
    const n = boxes.filter((b) => b.checked).length;
    const count = card.querySelector('.count');
    count.textContent = n + '/' + boxes.length;
    count.classList.toggle('is-active', n > 0);
    card.classList.toggle('has-selection', n > 0);
  }
  const checked = new Set(checkboxes().filter((c) => c.checked).map((c) => c.value));
  const available = new Set(checkboxes().map((c) => c.value));
  for (const b of $('presets').children) {
    const wanted = b.dataset.fields.split(',').filter((f) => available.has(f));
    b.setAttribute('aria-pressed', String(wanted.length === checked.size && wanted.every((f) => checked.has(f))));
  }
  $('fields-count').textContent = String(checked.size);
}

// ---------- Estado compartible en el enlace (#hash, sin almacenamiento) ----------

function writeHash(o) {
  const p = new URLSearchParams({
    c: o.country.id, n: o.count, b: o.batches, s: o.seed, e: o.blankRate,
    f: $('format').value, t: $('table').value, m: o.marker ? '1' : '0', v: o.validity, x: o.edgeRate, xk: o.edgeKind, a: o.age.min + '-' + o.age.max,
  });
  if (o.profile) p.set('p', o.profile);
  else p.set('k', o.selected.join(','));
  history.replaceState(null, '', '#' + p.toString());
}

function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.has('k') && !p.has('p')) return;
  const setIf = (id, v) => {
    if (v !== null) $(id).value = v;
  };
  if (countries.some((c) => c.id === p.get('c'))) $('country').value = p.get('c');
  if (exporters.some((e) => e.id === p.get('f'))) $('format').value = p.get('f');
  setIf('count', p.get('n'));
  setIf('batches', p.get('b'));
  setIf('seed', p.get('s'));
  setIf('blank', p.get('e'));
  setIf('table', p.get('t'));
  if (p.has('m')) $('marker').checked = p.get('m') === '1';
  if (['safe', 'valid', 'invalid'].includes(p.get('v'))) $('validity').value = p.get('v');
  if (['both', 'boundary', 'negative'].includes(p.get('xk'))) $('edge-kind').value = p.get('xk');
  setIf('edge', p.get('x'));
  const age = /^(\d+)-(\d+)$/.exec(p.get('a') || '');
  if (age) {
    $('age-min').value = age[1];
    $('age-max').value = age[2];
  }
  if (profiles.some((x) => x.id === p.get('p'))) {
    $('profile').value = p.get('p');
    form.elements.mode.value = 'profile';
  }
  applyCountry();
  applyProfile(false);
  if (p.has('k')) {
    const wanted = new Set(p.get('k').split(',').filter(Boolean));
    checkboxes().forEach((c) => (c.checked = wanted.has(c.value)));
  }
}

// ---------- Generación (en vivo) ----------

function readOptions() {
  return {
    profile: profileId() || null,
    country: countryById($('country').value),
    count: Number($('count').value),
    batches: profileId() ? 1 : Number($('batches').value),
    seed: $('seed').value.trim() || 'qa-demo',
    blankRate: Number($('blank').value),
    marker: $('marker').checked,
    validity: $('validity').value,
    edgeRate: Number($('edge').value),
    edgeKind: $('edge-kind').value,
    age: { min: Number($('age-min').value), max: Number($('age-max').value) },
    selected: checkboxes().filter((c) => c.checked).map((c) => c.value),
  };
}

// Configuración del núcleo (la misma que usaría el CLI con --config).
function toConfig(o) {
  const common = {
    seed: o.seed, blankRate: o.blankRate, marker: o.marker, validity: o.validity,
    edgeRate: o.edgeRate, edgeKind: o.edgeKind, age: o.age, format: $('format').value, table: $('table').value.trim() || 'datos_qa',
  };
  if (o.profile) return { ...common, profile: o.profile, count: o.count };
  return { ...common, country: o.country.id, count: o.count, batches: o.batches, fields: o.selected };
}

function getBatch(i) {
  if (isProfile()) return state.dataset[i].rows;
  if (!state.cache[i]) state.cache[i] = generateBatch(state.plan, i);
  return state.cache[i];
}
const views = () => (isProfile() ? state.dataset.length : state.opts.batches);

const ACTION_IDS = ['copy', 'download-batch', 'more-btn', 'preview-rows', 'page-select', 'rec-prev', 'rec-next', 'rec-index', 'rec-copy', 'rec-download', 'copy-link-2'];

function setEnabled(on) {
  for (const id of ACTION_IDS) $(id).disabled = !on;
  $('download-all').hidden = Boolean(state.opts) && !isProfile() && state.opts.batches < 2; // con un solo lote, sobra
  if (!on) closeMenu();
  if (on) {
    $('copy').disabled = Boolean(currentExporter().binary);
    $('download-all-hint').textContent = fmt(totalRows()) + ' registros en ' + views() + (isProfile() ? ' tablas' : ' lotes');
  }
}

function clearResult(message) {
  state.opts = null;
  state.plan = null;
  state.config = null;
  state.dataset = null;
  state.key = '';
  state.cache = [];
  $('preview').tHead.replaceChildren();
  $('preview').tBodies[0].replaceChildren();
  $('record-cards').replaceChildren(emptyCard(message));
  $('output').value = '';
  $('stats').textContent = '';
  $('preview-count').textContent = '';
  $('pager').replaceChildren();
  $('pager-info').textContent = '';
  $('page-select').replaceChildren();
  for (const id of ['stat-rows', 'stat-batches', 'stat-fields', 'stat-size', 'stat-validity', 'stat-edge']) $(id).textContent = '–';
  $('hero-title').textContent = 'Sin datos';
  $('hero-sub').textContent = 'Revisa la configuración.';
  $('hero-meta').textContent = '';
  $('hero-badge').hidden = true;
  $('avatar-initials').textContent = '!';
  $('rec-total').textContent = '/ –';
  document.querySelector('.datagen-batch').hidden = true;
  $('batch-select').replaceChildren();
  setEnabled(false);
  say(message, 'error');
}

function emptyCard(message) {
  const div = document.createElement('div');
  div.className = 'card empty';
  const p = document.createElement('p');
  p.textContent = message;
  div.append(p);
  return div;
}

function refresh() {
  if (!form.checkValidity()) {
    clearResult('Hay valores fuera de rango en la configuración.');
    return;
  }
  const o = readOptions();
  if (!o.profile && o.selected.length === 0) {
    clearResult('Elige al menos un campo, o prueba un preajuste o un perfil.');
    return;
  }
  if (!o.profile && o.count * o.batches > MAX_TOTAL_ROWS) {
    clearResult('El total supera ' + fmt(MAX_TOTAL_ROWS) + ' registros. Reduce los registros por lote o los lotes.');
    return;
  }
  if (o.profile && o.count > MAX_PROFILE_ROOT) {
    clearResult('Con un perfil, la tabla principal admite hasta ' + MAX_PROFILE_ROOT + ' registros en la web. Para más, usa el CLI.');
    return;
  }
  const config = toConfig(o);
  let plan;
  try {
    plan = normalizeConfig(config);
  } catch (e) {
    if (!(e instanceof ConfigError)) throw e;
    clearResult(e.errors.join(' '));
    return;
  }
  const { format, table, ...rest } = config; // el formato y la tabla SQL no cambian los datos
  const key = JSON.stringify(rest);
  if (key !== state.key) {
    state.key = key;
    state.cache = [];
    state.page = 0;
    state.record = 0;
    try {
      state.dataset = plan.mode === 'dataset' ? generateDataset(plan) : null;
    } catch (e) {
      if (!(e instanceof GenerationError)) throw e;
      clearResult(e.message);
      return;
    }
  }
  state.opts = o;
  state.plan = plan;
  state.config = config;
  state.current = Math.min(state.current, views() - 1);
  fillBatchSelect();
  try {
    render();
  } catch (e) {
    if (!(e instanceof GenerationError)) throw e;
    clearResult(e.message);
    return;
  }
  writeHash(o);
  say('Listo');
}

function totalRows() {
  return isProfile() ? state.dataset.reduce((a, t) => a + t.rows.length, 0) : state.opts.count * state.opts.batches;
}

// ---------- Metadatos de columnas (categoría y etiqueta) ----------

function columnInfo() {
  const fields = isProfile() ? (state.plan.tables[state.current] || {}).fields || [] : state.plan.fields;
  const info = new Map();
  for (const f of fields) {
    if (f.kind === 'gen' && f.id) info.set(f.column, { cat: f.id.split('.')[0], label: f.field.label });
    else info.set(f.column, { cat: '_extra', label: f.column });
  }
  return info;
}

const NAME_KEYS = ['nombre_completo'];
const COMPANY_KEYS = ['razon_social', 'empresa', 'nombre_empresa'];
const BADGE_KEYS = ['puesto', 'cargo', 'departamento', 'plan', 'estado', 'tipo', 'sector', 'tarifa'];
const SUB_KEYS = ['email', 'email_empleado', 'email_corporativo', 'email_contacto', 'telefono', 'web'];

function recordTitle(row) {
  const pick = (keys) => keys.map((k) => row[k]).find((v) => typeof v === 'string' && v);
  let name = pick(NAME_KEYS);
  if (!name && row.nombre) name = [row.nombre, row.apellidos].filter(Boolean).join(' ');
  if (!name) name = pick(COMPANY_KEYS);
  if (!name) {
    const base = isProfile() ? tableName().charAt(0).toUpperCase() + tableName().slice(1) : 'Registro';
    name = base + ' #' + (state.record + 1);
  }
  return { name: String(name), badge: pick(BADGE_KEYS), sub: pick(SUB_KEYS) };
}

function initials(name) {
  const parts = name.replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  return ((parts[0] || '?')[0] + (parts[1] ? parts[1][0] : '')).toUpperCase();
}
function hue(text) {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
}

// ---------- Resultado ----------

function fillBatchSelect() {
  const select = $('batch-select');
  const labels = isProfile()
    ? state.dataset.map((t) => t.name + ' (' + t.rows.length + ')')
    : Array.from({ length: state.opts.batches }, (_, i) => 'Lote ' + (i + 1) + ' de ' + state.opts.batches);
  if (Array.from(select.options, (op) => op.text).join('|') !== labels.join('|')) {
    select.replaceChildren(...labels.map((text, i) => new Option(text, String(i))));
  }
  select.value = String(state.current);
  select.disabled = labels.length < 2;
  document.querySelector('.datagen-batch').hidden = labels.length < 2;
}

const currentExporter = () => exporterById($('format').value);
const tableName = () => (isProfile() ? state.dataset[state.current].name : $('table').value.trim() || 'datos_qa');
const exportOptions = () => ({ columns: state.columns, table: tableName() });

function renderHero(rows) {
  const o = state.opts;
  const row = rows[state.record];
  const t = recordTitle(row);
  $('hero-title').textContent = t.name;
  $('hero-badge').textContent = t.badge || (isProfile() ? tableName() : state.plan.country.name);
  $('hero-badge').hidden = false;
  $('hero-sub').textContent = t.sub || '';
  $('avatar-initials').textContent = initials(t.name);
  $('avatar').style.setProperty('--avatar-hue', String(hue(t.name)));
  const where = isProfile() ? 'Tabla ' + tableName() : views() > 1 ? 'Lote ' + (state.current + 1) + ' de ' + views() : null;
  $('hero-meta').textContent = ['Registro ' + fmt(state.record + 1) + ' de ' + fmt(rows.length), where, 'Semilla ' + o.seed].filter(Boolean).join(' · ');
  $('rec-index').max = String(rows.length);
  $('rec-index').value = String(state.record + 1);
  $('rec-total').textContent = '/ ' + fmt(rows.length);
  $('rec-prev').disabled = state.record === 0;
  $('rec-next').disabled = state.record >= rows.length - 1;
  const crumb = isProfile()
    ? profiles.find((p) => p.id === o.profile).label
    : (activePreset() ? activePreset().dataset.label : 'Selección personalizada') + ' · ' + state.plan.country.name;
  $('crumb-current').textContent = crumb;
}

function copyButton(label, getText) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'copy-val';
  b.setAttribute('aria-label', 'Copiar ' + label);
  b.title = 'Copiar ' + label;
  b.innerHTML = ICON.copy;
  b.addEventListener('click', () => copyText(getText(), b, label + ' copiado.'));
  return b;
}

// Ficha: los campos del registro agrupados en tarjetas por categoría, en dos columnas equilibradas.
function renderRecord(rows) {
  const row = rows[state.record];
  const info = columnInfo();
  const groups = new Map();
  for (const col of state.columns) {
    const meta = info.get(col) || { cat: '_extra', label: col };
    if (!groups.has(meta.cat)) groups.set(meta.cat, []);
    groups.get(meta.cat).push({ col, label: meta.label });
  }
  const cards = [];
  for (const [catId, items] of groups) {
    const cat = categories.find((c) => c.id === catId);
    const title = cat ? cat.label : isProfile() ? 'Relaciones y calculados' : 'Otros datos';
    const card = document.createElement('section');
    card.className = 'card';
    const head = document.createElement('header');
    head.className = 'card-head';
    const h = document.createElement('h3');
    h.innerHTML = cat ? CATEGORY_ICONS[cat.id] || FALLBACK_ICON : ICON.extra;
    h.append(title);
    const obj = Object.fromEntries(items.map((i) => [i.col, row[i.col]]));
    const btn = copyButton(title, () => JSON.stringify(obj, null, 2));
    btn.className = 'icon-btn';
    head.append(h, btn);
    const dl = document.createElement('dl');
    dl.className = 'kv';
    for (const item of items) {
      const div = document.createElement('div');
      const dt = document.createElement('dt');
      dt.textContent = item.label;
      dt.title = item.col;
      const dd = document.createElement('dd');
      const val = document.createElement('span');
      val.className = 'val';
      val.textContent = show(row[item.col]);
      if (row[item.col] === null || row[item.col] === '') val.classList.add('is-empty');
      const text = String(row[item.col] ?? '');
      if (text.length > 24) div.className = 'wide';
      dd.append(val, copyButton(item.label, () => text));
      div.append(dt, dd);
      dl.append(div);
    }
    card.append(head, dl);
    cards.push({ card, weight: items.length + 2 });
  }
  if (isProfile()) cards.unshift(...relationCards(row));
  // Reparto en dos columnas: cada tarjeta va a la columna más corta.
  const cols = [document.createElement('div'), document.createElement('div')];
  const weight = [0, 0];
  cols.forEach((c) => (c.className = 'col'));
  for (const { card, weight: w } of cards) {
    const i = weight[0] <= weight[1] ? 0 : 1;
    cols[i].append(card);
    weight[i] += w;
  }
  $('record-cards').replaceChildren(...cols);
}


// Perfiles: tarjetas con el registro padre y los hijos del registro actual (clic para abrir su ficha).
function relationCards(row) {
  const tables = state.plan.tables;
  const me = tables[state.current];
  const out = [];
  const summary = (t, r) => {
    const cols = state.dataset[tables.indexOf(t)].columns.filter((c) => c !== t.foreignKey && c !== 'synthetic' && c !== 'edge_cases' && !/^(id|uuid)$/.test(c));
    return cols.slice(0, 3).map((c) => show(r[c])).join(' · ');
  };
  const card = (title, items, total) => {
    const section = document.createElement('section');
    section.className = 'card';
    const head = document.createElement('header');
    head.className = 'card-head';
    const h = document.createElement('h3');
    h.innerHTML = ICON.links;
    h.append(title);
    const n = document.createElement('span');
    n.className = 'tab-count';
    n.textContent = String(total);
    head.append(h, n);
    const list = document.createElement('div');
    list.className = 'rel-list';
    if (!items.length) {
      const p = document.createElement('p');
      p.className = 'hint';
      p.textContent = 'Sin registros relacionados.';
      list.append(p);
    }
    for (const { t, r, index } of items) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'rel-item';
      const main = document.createElement('span');
      main.textContent = summary(t, r);
      const sub = document.createElement('small');
      sub.textContent = t.name + ' · registro ' + (index + 1);
      b.append(main, sub);
      b.addEventListener('click', () => {
        state.current = tables.indexOf(t);
        state.record = index;
        state.page = 0;
        fillBatchSelect();
        render();
      });
      list.append(b);
    }
    if (total > items.length) {
      const more = document.createElement('p');
      more.className = 'hint';
      more.textContent = '… y ' + (total - items.length) + ' más (ver la pestaña Tabla).';
      list.append(more);
    }
    section.append(head, list);
    return { card: section, weight: Math.min(items.length, 8) + 3 };
  };
  if (me.parent) {
    const pt = tables.find((t) => t.name === me.parent);
    const rows = state.dataset[tables.indexOf(pt)].rows;
    const index = rows.findIndex((r) => r[me.references] === row[me.foreignKey]);
    if (index >= 0) out.push(card('Pertenece a ' + pt.name, [{ t: pt, r: rows[index], index }], 1));
  }
  for (const t of tables.filter((x) => x.parent === me.name)) {
    const rows = state.dataset[tables.indexOf(t)].rows;
    const kids = [];
    rows.forEach((r, index) => {
      if (r[t.foreignKey] === row[t.references]) kids.push({ t, r, index });
    });
    out.push(card(t.name.charAt(0).toUpperCase() + t.name.slice(1), kids.slice(0, 12), kids.length));
  }
  return out;
}

function sortedRows(rows) {
  const { col, dir } = state.sort;
  if (!col || !state.columns.includes(col)) return rows.map((r, i) => [r, i]);
  const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
  return rows.map((r, i) => [r, i]).sort(([a], [b]) => {
    const x = a[col];
    const y = b[col];
    if (x === null || x === '') return y === null || y === '' ? 0 : 1;
    if (y === null || y === '') return -1;
    return dir * (typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y)));
  });
}

function sortBy(col) {
  state.sort = state.sort.col === col ? { col, dir: -state.sort.dir } : { col, dir: 1 };
  state.page = 0;
  renderPreview(getBatch(state.current));
}

function pageButton(label, page, { current = false, aria } = {}) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'page-btn';
  b.textContent = label;
  if (aria) b.setAttribute('aria-label', aria);
  if (current) b.setAttribute('aria-current', 'page');
  if (page === null) b.disabled = true;
  else b.addEventListener('click', () => goToPage(page));
  return b;
}

function renderPager(total, size, pages) {
  const p = state.page;
  const host = $('pager');
  host.replaceChildren(
    pageButton('«', p > 0 ? 0 : null, { aria: 'Primera página' }),
    pageButton('‹', p > 0 ? p - 1 : null, { aria: 'Página anterior' }),
  );
  const from = Math.max(0, Math.min(p - 2, pages - 5));
  const to = Math.min(pages - 1, from + 4);
  for (let i = from; i <= to; i++) host.append(pageButton(String(i + 1), i === p ? null : i, { current: i === p, aria: 'Página ' + (i + 1) }));
  host.append(
    pageButton('›', p < pages - 1 ? p + 1 : null, { aria: 'Página siguiente' }),
    pageButton('»', p < pages - 1 ? pages - 1 : null, { aria: 'Última página' }),
  );
  const first = total ? p * size + 1 : 0;
  $('pager-info').textContent = fmt(first) + ' – ' + fmt(Math.min(total, (p + 1) * size)) + ' de ' + fmt(total) + ' registros';
  const select = $('page-select');
  if (select.options.length !== pages) select.replaceChildren(...Array.from({ length: pages }, (_, i) => new Option(String(i + 1), String(i))));
  select.value = String(p);
}

function goToPage(page) {
  state.page = page;
  renderPreview(getBatch(state.current));
}

function renderPreview(rows) {
  const size = Number($('preview-rows').value);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  state.page = Math.min(state.page, pages - 1);
  const visible = sortedRows(rows).slice(state.page * size, (state.page + 1) * size);
  const tr = document.createElement('tr');
  const corner = document.createElement('th');
  corner.scope = 'col';
  corner.className = 'row-actions';
  corner.innerHTML = '<span class="u-sr-only">Acciones</span>';
  tr.append(corner);
  for (const col of state.columns) {
    const th = document.createElement('th');
    th.scope = 'col';
    const active = state.sort.col === col;
    if (active) th.setAttribute('aria-sort', state.sort.dir === 1 ? 'ascending' : 'descending');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'sort-btn' + (active ? ' is-sorted' + (state.sort.dir === -1 ? ' is-desc' : '') : '');
    b.innerHTML = SORT_ICON;
    b.prepend(col);
    b.addEventListener('click', () => sortBy(col));
    th.append(b);
    tr.append(th);
  }
  $('preview').tHead.replaceChildren(tr);
  const frag = document.createDocumentFragment();
  for (const [row, index] of visible) {
    const r = document.createElement('tr');
    r.dataset.index = String(index);
    if (index === state.record) r.className = 'is-current';
    const actions = document.createElement('td');
    actions.className = 'row-actions';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'icon-btn sm';
    open.innerHTML = ICON.open;
    open.setAttribute('aria-label', 'Ver ficha del registro ' + (index + 1));
    open.title = 'Ver ficha';
    open.addEventListener('click', (e) => {
      e.stopPropagation();
      openRecord(index);
    });
    const cp = copyButton('registro ' + (index + 1), () => serializeRows([row]).text);
    cp.className = 'icon-btn sm';
    cp.addEventListener('click', (e) => e.stopPropagation());
    actions.append(open, cp);
    r.append(actions);
    for (const col of state.columns) {
      const td = document.createElement('td');
      td.textContent = show(row[col]);
      r.append(td);
    }
    r.addEventListener('click', () => openRecord(index));
    frag.append(r);
  }
  $('preview').tBodies[0].replaceChildren(frag);
  const unit = isProfile() ? 'de la tabla «' + tableName() + '»' : 'del lote';
  $('preview-count').textContent = 'Mostrando ' + fmt(visible.length) + ' de ' + fmt(rows.length) + ' registros ' + unit + '.';
  renderPager(rows.length, size, pages);
}

const kb = (data) => {
  const k = new Blob([data]).size / 1024;
  return (k < 10 ? k.toFixed(1) : Math.round(k)) + ' KB';
};

function renderOutput(rows) {
  const exp = currentExporter();
  const data = isProfile() ? serializeDataset(state.plan, state.dataset, exp) : exp.serialize(rows, exportOptions());
  if (typeof data !== 'string') {
    const what = isProfile() && !exp.dataset ? 'Con varias tablas, ' + exp.label + ' se descarga como ZIP con un fichero por tabla' : exp.label + ' es un formato binario';
    $('output').value = what + ': usa «Descargar». La ficha y la tabla muestran los datos.';
  } else {
    $('output').value = data.length > OUTPUT_LIMIT ? data.slice(0, OUTPUT_LIMIT) + '\n… (vista recortada: copiar y descargar incluyen todo)\n' : data;
  }
  $('tab-output').textContent = 'Salida · ' + exp.label;
  const size = kb(data);
  $('stats').textContent = exp.label + ' · ' + size + (isProfile() ? ' con todas las tablas' : ' en este lote');
  const o = state.opts;
  $('stat-size').textContent = size;
  $('stat-rows').textContent = fmt(totalRows());
  $('stat-batches').textContent = String(views());
  $('stat-fields').textContent = String(isProfile() ? state.columns.length : state.plan.fields.length);
  $('stat-validity').textContent = state.plan.country.level === 'full' ? VALIDITY_LABEL[o.validity] : 'Seguros (país básico)';
  $('stat-edge').textContent = o.edgeRate > 0 ? o.edgeRate + ' % · ' + $('edge-kind').selectedOptions[0].text.toLowerCase() : 'No';
}

function render() {
  if (!state.opts) return;
  state.columns = isProfile() ? state.dataset[state.current].columns : state.plan.columns;
  const rows = getBatch(state.current);
  state.record = Math.min(state.record, rows.length - 1);
  renderHero(rows);
  renderRecord(rows);
  renderPreview(rows);
  renderOutput(rows);
  setEnabled(true);
  $('rec-prev').disabled = state.record === 0;
  $('rec-next').disabled = state.record >= rows.length - 1;
}

function goTo(i) {
  if (!state.opts) return;
  state.current = Math.max(0, Math.min(views() - 1, i));
  state.page = 0;
  state.record = 0;
  $('batch-select').value = String(state.current);
  render();
}

function setRecord(i) {
  if (!state.opts) return;
  const rows = getBatch(state.current);
  state.record = Math.max(0, Math.min(rows.length - 1, i));
  renderHero(rows);
  renderRecord(rows);
  for (const tr of $('preview').tBodies[0].rows) tr.classList.toggle('is-current', Number(tr.dataset.index) === state.record);
}

function openRecord(i) {
  setRecord(i);
  $('tab-record').click();
  $('avatar').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// ---------- Copiar y descargar ----------

function flash(button, text) {
  const el = button.querySelector('.label');
  if (!el) {
    // botón de icono: cambia el icono a una marca durante un momento
    const original = button.dataset.icon || button.innerHTML;
    button.dataset.icon = original;
    button.innerHTML = ICON.check;
    button.classList.add('is-done');
    clearTimeout(button.flashTimer);
    button.flashTimer = setTimeout(() => {
      button.innerHTML = button.dataset.icon;
      button.classList.remove('is-done');
    }, 1400);
    return;
  }
  const original = el.dataset.text || el.textContent;
  el.dataset.text = original;
  el.textContent = text;
  clearTimeout(el.flashTimer);
  el.flashTimer = setTimeout(() => (el.textContent = el.dataset.text), 1600);
}

function download(name, data, mime) {
  const blob = data instanceof Blob ? data : new Blob([data], { type: typeof data === 'string' ? mime + ';charset=utf-8' : mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const needsBom = (exp) => exp.id === 'csv' || exp.id === 'tsv';
const withBom = (exp, data) => (needsBom(exp) && typeof data === 'string' ? BOM + data : data);
const baseName = () => 'mockdata_' + (state.opts.profile || state.plan.country.id);

// Texto de unas filas en el formato elegido; los formatos binarios se copian como JSON.
function serializeRows(rows) {
  const exp = currentExporter();
  const data = exp.serialize(rows, exportOptions());
  if (typeof data === 'string') return { text: data, label: exp.label };
  return { text: exporterById('json').serialize(rows, exportOptions()), label: 'JSON' };
}

async function copyText(text, button, okMessage) {
  try {
    await navigator.clipboard.writeText(text);
    flash(button, '¡Copiado!');
    say(okMessage);
  } catch {
    say('El navegador no permitió copiar. Selecciona el texto a mano.', 'error');
  }
}

function copyCurrent() {
  const rows = getBatch(state.current);
  const what = isProfile() ? 'Tabla «' + tableName() + '»' : 'Lote ' + (state.current + 1);
  copyText(currentExporter().serialize(rows, exportOptions()), $('copy'), what + ' copiado (' + fmt(rows.length) + ' registros).');
}

function copyRecord() {
  const { text, label } = serializeRows([getBatch(state.current)[state.record]]);
  copyText(text, $('rec-copy'), 'Registro ' + (state.record + 1) + ' copiado en ' + label + '.');
}

function downloadRecord() {
  const exp = currentExporter();
  const data = exp.serialize([getBatch(state.current)[state.record]], exportOptions());
  const suffix = (isProfile() ? tableName() + '_' : '') + 'registro-' + (state.record + 1);
  download(baseName() + '_' + suffix + '.' + exp.ext, withBom(exp, data), exp.mime);
  flash($('rec-download'), '¡Exportado!');
  say('Registro ' + (state.record + 1) + ' exportado en ' + exp.label + '.');
}

function downloadCurrent() {
  const exp = currentExporter();
  const data = exp.serialize(getBatch(state.current), exportOptions());
  const suffix = isProfile() ? tableName() : 'lote-' + (state.current + 1);
  download(baseName() + '_' + suffix + '.' + exp.ext, withBom(exp, data), exp.mime);
  flash($('download-batch'), '¡Descargado!');
  say('Descargado ' + (isProfile() ? 'la tabla «' + tableName() + '»' : 'el lote ' + (state.current + 1)) + ' en ' + exp.label + '.');
}

// La descarga completa se genera en un worker: misma configuración, mismos bytes que el CLI.
let worker = null;
let jobId = 0;
function downloadAll() {
  closeMenu();
  const exp = currentExporter();
  const info = isProfile() ? datasetFile(exp) : { ext: exp.ext, mime: exp.mime };
  const name = baseName() + (isProfile() ? '' : '_todos') + '.' + info.ext;
  const total = totalRows();
  const id = ++jobId;
  if (!worker) worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  $('download-all').disabled = true;
  say('Generando ' + fmt(total) + ' registros en segundo plano…', 'busy');
  worker.onmessage = ({ data }) => {
    if (data.id !== jobId) return;
    $('download-all').disabled = false;
    if (!data.ok) {
      say('No se pudo generar la descarga: ' + data.message, 'error');
      return;
    }
    download(name, new Blob(data.parts, { type: info.mime }));
    say('Descargados ' + fmt(total) + ' registros en ' + exp.label + (info.ext === 'zip' ? ' (ZIP con un fichero por tabla)' : '') + '.');
  };
  worker.postMessage({ id, config: state.config, bom: needsBom(exp) && !isProfile() });
}

function downloadConfig() {
  closeMenu();
  download(baseName() + '_config.json', JSON.stringify(state.config, null, 2) + '\n', 'application/json');
  say('Configuración descargada: node bin/mockdata.js --config ' + baseName() + '_config.json');
}

function copyLink(button) {
  closeMenu();
  copyText(location.href, button, 'Enlace copiado: reproduce esta configuración y estos datos.');
}

function closeMenu() {
  $('more-menu').hidden = true;
  $('more-btn').setAttribute('aria-expanded', 'false');
}
function toggleMenu() {
  const open = $('more-menu').hidden;
  $('more-menu').hidden = !open;
  $('more-btn').setAttribute('aria-expanded', String(open));
  if (open) $('more-menu').querySelector('button:not([hidden])').focus();
}

// ---------- Vistas, tema ----------

function showView(name, targetId) {
  for (const v of document.querySelectorAll('.view')) v.hidden = v.dataset.view !== name;
  for (const item of document.querySelectorAll('.nav-item[data-view]')) {
    item.classList.toggle('is-active', item.dataset.view === name && item.dataset.target === targetId);
  }
  document.querySelector('.shell').dataset.view = name;
  if (targetId) $(targetId).scrollIntoView({ block: 'start' });
  else window.scrollTo(0, 0);
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  $('theme-toggle').setAttribute('aria-label', theme === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro');
  $('theme-toggle').querySelector('.theme-text').textContent = theme === 'dark' ? 'Tema oscuro' : 'Tema claro';
}

// ---------- Eventos ----------

function bind() {
  const live = debounce(refresh, 180);
  form.addEventListener('submit', (e) => e.preventDefault());
  const local = new Set(['preview-rows', 'page-select', 'batch-select', 'field-search', 'rec-index']);
  form.addEventListener('input', (e) => {
    if (!local.has(e.target.id)) live();
  });
  $('field-search').addEventListener('input', filterFields);
  form.addEventListener('change', (e) => {
    if (local.has(e.target.id)) return;
    if (e.target.name === 'mode') {
      applyProfile(true);
      showView('generator');
    }
    if (e.target.id === 'country') applyCountry();
    if (e.target.id === 'profile') applyProfile(true);
    if (e.target.id === 'validity') updateValidityHelp();
    if (e.target.id === 'format') setEnabled(Boolean(state.opts));
    updateCounts();
    live();
  });
  $('seed-random').addEventListener('click', () => {
    $('seed').value = 'qa-' + Math.random().toString(36).slice(2, 8);
    refresh();
  });
  $('select-all').addEventListener('click', () => applySelection(checkboxes().map((c) => c.value)));
  $('select-none').addEventListener('click', () => applySelection([]));
  $('select-default').addEventListener('click', () => applySelection(checkboxes().filter((c) => c.dataset.default === '1').map((c) => c.value)));
  $('batch-select').addEventListener('change', (e) => goTo(Number(e.target.value)));
  $('preview-rows').addEventListener('change', () => {
    state.page = 0;
    if (state.opts) renderPreview(getBatch(state.current));
  });
  $('page-select').addEventListener('change', (e) => goToPage(Number(e.target.value)));
  $('rec-prev').addEventListener('click', () => setRecord(state.record - 1));
  $('rec-next').addEventListener('click', () => setRecord(state.record + 1));
  $('rec-index').addEventListener('change', (e) => setRecord(Number(e.target.value) - 1));
  $('rec-copy').addEventListener('click', copyRecord);
  $('rec-download').addEventListener('click', downloadRecord);
  $('copy').addEventListener('click', copyCurrent);
  $('download-batch').addEventListener('click', downloadCurrent);
  $('download-all').addEventListener('click', downloadAll);
  $('download-config').addEventListener('click', downloadConfig);
  $('copy-link').addEventListener('click', () => copyLink($('copy-link')));
  $('copy-link-2').addEventListener('click', () => copyLink($('copy-link-2')));
  $('more-btn').addEventListener('click', toggleMenu);
  document.addEventListener('click', (e) => {
    if (!e.target.closest('.more-wrap')) closeMenu();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('more-menu').hidden) {
      closeMenu();
      $('more-btn').focus();
      return;
    }
    // ← → recorren los registros en la ficha (fuera de los campos de texto)
    const typing = e.target.closest('input, select, textarea');
    if (!typing && $('tab-record').getAttribute('aria-selected') === 'true' && state.opts) {
      if (e.key === 'ArrowLeft') setRecord(state.record - 1);
      if (e.key === 'ArrowRight') setRecord(state.record + 1);
    }
  });
  for (const el of document.querySelectorAll('[data-view]:is(button)')) {
    el.addEventListener('click', () => showView(el.dataset.view, el.dataset.target));
  }
  $('theme-toggle').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light';
    applyTheme(next);
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      // sin almacenamiento: el cambio vale para esta visita
    }
  });
}

applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
fillSelects();
buildFieldGroups();
buildPresets();
applyCountry();
applyProfile(false);
readHash();
updateCounts();
bind();
refresh();
