// MockData · interfaz web. Diseño de la maqueta de la landing; los datos salen del motor real (src/core),
// así que la misma semilla da los mismos datos que el CLI.
import { countries, countryById } from '../locales/index.js';
import { categories, isAvailable } from '../domains/index.js';
import { presets } from '../profiles/presets.js';
import { profiles } from '../profiles/profiles.js';
import { exporters, exporterById } from '../exporters/index.js';
import { ConfigError, GenerationError, datasetFile, generateBatch, generateDataset, normalizeConfig } from '../core/config.js';

const $ = (id) => document.getElementById(id);
const MAX_BATCH = 10000;
const MAX_TOTAL = 1000000; // descarga completa (worker)
const MAX_PROFILE_ROOT = 2000; // los perfiles relacionales se generan enteros en la página
const OUTPUT_LIMIT = 200000; // caracteres que se pintan en el área de texto
const PAGE_SIZES = [25, 50, 100, 200]; // filas por página en la vista de tabla
const THEME_KEY = 'mockdata-theme';
const BOM = String.fromCharCode(0xfeff); // Excel lee bien los acentos en CSV/TSV

const ICON = {
  open: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H9"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
};

// ---------- utilidades ----------
const norm = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const strip = (label) => String(label).replace(/ \(.*\)$/, '');
// Quita el paréntesis final («ID (UUID)» → «ID») salvo que deje dos etiquetas iguales («Teléfono» y «Teléfono (E.164)»).
const SHORT_COUNT = new Map();
for (const cat of categories) for (const f of cat.fields) SHORT_COUNT.set(cat.id + strip(f.label), (SHORT_COUNT.get(cat.id + strip(f.label)) || 0) + 1);
const LABEL_CAT = new Map(categories.flatMap((cat) => cat.fields.map((f) => [f.label, cat.id])));
const short = (label) => (SHORT_COUNT.get(LABEL_CAT.get(label) + strip(label)) > 1 ? String(label) : strip(label));
const fmt = (n) => Number(n).toLocaleString('es');
const flagOf = (id) => String.fromCodePoint(...id.toUpperCase().split('').map((ch) => 0x1f1e6 + ch.charCodeAt(0) - 65));
const el = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...kids.filter((x) => x != null));
  return node;
};
const show = (v) => (v === null || v === undefined || v === '' ? '' : String(v));
const randomSeed = () => {
  const a = new Uint32Array(1);
  crypto.getRandomValues(a);
  return 'qa-' + a[0].toString(36);
};
const hue = (s) => {
  let h = 0;
  for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
};

// ---------- catálogo de campos ----------
const FIELDS = categories.flatMap((cat) => cat.fields.map((f) => ({ id: cat.id + '.' + f.key, cat, field: f, label: short(f.label) })));
const fieldById = new Map(FIELDS.map((f) => [f.id, f]));
const catLabel = new Map(categories.map((c) => [c.id, c.label]));
const country = () => countryById(state.country);
const available = (c = country()) => FIELDS.filter((f) => isAvailable(f.field, c));
const isDocField = (id) => id === 'persona.documento' || id.startsWith('documentos.');
const fieldTitle = (id, c = country()) => (id === 'persona.documento' ? c.docs[0].label : fieldById.get(id).label);

// Documentos por país: lo que hace de verdad el motor en cada uno.
const DOCS = [
  { c: 'es', id: 'documentos.dni', label: 'DNI', format: '8 dígitos + letra', control: 'Letra, módulo 23', safe: 'Letra de control errónea' },
  { c: 'es', id: 'documentos.nie', label: 'NIE', format: 'X, Y o Z + 7 dígitos + letra', control: 'Letra, módulo 23', safe: 'Letra de control errónea' },
  { c: 'us', id: 'documentos.ssn', label: 'SSN', format: 'AAA-GG-SSSS', control: 'Sin dígito de control', safe: 'Área 000, nunca asignada' },
  { c: 'gb', id: 'documentos.nino', label: 'NINO', format: '2 letras + 6 dígitos + A-D', control: 'Sin dígito; prefijos vetados', safe: 'Prefijo QQ, nunca asignado' },
  { c: 'gb', id: 'documentos.nhs', label: 'NHS number', format: '10 dígitos, 3-3-4', control: 'Módulo 11', safe: 'Rango 999, reservado para pruebas' },
  { c: 'mx', id: 'persona.documento', label: 'CURP', format: '18 caracteres', control: 'No se calcula', safe: 'Fecha 000000, imposible', always: true },
  { c: 'ar', id: 'persona.documento', label: 'DNI', format: '8 dígitos', control: 'Sin dígito de control', safe: 'Empieza por 0000', always: true },
  { c: 'co', id: 'persona.documento', label: 'Cédula', format: '10 dígitos', control: 'Sin dígito de control', safe: 'Empieza por 00', always: true },
  { c: 'cl', id: 'persona.documento', label: 'RUT', format: '00.000.000-0', control: 'Módulo 11 (no se calcula)', safe: 'Empieza por 0', always: true },
  { c: 'fr', id: 'persona.documento', label: 'N.º INSEE', format: '15 dígitos', control: 'Clave módulo 97 (no se calcula)', safe: 'Sexo 0, imposible', always: true },
  { c: 'de', id: 'persona.documento', label: 'Steuer-ID', format: '11 dígitos', control: 'No se calcula', safe: 'Empieza por 0, imposible', always: true },
  { c: 'br', id: 'persona.documento', label: 'CPF', format: '000.000.000-00', control: 'Dos dígitos, módulo 11', safe: 'Dígitos de control erróneos', always: true },
];

const VALIDITY_HELP = {
  safe: 'Formato correcto pero imposible: no pueden pertenecer a nadie.',
  valid: 'Dígito de control correcto: alguno podría coincidir con uno emitido.',
  invalid: 'Fallan a propósito, para probar validaciones.',
};

// ---------- estado ----------
const state = {
  country: 'es',
  quick: 'persona.documento',
  quickN: 0,
  quickValue: '',
  personN: 0,
  record: null, // { row, meta, source: { what, file, country, view, index } | null }
  recordFromTable: false,
  selected: new Set(),
  profile: null, // id de perfil relacional
  view: 0, // lote o tabla que se muestra
  mode: 'text',
  sort: { col: null, dir: 1 },
  page: 0,
  key: '',
  plan: null,
  config: null,
  cache: [],
  dataset: null,
  tab: 'dato',
};

// ---------- país: detección y diálogo ----------
const TZ_COUNTRY = {
  'Europe/Madrid': 'es', 'Atlantic/Canary': 'es', 'Africa/Ceuta': 'es',
  'America/Mexico_City': 'mx', 'America/Cancun': 'mx', 'America/Merida': 'mx', 'America/Monterrey': 'mx', 'America/Tijuana': 'mx', 'America/Chihuahua': 'mx', 'America/Hermosillo': 'mx', 'America/Mazatlan': 'mx',
  'America/Argentina/Buenos_Aires': 'ar', 'America/Buenos_Aires': 'ar', 'America/Argentina/Cordoba': 'ar', 'America/Argentina/Mendoza': 'ar',
  'America/Bogota': 'co', 'America/Santiago': 'cl', 'America/Punta_Arenas': 'cl',
  'America/Sao_Paulo': 'br', 'America/Manaus': 'br', 'America/Bahia': 'br', 'America/Fortaleza': 'br', 'America/Recife': 'br',
  'Europe/Paris': 'fr', 'Europe/Berlin': 'de', 'Europe/London': 'gb',
  'America/New_York': 'us', 'America/Chicago': 'us', 'America/Denver': 'us', 'America/Los_Angeles': 'us', 'America/Phoenix': 'us', 'America/Anchorage': 'us', 'Pacific/Honolulu': 'us',
};
const LANG_COUNTRY = { es: 'es', fr: 'fr', de: 'de', pt: 'br', en: 'us' };

function detectCountry() {
  const langs = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || ''];
  for (const l of langs) {
    try {
      const region = new Intl.Locale(l).region;
      if (region && countryById(region.toLowerCase())) return { code: region.toLowerCase(), source: 'idioma' };
    } catch { /* etiqueta mal formada */ }
  }
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (TZ_COUNTRY[tz]) return { code: TZ_COUNTRY[tz], source: 'zona horaria' };
  } catch { /* sin zona horaria */ }
  for (const l of langs) {
    const base = String(l).split('-')[0].toLowerCase();
    if (LANG_COUNTRY[base]) return { code: LANG_COUNTRY[base], source: 'idioma' };
  }
  return { code: 'es', source: 'default' };
}
const detected = detectCountry();

function setCountry(code, { keepFields = false } = {}) {
  const prev = country();
  state.country = code;
  $('country').value = code;
  // Los campos que no existen en el país nuevo se quitan; si no queda ninguno, los predeterminados.
  if (!keepFields) {
    const ok = new Set(available().map((f) => f.id));
    for (const id of [...state.selected]) if (!ok.has(id)) state.selected.delete(id);
    if (!state.selected.size) defaultFields();
  }
  if (!fieldById.has(state.quick) || !isAvailable(fieldById.get(state.quick).field, country())) state.quick = 'persona.documento';
  if (prev && prev.id !== code) {
    state.quickN = 0;
    state.personN = 0;
    state.record = null;
  }
  renderCountry();
}

function renderCountry() {
  const c = country();
  $('c-flag').textContent = flagOf(c.id);
  $('c-name').textContent = c.name;
}

function openCountry() {
  const grid = $('cd-grid');
  grid.replaceChildren();
  const d = countryById(detected.code);
  $('cd-note').textContent = detected.source === 'default'
    ? 'Tu navegador no indica un país, así que empezamos con ' + d.name + '.'
    : 'Detectado desde tu navegador (' + detected.source + '): ' + flagOf(d.id) + ' ' + d.name + '.';
  for (const c of countries) {
    const docs = DOCS.filter((x) => x.c === c.id).map((x) => x.label).join(' · ');
    const b = el('button', { type: 'button', class: 'country-opt', 'aria-pressed': String(c.id === state.country) },
      el('span', { class: 'flag', text: flagOf(c.id), 'aria-hidden': 'true' }),
      el('span', { class: 'ctext' }, el('strong', { text: c.name }), el('small', { text: docs + (c.level === 'full' ? '' : ' · nivel básico') })),
      c.id === detected.code && detected.source !== 'default' ? el('em', { class: 'tag', text: 'Tu navegador' }) : null);
    b.addEventListener('click', () => {
      setCountry(c.id);
      afterCountryChange();
      $('country-dialog').close();
      $('country-btn').focus();
    });
    grid.append(b);
  }
  $('country-dialog').showModal();
  const cur = grid.querySelector('[aria-pressed=true]');
  if (cur) cur.focus();
}

function afterCountryChange() {
  renderQuick();
  renderPerson();
  if (!state.profile) {
    renderChips();
    refresh();
  }
  renderDocs();
}

// ---------- generación puntual (dato y perfil del hero) ----------
const seedValue = () => $('seed').value.trim() || 'qa-demo';
const validity = () => $('generator').elements.validity.value;

function generateOne(ids, tag) {
  const plan = normalizeConfig({
    country: state.country, count: 1, seed: seedValue() + '·' + tag, fields: ids, marker: false, validity: validity(),
    age: readAge(),
  });
  const row = generateBatch(plan, 0)[0];
  return { plan, row };
}

function readAge() {
  const min = Number($('age-min').value);
  const max = Number($('age-max').value);
  const distribution = $('age-dist').value;
  return Number.isInteger(min) && Number.isInteger(max) && min >= 0 && max <= 120 && min <= max ? { min, max, distribution } : { min: 18, max: 85, distribution };
}

// ---------- pestaña Dato ----------
let copyLabel = 'Copiar';

function renderQuick() {
  const id = state.quick;
  let value = '';
  try {
    const { plan, row } = generateOne([id], 'dato·' + id + '·' + state.quickN);
    value = show(row[plan.columns[0]]);
  } catch (e) {
    value = '';
    $('q-status').textContent = e.message;
  }
  state.quickValue = value;
  const title = fieldTitle(id);
  $('q-label').textContent = id === 'persona.documento' ? 'Documento de identidad' : fieldById.get(id).cat.label + ' · ' + title;
  $('q-id').textContent = id;
  const v = $('q-value');
  v.textContent = value || '(vacío)';
  v.classList.toggle('empty', !value);
  v.classList.toggle('long', value.length > 24);
  copyLabel = 'Copiar ' + title;
  $('q-copy-text').textContent = copyLabel;
  $('q-copy-country').textContent = flagOf(state.country) + ' ' + country().name;
  $('q-copy').classList.remove('done');
  $('q-status').textContent = '';
  $('q-hint').textContent = 'Semilla «' + seedValue() + '» · n.º ' + (state.quickN + 1) + (isDocField(id) ? ' · documentos ' + { safe: 'seguros', valid: 'válidos', invalid: 'inválidos' }[validity()] : '');
  syncAdd();
}

function syncAdd() {
  const inTable = !state.profile && state.selected.has(state.quick);
  $('q-add').setAttribute('aria-pressed', String(inTable));
  $('q-add-text').textContent = inTable ? 'En la tabla' : 'A la tabla';
  $('q-add').title = inTable ? 'Quitar este campo de la tabla' : 'Añadir este campo a la tabla';
}

async function copyQuick() {
  const txt = $('q-copy-text');
  try {
    await navigator.clipboard.writeText(state.quickValue);
    txt.textContent = 'Copiado ✓';
    $('q-copy').classList.add('done');
    $('q-status').textContent = 'Copiado: ' + state.quickValue;
    setTimeout(() => {
      if (txt.textContent === 'Copiado ✓') {
        txt.textContent = copyLabel;
        $('q-copy').classList.remove('done');
      }
    }, 1600);
  } catch {
    const range = document.createRange();
    range.selectNodeContents($('q-value'));
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    $('q-status').textContent = 'Pulsa Ctrl+C para copiar.';
  }
}

function toggleQuickInTable() {
  const id = state.quick;
  if (state.profile) setProfile(null);
  if (state.selected.has(id)) state.selected.delete(id);
  else state.selected.add(id);
  renderChips();
  refresh();
  syncAdd();
  $('q-status').textContent = state.selected.has(id) ? 'Añadido a la tabla: ' + id : 'Quitado de la tabla: ' + id;
}

// ---------- buscador (combobox) ----------
let matches = [];
let active = -1;
const optId = (f) => 'opt-' + f.id.replace(/\./g, '-');

function suggestionPool() {
  const c = country();
  const docs = available(c).filter((f) => isDocField(f.id));
  const rest = available(c).filter((f) => !isDocField(f.id));
  return [...docs.map((f) => ({ ...f, group: 'Documentos de ' + c.name })), ...rest.map((f) => ({ ...f, group: f.cat.label }))];
}

function renderSuggestions() {
  const list = $('suggestions');
  const q = norm($('search').value.trim());
  const pool = suggestionPool();
  matches = pool.filter((f) => !q || norm(fieldTitle(f.id) + ' ' + f.field.label + ' ' + f.id + ' ' + f.cat.label + (isDocField(f.id) ? ' documento identidad id' : '')).includes(q));
  active = matches.length ? 0 : -1;
  list.replaceChildren();
  $('sugg-count').textContent = (q ? matches.length + ' de ' + pool.length : String(pool.length)) + ' campos';
  if (!matches.length) list.append(el('li', { class: 'none', role: 'presentation', text: 'Ningún campo coincide con «' + $('search').value.trim() + '»' }));
  let group = '';
  matches.forEach((f, i) => {
    if (f.group !== group) {
      group = f.group;
      list.append(el('li', { class: 'group', role: 'presentation', text: group }));
    }
    const li = el('li', { id: optId(f), class: 'opt', role: 'option', 'aria-selected': 'false' },
      el('span', {}, document.createTextNode(fieldTitle(f.id)), !state.profile && state.selected.has(f.id) ? el('span', { class: 'in-table', text: 'en la tabla' }) : null),
      el('small', { text: f.id }));
    li.addEventListener('mousedown', (ev) => ev.preventDefault());
    li.addEventListener('mousemove', () => {
      if (active !== i) {
        active = i;
        syncActive(false);
      }
    });
    li.addEventListener('click', () => choose(i));
    list.append(li);
  });
  list.scrollTop = 0;
  syncActive(false);
  updateMore();
}

function syncActive(scroll) {
  const opts = [...$('suggestions').querySelectorAll('[role=option]')];
  opts.forEach((li, i) => {
    li.setAttribute('aria-selected', i === active ? 'true' : 'false');
    if (i === active && scroll !== false) li.scrollIntoView({ block: 'nearest' });
  });
  if (active >= 0) $('search').setAttribute('aria-activedescendant', optId(matches[active]));
  else $('search').removeAttribute('aria-activedescendant');
}

function updateMore() {
  const list = $('suggestions');
  let n = 0;
  const edge = list.scrollTop + list.clientHeight;
  list.querySelectorAll('[role=option]').forEach((li) => {
    if (li.offsetTop + li.offsetHeight > edge + 2) n++;
  });
  $('sugg-more-n').textContent = n + ' más';
  $('sugg-more').hidden = n === 0;
}

function openList() {
  if (state.tab === 'perfil') return closeList();
  $('sugg').hidden = false;
  $('search').setAttribute('aria-expanded', 'true');
  renderSuggestions();
}
function closeList() {
  $('sugg').hidden = true;
  $('search').setAttribute('aria-expanded', 'false');
  $('search').removeAttribute('aria-activedescendant');
}

function choose(i) {
  const f = matches[i];
  if (!f) return;
  state.quick = f.id;
  state.quickN = 0;
  $('search').value = '';
  closeList();
  renderQuick();
  setTab('dato');
}

// ---------- pestañas Dato | Perfil ----------
const TABS = ['dato', 'perfil'];
const PLACEHOLDER = { dato: 'Busca un campo: dni, email, iban, sku...', perfil: 'Filtra el perfil: nombre, email, iban...' };

function setTab(name, focus) {
  state.tab = name;
  $('search').placeholder = PLACEHOLDER[name];
  $('search').value = '';
  closeList();
  for (const n of TABS) {
    const on = n === name;
    $('tab-' + n).setAttribute('aria-selected', String(on));
    $('tab-' + n).tabIndex = on ? 0 : -1;
    $('panel-' + n).hidden = !on;
  }
  filterProfile();
  if (focus) $('tab-' + name).focus();
}

// ---------- pestaña Perfil (una persona entera, o un registro de la tabla) ----------
let profileIndex = [];

function personRecord() {
  const ids = available().map((f) => f.id);
  const { plan, row } = generateOne(ids, 'perfil·' + state.personN);
  return { row, meta: metaOf(plan.fields), source: null };
}

// Etiqueta y categoría de cada columna a partir de los campos del plan.
function metaOf(fields) {
  const meta = new Map();
  for (const f of fields) {
    if (f.kind === 'gen' && f.id) meta.set(f.column, { cat: f.id.split('.')[0], label: short(f.field.label) });
    else meta.set(f.column, { cat: '_rel', label: f.column });
  }
  return meta;
}

function recordTitle(row, fallback) {
  if (row.nombre_completo) return String(row.nombre_completo);
  if (row.nombre && row.apellidos) return row.nombre + ' ' + row.apellidos;
  for (const k of ['razon_social', 'producto', 'plan']) if (row[k]) return String(row[k]);
  return fallback;
}
function initials(title) {
  const words = String(title).replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  return ((words[0] || '?')[0] + (words[1] ? words[1][0] : '')).toUpperCase();
}

function renderPerson() {
  if (state.recordFromTable && state.record) return renderRecord();
  try {
    state.record = personRecord();
  } catch (e) {
    $('p-status').textContent = e.message;
    return;
  }
  renderRecord();
}

function renderRecord() {
  const { row, meta, source } = state.record;
  const c = source ? countryById(source.country) || country() : country();
  const title = recordTitle(row, source ? source.what : 'Registro');
  const av = $('p-avatar');
  av.textContent = initials(title);
  av.style.background = 'hsl(' + hue(title) + ' 45% 40%)';
  $('p-title').textContent = title;
  const doc = row.documento ? ' · ' + (row.tipo_documento || c.docs[0].label) + ' ' + row.documento : '';
  $('p-sub').textContent = source
    ? source.what + ' · ' + flagOf(c.id) + ' ' + c.name + (row.email ? ' · ' + row.email : '')
    : 'Perfil ficticio · ' + flagOf(c.id) + ' ' + c.name + doc;
  $('p-from').hidden = !source;
  if (source) {
    $('p-from-text').textContent = 'Ficha de la tabla de abajo';
    const pos = source.view === state.view ? orderPos(source.index) : source.index;
    $('p-pos').textContent = (pos + 1) + ' / ' + fmt(source.total);
    $('p-prev').disabled = pos <= 0;
    $('p-next').disabled = pos >= source.total - 1;
  }
  $('p-again').setAttribute('aria-label', source ? 'Perfil suelto' : 'Otro perfil');
  $('p-again').dataset.tip = source ? 'Perfil suelto' : 'Otro perfil';
  $('p-status').textContent = 'Pulsa cualquier dato para copiarlo.';

  // Grupos por categoría, en el orden del catálogo; lo que no es un campo del catálogo va al final.
  const groups = new Map();
  for (const col of Object.keys(row)) {
    const m = meta.get(col) || { cat: '_rel', label: col };
    if (!groups.has(m.cat)) groups.set(m.cat, []);
    groups.get(m.cat).push({ col, label: m.label });
  }
  const order = [...categories.map((c2) => c2.id), '_rel'];
  const body = $('p-body');
  body.replaceChildren();
  profileIndex = [];
  const rel = source ? relationsBlock(row) : null;
  $('p-rel-host').replaceChildren(...(rel ? [rel] : []));
  for (const cat of order) {
    const items = groups.get(cat);
    if (!items) continue;
    const name = cat === '_rel' ? 'Relaciones y calculados' : catLabel.get(cat);
    const group = el('div', { class: 'p-group' });
    const copyGroup = el('button', { type: 'button', class: 'link-btn', text: 'Copiar' });
    copyGroup.addEventListener('click', () => {
      const obj = Object.fromEntries(items.map((it) => [it.col, row[it.col]]));
      copyText(JSON.stringify(obj, null, 2), copyGroup, name + ' copiado como JSON.', $('p-status'));
    });
    group.append(el('div', { class: 'p-group-head' }, el('h3', { text: name }), copyGroup));
    const entry = { group, rows: [] };
    for (const it of items) {
      const value = show(row[it.col]);
      const v = el('button', { type: 'button', class: 'p-v' + (value ? '' : ' blank'), title: 'Clic para copiar', text: value || '(vacío)' });
      v.addEventListener('click', async () => {
        if (await copyText(value, null, 'Copiado: ' + value, $('p-status'))) {
          v.classList.add('done');
          setTimeout(() => v.classList.remove('done'), 1100);
        }
      });
      const r = el('div', { class: 'p-row' }, el('span', { class: 'p-k', text: it.label }), v);
      entry.rows.push({ row: r, text: norm(it.label + ' ' + it.col + ' ' + name + ' ' + value) });
      group.append(r);
    }
    profileIndex.push(entry);
    body.append(group);
  }
  filterProfile();
}

function filterProfile() {
  if (!profileIndex.length) return;
  const q = state.tab === 'perfil' ? norm($('search').value.trim()) : '';
  let shown = 0;
  let total = 0;
  for (const g of profileIndex) {
    let any = false;
    for (const r of g.rows) {
      const ok = !q || r.text.includes(q);
      r.row.hidden = !ok;
      total++;
      if (ok) {
        any = true;
        shown++;
      }
    }
    g.group.hidden = !any;
  }
  $('p-empty').hidden = shown > 0;
  $('p-status').textContent = q ? shown + ' de ' + total + ' datos' : 'Pulsa cualquier dato para copiarlo.';
}

// Menú «Exportar»: todos los formatos; al elegir uno se descarga el registro en ese formato.
function buildExportMenu() {
  const menu = $('p-menu');
  const groups = [['Texto', exporters.filter((e) => !e.binary)], ['Binario', exporters.filter((e) => e.binary)]];
  for (const [title, list] of groups) {
    menu.append(el('p', { class: 'menu-title', role: 'presentation', text: title }));
    for (const e of list) {
      menu.append(el('button', { type: 'button', role: 'menuitem', class: 'menu-item', tabindex: '-1', 'data-format': e.id, onclick: () => { closeExportMenu(true); exportRecord(e.id); } },
        el('span', { text: e.label }), el('small', { text: '.' + e.ext })));
    }
  }
  menu.addEventListener('keydown', (ev) => {
    const items = [...menu.querySelectorAll('[role=menuitem]')];
    const i = items.indexOf(document.activeElement);
    const go = { ArrowDown: (i + 1) % items.length, ArrowUp: (i - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[ev.key];
    if (go !== undefined) {
      ev.preventDefault();
      items[go].focus();
    } else if (ev.key === 'Escape' || ev.key === 'Tab') {
      if (ev.key === 'Escape') ev.preventDefault();
      closeExportMenu(ev.key === 'Escape');
    }
  });
}
function openExportMenu() {
  $('p-menu').hidden = false;
  $('p-download').setAttribute('aria-expanded', 'true');
  const cur = $('p-menu').querySelector('[data-format="' + $('format').value + '"]') || $('p-menu').querySelector('[role=menuitem]');
  cur.focus();
}
function closeExportMenu(focusButton) {
  if ($('p-menu').hidden) return;
  $('p-menu').hidden = true;
  $('p-download').setAttribute('aria-expanded', 'false');
  if (focusButton) $('p-download').focus();
}

function exportRecord(format) {
  const { row, source } = state.record;
  const exp = exporterById(format);
  const columns = Object.keys(row);
  const data = exp.serialize([row], { columns, table: tableName() });
  const name = 'mockdata_' + (source ? source.file : state.country + '_perfil-' + (state.personN + 1)) + '.' + exp.ext;
  download(name, withBom(exp, data), exp.mime);
  flashBtn($('p-download'));
  $('p-status').textContent = 'Registro exportado en ' + exp.label + ' (' + name + ').';
}

function openRowInProfile(rowIndex, { scroll = true } = {}) {
  const rows = currentRows();
  if (rowIndex < 0 || rowIndex >= rows.length) return;
  const row = rows[rowIndex];
  const isDs = Boolean(state.profile);
  const t = isDs ? state.plan.tables[state.view] : null;
  const meta = metaOf(isDs ? t.fields : state.plan.fields);
  const what = isDs ? 'Fila ' + (rowIndex + 1) + ' de «' + t.name + '»' : 'Fila ' + (rowIndex + 1) + (batches() > 1 ? ' del lote ' + (state.view + 1) : '');
  const file = (isDs ? state.profile + '_' + t.name : state.country) + '_fila-' + (rowIndex + 1);
  state.record = { row, meta, source: { what, file, country: planCountry().id, view: state.view, index: rowIndex, total: rows.length } };
  state.recordFromTable = true;
  if (state.tab !== 'perfil') setTab('perfil');
  renderRecord();
  if (state.mode === 'table') renderOutput(); // resalta la fila abierta
  if (scroll) $('panel-perfil').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function stepRecord(delta) {
  const s = state.record && state.record.source;
  if (!state.recordFromTable || !s) return;
  if (s.view !== state.view) {
    state.view = s.view;
    fillViewSelect();
    if (state.profile) renderChips();
  }
  // Se avanza en el orden que se ve en la tabla (si está ordenada por una columna, en ese orden).
  const order = sortedRows(currentRows(), currentColumns()).map((p) => p[1]);
  const pos = order.indexOf(s.index) + delta;
  if (pos < 0 || pos >= order.length) return;
  state.page = Math.floor(pos / Number($('page-size').value));
  openRowInProfile(order[pos], { scroll: false });
}
const orderPos = (index) => (state.sort.col ? sortedRows(currentRows(), currentColumns()).findIndex((p) => p[1] === index) : index);

// Registro padre e hijos de una fila de un perfil relacional.
function relationsBlock(row) {
  if (!state.dataset || !state.record.source) return null;
  const tables = state.plan.tables;
  const me = tables[state.record.source.view];
  const summary = (t, r) => {
    const cols = t.columns.filter((c) => c !== t.foreignKey && c !== 'synthetic' && c !== 'edge_cases' && !/^(id|uuid)$/.test(c));
    return cols.slice(0, 3).map((c) => show(r[c])).filter(Boolean).join(' · ') || t.name;
  };
  const groups = [];
  if (me.parent) {
    const pi = tables.findIndex((t) => t.name === me.parent);
    const rows = state.dataset[pi].rows;
    const index = rows.findIndex((r) => r[me.references] === row[me.foreignKey]);
    if (index >= 0) groups.push({ title: 'Pertenece a «' + me.parent + '»', items: [{ ti: pi, r: rows[index], index }], total: 1 });
  }
  tables.forEach((t, ti) => {
    if (t.parent !== me.name) return;
    const kids = [];
    state.dataset[ti].rows.forEach((r, index) => {
      if (r[t.foreignKey] === row[t.references]) kids.push({ ti, r, index });
    });
    groups.push({ title: '«' + t.name + '» de este registro', items: kids.slice(0, 12), total: kids.length });
  });
  if (!groups.length) return null;
  const box = el('div', { class: 'p-rel' });
  for (const g of groups) {
    const list = el('div', { class: 'rel-list' });
    if (!g.items.length) list.append(el('p', { class: 'rel-none', text: 'Sin registros relacionados.' }));
    for (const it of g.items) {
      const t = tables[it.ti];
      list.append(el('button', {
        type: 'button', class: 'rel-item', title: 'Abrir la ficha',
        onclick: () => {
          state.view = it.ti;
          fillViewSelect();
          renderChips();
          renderOutput();
          openRowInProfile(it.index, { scroll: false });
        },
      }, el('span', { text: summary(t, it.r) }), el('small', { text: t.name + ' · fila ' + (it.index + 1) })));
    }
    if (g.total > g.items.length) list.append(el('p', { class: 'rel-none', text: '… y ' + (g.total - g.items.length) + ' más en la tabla «' + tables[g.items[0].ti].name + '».' }));
    box.append(el('div', { class: 'p-rel-group' }, el('h3', {}, document.createTextNode(g.title + ' '), el('small', { text: '(' + g.total + ')' })), list));
  }
  return box;
}

// ---------- constructor de tablas ----------
function defaultFields() {
  state.selected = new Set(available().filter((f) => f.field.default).map((f) => f.id));
}

const presetIds = (p) => p.fields.map((s) => (typeof s === 'string' ? s : s.id));

function buildPills() {
  const box = $('preset-pills');
  for (const p of presets) {
    box.append(el('button', { type: 'button', class: 'pill', 'data-preset': p.id, 'aria-pressed': 'false', text: p.label, onclick: () => applyPreset(p) }));
  }
  const pbox = $('profile-pills');
  for (const p of profiles) {
    pbox.append(el('button', { type: 'button', class: 'pill', 'data-profile': p.id, 'aria-pressed': 'false', title: p.description || '', text: p.label, onclick: () => setProfile(state.profile === p.id ? null : p.id) }));
  }
}

function applyPreset(p) {
  if (state.profile) setProfile(null, false);
  const ok = new Set(available().map((f) => f.id));
  state.selected = new Set(presetIds(p).filter((id) => ok.has(id)));
  renderChips();
  refresh();
  syncAdd();
}

function setProfile(id, doRefresh = true) {
  state.profile = id;
  state.view = 0;
  const p = profiles.find((x) => x.id === id);
  if (p && p.config.country) {
    $('country').value = p.config.country;
    const root = p.config.tables.find((t) => !t.parent);
    $('count').value = String(Math.min(root.count || 25, MAX_PROFILE_ROOT));
  } else {
    $('country').value = state.country;
  }
  $('country').disabled = Boolean(p);
  $('country-help').hidden = !p;
  if (p) $('country-help').textContent = 'El perfil fija el país. ' + (p.description || '');
  $('batches-field').hidden = Boolean(p);
  $('count').max = String(p ? MAX_PROFILE_ROOT : MAX_BATCH);
  if (doRefresh) {
    renderChips();
    refresh();
    syncAdd();
  }
}

function syncPills() {
  const sel = [...state.selected].sort().join(',');
  document.querySelectorAll('[data-preset]').forEach((b) => {
    const p = presets.find((x) => x.id === b.dataset.preset);
    const ok = new Set(available().map((f) => f.id));
    const ids = presetIds(p).filter((x) => ok.has(x)).sort().join(',');
    b.setAttribute('aria-pressed', String(!state.profile && ids === sel));
  });
  document.querySelectorAll('[data-profile]').forEach((b) => b.setAttribute('aria-pressed', String(state.profile === b.dataset.profile)));
}

function renderChips() {
  const box = $('fields');
  box.replaceChildren();
  syncPills();
  if (state.profile) {
    $('fields-legend').firstChild.textContent = 'Tablas del perfil ';
    if (!state.dataset) {
      $('field-count').textContent = '';
      return;
    }
    $('field-count').textContent = '(' + state.dataset.length + ')';
    state.dataset.forEach((t, i) => {
      const meta = state.plan.tables[i];
      const b = el('button', { type: 'button', class: 'chip table-chip', 'aria-pressed': String(i === state.view) },
        el('small', { text: meta.parent ? 'hija de ' + meta.parent : 'principal' }),
        document.createTextNode(t.name + ' · ' + fmt(t.rows.length)));
      b.addEventListener('click', () => {
        state.view = i;
        state.page = 0;
        state.sort = { col: null, dir: 1 };
        renderChips();
        renderOutput();
      });
      box.append(b);
    });
    return;
  }
  $('fields-legend').firstChild.textContent = 'Campos elegidos ';
  const chosen = FIELDS.filter((f) => state.selected.has(f.id));
  $('field-count').textContent = '(' + chosen.length + ')';
  if (!chosen.length) box.append(el('span', { class: 'empty', text: 'Aún no hay campos. Añade uno o carga una plantilla.' }));
  for (const f of chosen) {
    const b = el('button', { type: 'button', class: 'chip', 'aria-label': 'Quitar ' + f.id, title: f.id },
      el('small', { text: f.cat.label }), document.createTextNode(fieldTitle(f.id) + ' ×'));
    b.addEventListener('click', () => {
      state.selected.delete(f.id);
      renderChips();
      refresh();
      syncAdd();
    });
    box.append(b);
  }
  box.append(el('button', { type: 'button', class: 'chip add', text: '+ Añadir campos', onclick: openPicker }));
}

// Selector de campos (diálogo)
function openPicker() {
  const groups = $('fd-groups');
  groups.replaceChildren();
  const c = country();
  $('fd-note').textContent = available(c).length + ' campos disponibles para ' + flagOf(c.id) + ' ' + c.name + '. Los cambios se aplican al momento.';
  for (const cat of categories) {
    const fields = available(c).filter((f) => f.cat === cat);
    if (!fields.length) continue;
    const toggle = el('button', { type: 'button', class: 'link-btn', text: 'Todos' });
    const g = el('div', { class: 'picker-group' }, el('h3', {}, document.createTextNode(cat.label), toggle));
    for (const f of fields) {
      const cb = el('input', { type: 'checkbox', value: f.id });
      cb.checked = state.selected.has(f.id);
      cb.addEventListener('change', () => {
        if (cb.checked) state.selected.add(f.id);
        else state.selected.delete(f.id);
        pickerChanged();
      });
      g.append(el('label', { class: 'check', 'data-text': norm(fieldTitle(f.id) + ' ' + f.id + ' ' + cat.label) }, cb, el('span', {}, document.createTextNode(fieldTitle(f.id) + ' '), el('small', { text: f.field.key }))));
    }
    toggle.addEventListener('click', () => {
      const boxes = [...g.querySelectorAll('input')].filter((x) => !x.closest('label').hidden);
      const on = boxes.some((x) => !x.checked);
      for (const x of boxes) {
        x.checked = on;
        if (on) state.selected.add(x.value);
        else state.selected.delete(x.value);
      }
      pickerChanged();
    });
    groups.append(g);
  }
  $('fd-search').value = '';
  $('fields-dialog').showModal();
  $('fd-search').focus();
}
function filterPicker() {
  const q = norm($('fd-search').value.trim());
  $('fd-groups').querySelectorAll('.picker-group').forEach((g) => {
    let any = false;
    g.querySelectorAll('label').forEach((l) => {
      const ok = !q || l.dataset.text.includes(q);
      l.hidden = !ok;
      any ||= ok;
    });
    g.hidden = !any;
  });
}
function pickerAll(on) {
  $('fd-groups').querySelectorAll('label:not([hidden]) input').forEach((x) => {
    x.checked = on;
    if (on) state.selected.add(x.value);
    else state.selected.delete(x.value);
  });
  pickerChanged();
}
let pickerTimer = 0;
function pickerChanged() {
  renderChips();
  syncAdd();
  clearTimeout(pickerTimer);
  pickerTimer = setTimeout(refresh, 120);
}

// ---------- opciones, configuración y enlace ----------
const tableName = () => {
  const t = $('table').value.trim();
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(t) ? t : 'datos_qa';
};
const batches = () => (state.profile ? 1 : Number($('batches').value) || 1);
const intIn = (id, min, max) => {
  const v = Number($(id).value);
  return Number.isInteger(v) && v >= min && v <= max ? v : null;
};

function readConfig() {
  const errors = [];
  const count = intIn('count', 1, state.profile ? MAX_PROFILE_ROOT : MAX_BATCH);
  if (count === null) errors.push(state.profile ? 'Las filas de la tabla principal van de 1 a ' + fmt(MAX_PROFILE_ROOT) + ' en la web.' : 'Las filas por lote van de 1 a ' + fmt(MAX_BATCH) + '.');
  const nb = state.profile ? 1 : intIn('batches', 1, 100);
  if (nb === null) errors.push('Los lotes van de 1 a 100.');
  if (count && nb && count * nb > MAX_TOTAL) errors.push('El total supera ' + fmt(MAX_TOTAL) + ' registros.');
  const edge = intIn('edge', 0, 100);
  const blank = intIn('blank', 0, 100);
  if (edge === null || blank === null) errors.push('Los porcentajes van de 0 a 100.');
  const amin = intIn('age-min', 0, 120);
  const amax = intIn('age-max', 0, 120);
  if (amin === null || amax === null || amin > amax) errors.push('Revisa la edad mínima y máxima.');
  if (!state.profile && !state.selected.size) errors.push('Elige al menos un campo, o carga una plantilla o un perfil.');
  if (errors.length) return { errors };
  const common = {
    seed: seedValue(), validity: validity(), blankRate: blank, edgeRate: edge, edgeKind: $('edge-kind').value,
    marker: $('marker').checked, age: { min: amin, max: amax, distribution: $('age-dist').value }, format: $('format').value, table: tableName(),
  };
  if (state.profile) return { config: { ...common, profile: state.profile, count } };
  const fields = FIELDS.filter((f) => state.selected.has(f.id)).map((f) => f.id);
  return { config: { ...common, country: state.country, count, batches: nb, fields } };
}

function writeHash(cfg) {
  const p = new URLSearchParams({ s: cfg.seed, n: cfg.count, f: cfg.format, v: cfg.validity });
  if (cfg.profile) p.set('p', cfg.profile);
  else {
    p.set('c', cfg.country);
    p.set('k', cfg.fields.join(','));
    if (cfg.batches > 1) p.set('b', cfg.batches);
  }
  if (cfg.format === 'sql' && cfg.table !== 'datos_qa') p.set('t', cfg.table);
  if (cfg.edgeRate) p.set('x', cfg.edgeRate + ':' + cfg.edgeKind);
  if (cfg.blankRate) p.set('e', cfg.blankRate);
  if (!cfg.marker) p.set('m', '0');
  if (cfg.age.min !== 18 || cfg.age.max !== 85 || cfg.age.distribution !== 'uniform') p.set('a', cfg.age.min + '-' + cfg.age.max + '-' + cfg.age.distribution);
  history.replaceState(null, '', '#' + p.toString());
}

function readHash() {
  const p = new URLSearchParams(location.hash.slice(1));
  if (!p.has('k') && !p.has('p')) return false;
  const set = (id, v) => {
    if (v !== null) $(id).value = v;
  };
  set('seed', p.get('s'));
  set('count', p.get('n'));
  set('batches', p.get('b'));
  set('table', p.get('t'));
  set('blank', p.get('e'));
  if (exporters.some((e) => e.id === p.get('f'))) $('format').value = p.get('f');
  if (['safe', 'valid', 'invalid'].includes(p.get('v'))) $('generator').elements.validity.value = p.get('v');
  const x = /^(\d+):(\w+)$/.exec(p.get('x') || '');
  if (x) {
    $('edge').value = x[1];
    $('edge-kind').value = x[2];
  }
  const a = /^(\d+)-(\d+)(?:-(uniform|normal|skewed))?$/.exec(p.get('a') || '');
  if (a) {
    $('age-min').value = a[1];
    $('age-max').value = a[2];
    if (a[3]) $('age-dist').value = a[3];
  }
  if (p.get('m') === '0') $('marker').checked = false;
  if (countryById(p.get('c'))) state.country = p.get('c');
  if (p.has('k')) {
    const ok = new Set(available().map((f) => f.id));
    state.selected = new Set(p.get('k').split(',').filter((id) => ok.has(id)));
  }
  if (profiles.some((x2) => x2.id === p.get('p'))) {
    const count = $('count').value;
    setProfile(p.get('p'), false);
    $('count').value = count;
  }
  return true;
}

// ---------- generar y pintar la salida ----------
function setStatus(msg, error = false) {
  $('status').textContent = msg;
  $('status').classList.toggle('error', error);
}

function clearOutput(message) {
  state.key = '';
  state.plan = null;
  state.config = null;
  state.dataset = null;
  state.cache = [];
  $('output').value = '';
  $('out-table').querySelector('thead').replaceChildren();
  $('out-table').querySelector('tbody').replaceChildren();
  $('out-note').hidden = true;
  $('batch-wrap').hidden = true;
  $('download-all').hidden = true;
  for (const id of ['copy', 'download', 'download-config', 'copy-link']) $(id).disabled = true;
  setStatus(message, true);
  if (state.profile) renderChips();
}

function refresh() {
  const { config, errors } = readConfig();
  $('table-field').hidden = $('format').value !== 'sql';
  if (errors) return clearOutput(errors.join(' '));
  let plan;
  try {
    plan = normalizeConfig(config);
  } catch (e) {
    if (!(e instanceof ConfigError)) throw e;
    return clearOutput(e.errors.join(' '));
  }
  const { format, table, ...rest } = config; // el formato y la tabla SQL no cambian los datos
  const key = JSON.stringify(rest);
  if (key !== state.key) {
    state.cache = [];
    try {
      state.dataset = plan.mode === 'dataset' ? generateDataset(plan) : null;
    } catch (e) {
      if (!(e instanceof GenerationError)) throw e;
      return clearOutput(e.message);
    }
    state.key = key;
    state.page = 0;
    if (state.recordFromTable) {
      state.recordFromTable = false;
      renderPerson();
    }
  }
  state.plan = plan;
  state.config = config;
  state.view = Math.min(state.view, views() - 1);
  for (const id of ['copy', 'download', 'download-config', 'copy-link']) $(id).disabled = false;
  fillViewSelect();
  if (state.profile) renderChips();
  renderOutput();
  writeHash(config);
}

const views = () => (state.dataset ? state.dataset.length : batches());
// País de los datos de la tabla: el del perfil relacional, o el elegido.
const planCountry = () => countryById(state.profile ? profiles.find((p) => p.id === state.profile).config.country : state.country) || country();
const currentExporter = () => exporterById($('format').value);
const needsBom = (exp) => exp.id === 'csv' || exp.id === 'tsv';
const withBom = (exp, data) => (needsBom(exp) && typeof data === 'string' ? BOM + data : data);
const totalRows = () => (state.dataset ? state.dataset.reduce((a, t) => a + t.rows.length, 0) : state.config.count * batches());

function currentRows() {
  if (state.dataset) return state.dataset[state.view].rows;
  if (!state.cache[state.view]) state.cache[state.view] = generateBatch(state.plan, state.view);
  return state.cache[state.view];
}
function currentColumns() {
  return state.dataset ? state.plan.tables[state.view].columns : state.plan.columns;
}
const exportOptions = () => ({ columns: currentColumns(), table: state.dataset ? state.plan.tables[state.view].name : tableName() });
const baseName = () => 'mockdata_' + (state.profile || state.country) + '_' + seedValue().replace(/[^\w-]+/g, '-');
const viewSuffix = () => (state.dataset ? state.plan.tables[state.view].name : batches() > 1 ? 'lote-' + (state.view + 1) : '');

function fillViewSelect() {
  const sel = $('batch-select');
  const n = views();
  $('batch-wrap').hidden = n < 2 || Boolean(state.dataset);
  $('batch-label').textContent = 'Lote';
  if (!state.dataset && n > 1) {
    sel.replaceChildren(...Array.from({ length: n }, (_, i) => el('option', { value: String(i), text: (i + 1) + ' de ' + n })));
    sel.value = String(state.view);
  }
  const all = $('download-all');
  all.hidden = n < 2;
  all.textContent = state.dataset ? 'Descargar todo (ZIP)' : 'Descargar los ' + n + ' lotes';
}

function renderOutput() {
  const exp = currentExporter();
  const rows = currentRows();
  const cols = currentColumns();
  const suffix = viewSuffix();
  $('filename').textContent = baseName().replace(/^mockdata_/, '') + (suffix ? '_' + suffix : '') + '.' + exp.ext;
  const where = state.dataset ? 'tabla «' + state.plan.tables[state.view].name + '»' : batches() > 1 ? 'lote ' + (state.view + 1) + ' de ' + batches() : '';
  const c = planCountry();
  setStatus(fmt(rows.length) + ' filas · ' + cols.length + ' columnas · ' + flagOf(c.id) + ' ' + c.name + (where ? ' · ' + where : '') + (state.dataset ? ' · ' + fmt(totalRows()) + ' en total' : ''));
  const notes = [];
  if (state.mode === 'text') {
    let text;
    if (exp.binary) {
      text = exporterById('json').serialize(rows, exportOptions());
      notes.push(exp.label + ' es binario: aquí ves JSON y «Copiar» copia JSON; «Descargar» guarda el ' + exp.label + '.');
    } else text = exp.serialize(rows, exportOptions());
    if (text.length > OUTPUT_LIMIT) {
      notes.push('Mostrando los primeros ' + fmt(OUTPUT_LIMIT) + ' de ' + fmt(text.length) + ' caracteres. «Copiar» y «Descargar» incluyen todo.');
      text = text.slice(0, OUTPUT_LIMIT) + '\n…';
    }
    $('output').value = text;
  } else renderTable(rows, cols);
  $('pager-bar').hidden = state.mode !== 'table';
  renderSummary(exp, rows);
  $('output').hidden = state.mode !== 'text';
  $('out-table').hidden = state.mode !== 'table';
  $('out-note').hidden = !notes.length;
  $('out-note').textContent = notes.join(' ');
  $('copy').textContent = exp.binary ? 'Copiar JSON' : 'Copiar';
  const out = $('out');
  out.classList.remove('flash');
  void out.offsetWidth;
  out.classList.add('flash');
}

const SORT_ICON = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 9 4-4 4 4M8 15l4 4 4-4"/></svg>';

// Orden estable que conserva el índice original de cada fila (para la ficha, copiar y descargar).
function sortedRows(rows, cols) {
  const { col, dir } = state.sort;
  const pairs = rows.map((r, i) => [r, i]);
  if (!col || !cols.includes(col)) return pairs;
  const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
  return pairs.sort(([a], [b]) => {
    const x = a[col];
    const y = b[col];
    if (x === null || x === undefined || x === '') return y === null || y === undefined || y === '' ? 0 : 1;
    if (y === null || y === undefined || y === '') return -1;
    return dir * (typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y)));
  });
}

function sortBy(col) {
  state.sort = state.sort.col === col ? (state.sort.dir === 1 ? { col, dir: -1 } : { col: null, dir: 1 }) : { col, dir: 1 };
  state.page = 0;
  renderOutput();
}

function goToPage(p) {
  state.page = p;
  renderOutput();
}

function renderPager(total, size, pages) {
  const p = state.page;
  const btn = (label, page, aria, current = false) => el('button', {
    type: 'button', class: 'page-btn', text: label, 'aria-label': aria, 'aria-current': current ? 'page' : false, disabled: page === null,
    onclick: page === null ? null : () => goToPage(page),
  });
  const host = $('pager');
  host.replaceChildren(btn('«', p > 0 ? 0 : null, 'Primera página'), btn('‹', p > 0 ? p - 1 : null, 'Página anterior'));
  const from = Math.max(0, Math.min(p - 2, pages - 5));
  const to = Math.min(pages - 1, from + 4);
  for (let i = from; i <= to; i++) host.append(btn(String(i + 1), i === p ? null : i, 'Página ' + (i + 1), i === p));
  host.append(btn('›', p < pages - 1 ? p + 1 : null, 'Página siguiente'), btn('»', p < pages - 1 ? pages - 1 : null, 'Última página'));
  $('pager-info').textContent = (total ? fmt(p * size + 1) : '0') + '–' + fmt(Math.min(total, (p + 1) * size)) + ' de ' + fmt(total);
}

function renderTable(rows, cols) {
  const table = $('out-table').querySelector('table');
  const size = Number($('page-size').value);
  const pages = Math.max(1, Math.ceil(rows.length / size));
  state.page = Math.min(state.page, pages - 1);
  const head = cols.map((c) => {
    const active = state.sort.col === c;
    return el('th', { scope: 'col', 'aria-sort': active ? (state.sort.dir === 1 ? 'ascending' : 'descending') : false },
      el('button', { type: 'button', class: 'sort-btn' + (active ? ' on' + (state.sort.dir === -1 ? ' desc' : '') : ''), title: 'Ordenar por ' + c, html: SORT_ICON, onclick: () => sortBy(c) }));
  });
  head.forEach((th, i) => th.firstChild.prepend(cols[i]));
  table.tHead.replaceChildren(el('tr', {}, el('th', { class: 'row-acts' }, el('span', { class: 'visually-hidden', text: 'Acciones' })), el('th', { text: '#' }), ...head));
  const body = document.createDocumentFragment();
  const open = state.recordFromTable && state.record.source && state.record.source.view === state.view ? state.record.source.index : -1;
  for (const [row, i] of sortedRows(rows, cols).slice(state.page * size, (state.page + 1) * size)) {
    const acts = el('td', { class: 'row-acts' },
      el('button', { type: 'button', class: 'row-btn', title: 'Ver la ficha de esta fila', 'aria-label': 'Ver la ficha de la fila ' + (i + 1), html: ICON.open, onclick: () => openRowInProfile(i) }),
      el('button', { type: 'button', class: 'row-btn', title: 'Copiar esta fila', 'aria-label': 'Copiar la fila ' + (i + 1), html: ICON.copy, onclick: (ev) => copyRow(i, ev.currentTarget) }),
      el('button', { type: 'button', class: 'row-btn', title: 'Descargar esta fila', 'aria-label': 'Descargar la fila ' + (i + 1), html: ICON.down, onclick: (ev) => downloadRow(i, ev.currentTarget) }));
    const tr = el('tr', { class: i === open ? 'current' : false, title: 'Pulsa para ver la ficha' }, acts, el('td', { class: 'n', text: String(i + 1) }), ...cols.map((c) => el('td', { text: show(row[c]) })));
    tr.addEventListener('click', (ev) => {
      if (!ev.target.closest('button')) openRowInProfile(i);
    });
    body.append(tr);
  }
  table.tBodies[0].replaceChildren(body);
  renderPager(rows.length, size, pages);
}

const VALIDITY_LABEL = { safe: 'Seguros', valid: 'Válidos', invalid: 'Inválidos' };
const size = (data) => {
  const b = typeof data === 'string' ? new Blob([data]).size : data.byteLength;
  return b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
};

// Resumen: lo que se va a descargar.
function renderSummary(exp, rows) {
  const cfg = state.config;
  const c = planCountry();
  const items = [
    ['Registros', fmt(totalRows())],
    [state.dataset ? 'Tablas' : 'Lotes', String(views())],
    ['Columnas', String(currentColumns().length)],
    ['Tamaño', [size(exp.serialize(rows, exportOptions())), state.dataset ? 'esta tabla' : batches() > 1 ? 'por lote' : ''].filter(Boolean).join(' ') + ' · ' + exp.label],
    ['Documentos', c.level === 'full' ? VALIDITY_LABEL[cfg.validity] : 'Seguros (país básico)'],
    ['Casos límite', cfg.edgeRate ? cfg.edgeRate + ' % · ' + $('edge-kind').selectedOptions[0].text.toLowerCase() : 'No'],
  ];
  if (cfg.blankRate) items.push(['Vacíos', cfg.blankRate + ' %']);
  $('summary').replaceChildren(...items.map(([k, v]) => el('div', {}, el('dt', { text: k }), el('dd', { text: v }))));
}

// ---------- copiar y descargar ----------
async function copyText(text, button, okMsg, statusEl = $('status')) {
  try {
    await navigator.clipboard.writeText(text);
    if (button) flashBtn(button);
    statusEl.textContent = okMsg;
    if (statusEl === $('status')) statusEl.classList.remove('error');
    return true;
  } catch {
    statusEl.textContent = 'El navegador no permitió copiar. Selecciona el texto y usa Ctrl+C.';
    return false;
  }
}

function flashBtn(button, label = 'Copiado ✓') {
  if (button.classList.contains('row-btn') || button.classList.contains('ibtn')) {
    const prev = button.innerHTML;
    button.innerHTML = ICON.check;
    button.classList.add('done');
    setTimeout(() => {
      button.innerHTML = prev;
      button.classList.remove('done');
    }, 1300);
    return;
  }
  const prev = button.dataset.label || button.textContent;
  button.dataset.label = prev;
  button.textContent = label;
  button.classList.add('done');
  setTimeout(() => {
    button.textContent = button.dataset.label;
    button.classList.remove('done');
  }, 1600);
}

function download(name, data, mime = 'text/plain') {
  const blob = data instanceof Blob ? data : new Blob([data], { type: mime + ';charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = el('a', { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function serializeText(rows) {
  const exp = currentExporter();
  if (!exp.binary) return { text: exp.serialize(rows, exportOptions()), label: exp.label };
  return { text: exporterById('json').serialize(rows, exportOptions()), label: 'JSON' };
}

function copyAll() {
  const rows = currentRows();
  const { text, label } = serializeText(rows);
  copyText(text, $('copy'), 'Copiadas ' + fmt(rows.length) + ' filas en ' + label + ' (' + fmt(text.length) + ' caracteres).');
}
function copyRow(i, button) {
  const { text, label } = serializeText([currentRows()[i]]);
  copyText(text, button, 'Fila ' + (i + 1) + ' copiada en ' + label + '.');
}
function downloadRow(i, button) {
  const exp = currentExporter();
  const name = baseName() + (viewSuffix() ? '_' + viewSuffix() : '') + '_fila-' + (i + 1) + '.' + exp.ext;
  download(name, withBom(exp, exp.serialize([currentRows()[i]], exportOptions())), exp.mime);
  flashBtn(button);
  setStatus('Fila ' + (i + 1) + ' descargada: ' + name);
}
function downloadCurrent() {
  const exp = currentExporter();
  const name = baseName() + (viewSuffix() ? '_' + viewSuffix() : '') + '.' + exp.ext;
  download(name, withBom(exp, exp.serialize(currentRows(), exportOptions())), exp.mime);
  flashBtn($('download'), 'Descargado ✓');
  setStatus('Descargado ' + name + '.');
}

// La descarga completa se genera en un worker: misma configuración, mismos bytes que el CLI.
let worker = null;
let jobId = 0;
function downloadAll() {
  const exp = currentExporter();
  const info = state.dataset ? datasetFile(exp) : { ext: exp.ext, mime: exp.mime };
  const name = baseName() + (state.dataset ? '' : '_todos') + '.' + info.ext;
  const total = totalRows();
  const id = ++jobId;
  if (!worker) worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  $('download-all').disabled = true;
  setStatus('Generando ' + fmt(total) + ' registros en segundo plano…');
  worker.onmessage = ({ data }) => {
    if (data.id !== jobId) return;
    $('download-all').disabled = false;
    if (!data.ok) return setStatus('No se pudo generar la descarga: ' + data.message, true);
    download(name, new Blob(data.parts, { type: info.mime }));
    setStatus('Descargados ' + fmt(total) + ' registros en ' + exp.label + (info.ext === 'zip' ? ' (ZIP con un fichero por tabla)' : '') + '.');
  };
  worker.postMessage({ id, config: state.config, bom: needsBom(exp) && !state.dataset });
}

function downloadConfig() {
  const name = baseName() + '_config.json';
  download(name, JSON.stringify(state.config, null, 2) + '\n', 'application/json');
  flashBtn($('download-config'), 'Guardada ✓');
  setStatus('Configuración guardada. En la terminal: node bin/mockdata.js --config ' + name);
}

// ---------- documentos por país ----------
function renderDocs() {
  const body = $('doc-rows');
  body.replaceChildren();
  $('doc-lede').textContent = 'MockData genera ' + DOCS.length + ' documentos de identidad de ' + countries.length + ' países con su formato real. Por defecto («Seguros») ninguno puede pertenecer a una persona real. Pulsa «Probar» para cargarlo en el generador.';
  for (const d of DOCS) {
    const c = countryById(d.c);
    let sample = '';
    try {
      const plan = normalizeConfig({ country: d.c, count: 1, seed: seedValue() + '·doc', fields: [d.id], marker: false, validity: 'safe' });
      sample = show(Object.values(generateBatch(plan, 0)[0])[0]);
    } catch { /* sin ejemplo */ }
    const tr = el('tr', {},
      el('th', { scope: 'row', text: flagOf(c.id) + ' ' + c.name }),
      el('td', {}, el('span', { class: 'mono', text: d.label }), el('small', { class: 'mono', text: sample })),
      el('td', { text: d.format }),
      el('td', { text: d.control }),
      el('td', {}, document.createTextNode(d.safe), d.always ? el('small', { text: 'en cualquier modo' }) : null),
      el('td', {}, el('button', { type: 'button', class: 'pill', text: 'Probar', onclick: () => tryDoc(d) })));
    body.append(tr);
  }
}

function tryDoc(d) {
  if (d.c !== state.country) setCountry(d.c);
  state.quick = d.id;
  state.quickN = 0;
  if (!state.profile) state.selected.add(d.id);
  afterCountryChange();
  setTab('dato');
  $('search').scrollIntoView({ behavior: 'smooth', block: 'center' });
}

// ---------- tema ----------
function toggleTheme() {
  const root = document.documentElement;
  const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
  root.dataset.theme = dark ? 'light' : 'dark';
  try {
    localStorage.setItem(THEME_KEY, root.dataset.theme);
  } catch { /* almacenamiento bloqueado */ }
}

// ---------- eventos ----------
function bind() {
  const search = $('search');
  search.addEventListener('focus', openList);
  search.addEventListener('click', () => {
    if ($('sugg').hidden) openList();
  });
  search.addEventListener('input', () => (state.tab === 'perfil' ? filterProfile() : openList()));
  search.addEventListener('blur', closeList);
  $('suggestions').addEventListener('scroll', updateMore);
  search.addEventListener('keydown', (ev) => {
    const last = matches.length - 1;
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if ($('sugg').hidden) return openList();
      if (!matches.length) return;
      active = active < last ? active + 1 : 0;
      syncActive(true);
      updateMore();
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (!matches.length) return;
      active = active > 0 ? active - 1 : last;
      syncActive(true);
      updateMore();
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      if (!$('sugg').hidden) choose(active);
    } else if (ev.key === 'Escape') closeList();
  });
  document.addEventListener('keydown', (ev) => {
    const t = ev.target;
    const typing = t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT');
    if (ev.key === '/' && !typing && !ev.metaKey && !ev.ctrlKey) {
      ev.preventDefault();
      search.focus();
    }
  });
  TABS.forEach((n, i) => {
    $('tab-' + n).addEventListener('click', () => setTab(n));
    $('tab-' + n).addEventListener('keydown', (ev) => {
      const to = { ArrowRight: TABS[(i + 1) % TABS.length], ArrowLeft: TABS[(i - 1 + TABS.length) % TABS.length], Home: TABS[0], End: TABS[TABS.length - 1] }[ev.key];
      if (to) {
        ev.preventDefault();
        setTab(to, true);
      }
    });
  });

  $('q-copy').addEventListener('click', copyQuick);
  $('q-value').addEventListener('click', copyQuick);
  $('q-again').addEventListener('click', () => {
    state.quickN++;
    renderQuick();
  });
  $('q-add').addEventListener('click', toggleQuickInTable);
  $('country-btn').addEventListener('click', openCountry);
  $('cd-close').addEventListener('click', () => $('country-dialog').close());
  for (const d of ['country-dialog', 'fields-dialog']) $(d).addEventListener('click', (ev) => {
    if (ev.target === $(d)) $(d).close();
  });

  $('p-copy').addEventListener('click', () => copyText(JSON.stringify(state.record.row, null, 2), $('p-copy'), 'Registro copiado como JSON (' + Object.keys(state.record.row).length + ' datos).', $('p-status')));
  $('p-download').addEventListener('click', () => ($('p-menu').hidden ? openExportMenu() : closeExportMenu(false)));
  document.addEventListener('click', (ev) => {
    if (!ev.target.closest('.menu-wrap')) closeExportMenu(false);
  });
  $('p-again').addEventListener('click', () => {
    if (state.recordFromTable) state.recordFromTable = false;
    else state.personN++;
    renderPerson();
  });
  $('p-from-back').addEventListener('click', () => {
    state.recordFromTable = false;
    renderPerson();
  });

  $('preset-reset').addEventListener('click', () => {
    setProfile(null, false);
    defaultFields();
    renderChips();
    refresh();
    syncAdd();
  });
  $('country').addEventListener('change', () => {
    setCountry($('country').value);
    afterCountryChange();
  });
  $('format').addEventListener('change', refresh);
  for (const id of ['count', 'batches', 'table', 'edge', 'blank', 'age-min', 'age-max']) $(id).addEventListener('change', refresh);
  $('edge-kind').addEventListener('change', refresh);
  $('marker').addEventListener('change', refresh);
  $('seed').addEventListener('change', () => {
    refresh();
    renderQuick();
    renderPerson();
    renderDocs();
  });
  for (const r of $('generator').elements.validity) r.addEventListener('change', () => {
    $('validity-help').textContent = VALIDITY_HELP[validity()];
    refresh();
    renderQuick();
    renderPerson();
  });
  const newSeed = () => {
    $('seed').value = randomSeed();
    state.quickN = 0;
    state.personN = 0;
    refresh();
    renderQuick();
    renderPerson();
  };
  $('seed-random').addEventListener('click', newSeed);
  $('generate').addEventListener('click', newSeed);
  $('generator').addEventListener('submit', (e) => {
    e.preventDefault();
    refresh();
  });
  $('batch-select').addEventListener('change', () => {
    state.view = Number($('batch-select').value);
    state.page = 0;
    renderOutput();
  });
  $('view-text').addEventListener('click', () => setMode('text'));
  $('page-size').addEventListener('change', () => {
    state.page = 0;
    renderOutput();
  });
  $('p-prev').addEventListener('click', () => stepRecord(-1));
  $('p-next').addEventListener('click', () => stepRecord(1));
  $('age-dist').addEventListener('change', () => {
    refresh();
    renderPerson();
  });
  document.addEventListener('keydown', (ev) => {
    const t = ev.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (state.tab !== 'perfil' || !state.recordFromTable || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    if (ev.key === 'ArrowLeft') stepRecord(-1);
    else if (ev.key === 'ArrowRight') stepRecord(1);
  });
  $('view-table').addEventListener('click', () => setMode('table'));
  $('copy').addEventListener('click', copyAll);
  $('download').addEventListener('click', downloadCurrent);
  $('download-all').addEventListener('click', downloadAll);
  $('download-config').addEventListener('click', downloadConfig);
  $('copy-link').addEventListener('click', () => copyText(location.href, $('copy-link'), 'Enlace copiado: reproduce esta configuración y estos mismos datos.'));

  $('fd-close').addEventListener('click', () => $('fields-dialog').close());
  $('fd-done').addEventListener('click', () => $('fields-dialog').close());
  $('fd-search').addEventListener('input', filterPicker);
  $('fd-all').addEventListener('click', () => pickerAll(true));
  $('fd-none').addEventListener('click', () => pickerAll(false));

  $('theme-btn').addEventListener('click', toggleTheme);
}

function setMode(mode) {
  state.mode = mode;
  $('view-text').setAttribute('aria-pressed', String(mode === 'text'));
  $('view-table').setAttribute('aria-pressed', String(mode === 'table'));
  if (state.plan) renderOutput();
}

// ---------- arranque ----------
function init() {
  $('country').replaceChildren(...countries.map((c) => el('option', { value: c.id, text: flagOf(c.id) + ' ' + c.name })));
  $('format').replaceChildren(...exporters.map((e) => el('option', { value: e.id, text: e.label })));
  buildExportMenu();
  $('page-size').replaceChildren(...PAGE_SIZES.map((n) => el('option', { value: String(n), text: n + ' por página' })));
  $('page-size').value = '50';
  buildPills();
  state.country = detected.code;
  defaultFields();
  const fromHash = readHash();
  setCountry(state.country, { keepFields: fromHash });
  if (!state.selected.size) defaultFields();
  $('validity-help').textContent = VALIDITY_HELP[validity()];
  bind();
  setTab('dato');
  renderChips();
  refresh();
  renderQuick();
  renderPerson();
  renderDocs();
}

init();
