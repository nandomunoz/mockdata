// MockData · interfaz web. Diseño de la landing; los datos salen del motor real (src/core),
// así que la misma semilla da los mismos datos que el CLI.
import { countries, countryById } from '../locales/index.js';
import { categories, isAvailable } from '../domains/index.js';
import { presets } from '../profiles/presets.js';
import { profiles } from '../profiles/profiles.js';
import { exporters, exporterById } from '../exporters/index.js';
import { ConfigError, GenerationError, datasetFile, generateBatch, generateDataset, normalizeConfig } from '../core/config.js';
import { FLAGS } from './flags.js';
import { uniqueSeed } from '../core/seed.js';
import { aliasText } from './aliases.js';
import { t, countryName, applyLang, detectLang, currentLang, LANG_KEY } from './i18n.js';
import { initReveal, flash } from './motion.js';
import { startTour, tourSeen } from './tour.js';
import './components/md-record.js'; // <md-record>: define el elemento antes de que el código busque sus data-r

const $ = (id) => document.getElementById(id);
const MAX_BATCH = 10000;
const MAX_TOTAL = 1000000; // descarga completa (worker)
const MAX_PROFILE_ROOT = 2000; // los perfiles relacionales se generan enteros en la página
const OUTPUT_LIMIT = 200000; // caracteres que se pintan en la vista de texto
const PAGE_SIZES = [25, 50, 100, 200];
const CHIP_LIMIT = 14; // etiquetas visibles antes de «+N más»
const BUSY_CELLS = 40000; // a partir de aquí se avisa de que se está generando
const THEME_KEY = 'mockdata-theme';
const STATE_KEY = 'mockdata-ajustes'; // últimos ajustes (mismo formato que el enlace compartido)
const BOM = String.fromCharCode(0xfeff); // Excel lee bien los acentos en CSV/TSV

const ICON = {
  open: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/></svg>',
  dots: '<svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="19" cy="12" r="1.7"/></svg>',
  copy: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 9V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H9"/></svg>',
  down: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>',
  sort: '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m8 9 4-4 4 4M8 15l4 4 4-4"/></svg>',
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
const el = (tag, props = {}, ...kids) => {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === false || v == null) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...kids.filter((x) => x != null));
  return node;
};
const flagEl = (id) => el('span', { class: 'flag', 'aria-hidden': 'true', html: FLAGS[id] || '' });
const show = (v) => (v === null || v === undefined || v === '' ? '' : String(v));
const randomSeed = () => uniqueSeed(state.country);
const hue = (s) => {
  let h = 0;
  for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) % 360;
  return h;
};
const isTyping = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);

// ---------- catálogo de campos ----------
const FIELDS = categories.flatMap((cat) => cat.fields.map((f) => ({ id: cat.id + '.' + f.key, cat, field: f, label: short(f.label) })));
const fieldById = new Map(FIELDS.map((f) => [f.id, f]));
const catLabel = new Map(categories.map((c) => [c.id, c.label]));
const country = () => countryById(state.country);
const available = (c = country()) => FIELDS.filter((f) => isAvailable(f.field, c));
const isDocField = (id) => id === 'persona.documento' || id.startsWith('documentos.');
const fieldTitle = (id, c = country()) => (id === 'persona.documento' ? c.docs[0].label : t(fieldById.get(id).label));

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
  valid: 'Pasan el control oficial: un teléfono, una cuenta o un documento puede coincidir con uno real. Úsalos solo en entornos que no llamen, envíen mensajes ni cobren.',
  invalid: 'Fallan a propósito, para probar validaciones.',
};
const VALIDITY_LABEL = { safe: 'Seguros', valid: 'Válidos', invalid: 'Inválidos' };

// ---------- estado ----------
const state = {
  country: 'es',
  quick: 'persona.documento',
  quickN: 0,
  quickValue: '',
  personN: 0,
  person: null, // registro del perfil del hero: { row, meta }
  drawer: null, // ficha abierta en el panel lateral: { view, index }
  selected: new Set(),
  chipsOpen: false,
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
  error: '',
};

// ---------- avisos ----------
let toastTimer = 0;
// Los diálogos modales van en la capa superior del navegador: lo flotante tiene que vivir dentro del abierto.
const topHost = () => [...document.querySelectorAll('dialog[open]')].pop() || document.body;

function toast(message, kind = 'ok') {
  const box = $('toast');
  if (box.parentElement !== topHost()) topHost().append(box);
  box.dataset.kind = kind;
  box.hidden = false;
  // el texto entra cuando la región ya está visible: si llega a la vez, algunos lectores no lo anuncian
  box.textContent = '';
  setTimeout(() => (box.textContent = message), 60);
  box.classList.remove('in');
  void box.offsetWidth;
  box.classList.add('in');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    box.classList.remove('in');
    setTimeout(() => (box.hidden = true), 200);
  }, kind === 'error' ? 4200 : 2400);
}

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
  const changed = state.country !== code;
  state.country = code;
  if (!state.profile) $('country').value = code;
  // Los campos que no existen en el país nuevo se quitan; si no queda ninguno, los predeterminados.
  if (!keepFields) {
    const ok = new Set(available().map((f) => f.id));
    for (const id of [...state.selected]) if (!ok.has(id)) state.selected.delete(id);
    if (!state.selected.size) defaultFields();
  }
  if (state.quick && (!fieldById.has(state.quick) || !isAvailable(fieldById.get(state.quick).field, country()))) state.quick = 'persona.documento';
  if (changed) {
    state.quickN = 0;
    state.personN = 0;
  }
  renderCountry();
}

function renderCountry() {
  const c = country();
  $('c-flag').innerHTML = FLAGS[c.id];
  $('c-name').textContent = countryName(c);
}

function openCountry() {
  const grid = $('cd-grid');
  grid.replaceChildren();
  const d = countryById(detected.code);
  $('cd-note').textContent = detected.source === 'default'
    ? t('Tu navegador no indica un país, así que empezamos con {country}.', { country: countryName(d) })
    : t('Detectado desde tu navegador ({source}): {country}.', { source: detected.source === 'idioma' ? t('idioma') : t('zona horaria'), country: countryName(d) });
  for (const c of countries) {
    const docs = DOCS.filter((x) => x.c === c.id).map((x) => x.label).join(' · ');
    const b = el('button', { type: 'button', class: 'country-opt', 'aria-pressed': String(c.id === state.country) },
      flagEl(c.id),
      el('span', { class: 'ctext' }, el('strong', { text: countryName(c) }), el('small', { text: docs + (c.level === 'full' ? '' : ' · ' + t('nivel básico')) })),
      c.id === detected.code && detected.source !== 'default' ? el('em', { class: 'tag', text: t('Tu navegador') }) : null);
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
}

// ---------- generación puntual (dato y perfil del hero) ----------
const seedValue = () => {
  // sin semilla escrita se crea una única (nunca una fija compartida por todo el mundo)
  if (!$('seed').value.trim()) $('seed').value = uniqueSeed(state.country);
  return $('seed').value.trim();
};
const validity = () => $('generator').elements.validity.value;

function readAge() {
  const min = Number($('age-min').value);
  const max = Number($('age-max').value);
  const distribution = $('age-dist').value;
  return Number.isInteger(min) && Number.isInteger(max) && min >= 0 && max <= 120 && min <= max ? { min, max, distribution } : { min: 18, max: 85, distribution };
}

function generateOne(ids, tag) {
  const plan = normalizeConfig({
    country: state.country, count: 1, seed: seedValue() + '·' + tag, fields: ids, marker: false, validity: validity(), age: readAge(),
  });
  return { plan, row: generateBatch(plan, 0)[0] };
}

// ---------- pestaña Dato ----------
let copyLabel = t('Copiar');

function renderQuick() {
  const id = state.quick;
  $('panel-dato').classList.toggle('is-empty', !id);
  if (!id) {
    // sin campo elegido: la tarjeta invita a buscar uno o a tocar un campo frecuente
    state.quickValue = '';
    renderSearchPill();
    $('q-label').textContent = t('Ningún campo elegido');
    $('q-id').textContent = '';
    const v = $('q-value');
    v.textContent = t('Busca un campo arriba o elige uno de los frecuentes');
    v.classList.add('empty');
    v.classList.remove('long');
    $('q-hint').textContent = '';
    if (!$('picks').children.length || $('picks').dataset.key !== state.country + seedValue() + validity()) {
      $('picks').dataset.key = state.country + seedValue() + validity();
      renderPicks();
    } else $('picks').querySelectorAll('.pick').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    return;
  }
  let value = '';
  try {
    const { plan, row } = generateOne([id], 'dato·' + id + '·' + state.quickN);
    value = show(row[plan.columns[0]]);
  } catch (e) {
    toast(e.message, 'error');
  }
  state.quickValue = value;
  renderSearchPill();
  const title = fieldTitle(id);
  $('q-label').textContent = id === 'persona.documento' ? t('Documento de identidad') : t(fieldById.get(id).cat.label) + ' · ' + title;
  $('q-id').textContent = id;
  const v = $('q-value');
  v.textContent = value || t('(vacío)');
  v.classList.toggle('empty', !value);
  v.classList.toggle('long', value.length > 24);
  copyLabel = t('Copiar {field}', { field: title });
  $('q-copy-text').textContent = copyLabel;
  $('q-copy-country').replaceChildren(flagEl(state.country), document.createTextNode(' ' + countryName(country())));
  $('q-copy').classList.remove('done');
  if (!$('picks').children.length || $('picks').dataset.key !== state.country + seedValue() + validity()) {
    $('picks').dataset.key = state.country + seedValue() + validity();
    renderPicks();
  } else $('picks').querySelectorAll('.pick').forEach((b, i) => b.setAttribute('aria-pressed', String(b.title === t('Generar {field}', { field: fieldTitle(state.quick) }))));
  $('q-hint').textContent = t('Semilla «{seed}» · valor n.º {n}', { seed: seedValue(), n: state.quickN + 1 }) + (isDocField(id) ? ' · ' + t('documentos {validity}', { validity: t(VALIDITY_LABEL[validity()]).toLowerCase() }) : '');
}

// Atajos bajo la tarjeta del dato: los campos que más se piden, con un valor de ejemplo.
const PICKS = [
  'persona.documento', 'persona.nombre_completo', 'persona.email', 'persona.telefono', 'empleo.puesto', 'finanzas.cuenta',
  'direccion.direccion_completa', 'persona.fecha_nacimiento', 'empresa.razon_social', 'empresa.id_fiscal', 'finanzas.tarjeta', 'internet.ip_v4',
];

const PICK_LABEL = { 'persona.nombre_completo': 'Nombre', 'empleo.puesto': 'Profesión', 'direccion.direccion_completa': 'Dirección', 'finanzas.tarjeta': 'Tarjeta de prueba', 'empresa.razon_social': 'Empresa' };

function renderPicks() {
  const c = country();
  const ids = PICKS.filter((id) => fieldById.has(id) && isAvailable(fieldById.get(id).field, c));
  // mismo valor que mostrará el panel al elegir la tarjeta (valor n.º 1 de ese campo)
  const row = {};
  for (const id of ids) {
    try {
      const { plan, row: r } = generateOne([id], 'dato·' + id + '·0');
      row[id] = r[plan.columns[0]];
    } catch {
      row[id] = '';
    }
  }
  $('picks').replaceChildren(...ids.map((id) => {
    const value = show(row[id]);
    return el('button', {
      type: 'button', class: 'pick', 'aria-pressed': String(id === state.quick), title: t('Generar {field}', { field: fieldTitle(id) }),
      onclick: async (ev) => {
        const btn = ev.currentTarget;
        state.quick = id;
        state.quickN = 0;
        renderQuick(); // marca esta tarjeta como seleccionada (aria-pressed) y deja el resto sin marcar
        // la tarjeta muestra el mismo valor que el panel, así lo que se ve es lo que se copia
        btn.querySelector('.pick-value').textContent = state.quickValue || '—';
        $('panel-dato').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        if (await copyQuick()) {
          btn.classList.add('copied');
          clearTimeout(btn.copiedTimer);
          btn.copiedTimer = setTimeout(() => btn.classList.remove('copied'), 1400);
          toast(t('Copiado: {v}', { v: state.quickValue.length > 60 ? state.quickValue.slice(0, 60) + '…' : state.quickValue }));
        }
      },
    }, el('span', { class: 'pick-label', text: id === 'persona.documento' ? c.docs[0].label : PICK_LABEL[id] ? t(PICK_LABEL[id]) : fieldTitle(id) }),
      el('span', { class: 'pick-value', text: value || '—' }),
      el('span', { class: 'pick-copied', 'aria-hidden': 'true', text: t('Copiado ✓') }));
  }));
}

async function copyQuick() {
  if (!state.quick) return false;
  const txt = $('q-copy-text');
  try {
    await navigator.clipboard.writeText(state.quickValue);
    txt.textContent = t('Copiado ✓');
    $('q-copy').classList.add('done');
    setTimeout(() => {
      if (txt.textContent === t('Copiado ✓')) {
        txt.textContent = copyLabel;
        $('q-copy').classList.remove('done');
      }
    }, 1600);
    return true;
  } catch {
    const range = document.createRange();
    range.selectNodeContents($('q-value'));
    const sel = getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    toast(t('Pulsa Ctrl+C para copiar.'), 'error');
  }
}

// ---------- buscador (combobox) ----------
let matches = [];
let active = -1;
const optId = (f) => 'opt-' + f.id.replace(/\./g, '-');

function suggestionPool() {
  const c = country();
  const all = available(c);
  return [
    ...all.filter((f) => isDocField(f.id)).map((f) => ({ ...f, group: t('Documentos de {country}', { country: countryName(c) }) })),
    ...all.filter((f) => !isDocField(f.id)).map((f) => ({ ...f, group: t(f.cat.label) })),
  ];
}

function renderSuggestions() {
  const list = $('suggestions');
  const q = norm($('search').value.trim());
  const pool = suggestionPool();
  matches = pool.filter((f) => !q || norm(fieldTitle(f.id) + ' ' + f.field.label + ' ' + f.id + ' ' + f.cat.label + ' ' + aliasText(f.id)).includes(q));
  active = matches.length ? 0 : -1;
  list.replaceChildren();
  $('sugg-count').textContent = q ? t('{n} de {total} campos', { n: matches.length, total: pool.length }) : t('{n} campos', { n: pool.length });
  if (!matches.length) list.append(el('li', { class: 'none', role: 'presentation', text: t('Ningún campo coincide con «{q}»', { q: $('search').value.trim() }) }));
  let group = '';
  matches.forEach((f, i) => {
    if (f.group !== group) {
      group = f.group;
      list.append(el('li', { class: 'group', role: 'presentation', text: group }));
    }
    const li = el('li', { id: optId(f), class: 'opt', role: 'option', 'aria-selected': 'false' },
      el('span', { class: 'opt-name' }, document.createTextNode(fieldTitle(f.id)), !state.profile && state.selected.has(f.id) ? el('span', { class: 'in-table', text: t('en la tabla') }) : null),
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
  $('sugg-more-n').textContent = t('{n} más', { n });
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

// Pastilla dentro del buscador con el campo elegido en «Dato»; la X vuelve al documento de identidad.
const DEFAULT_QUICK = 'persona.documento';
function renderSearchPill() {
  const pill = $('search-pill');
  const show = state.tab === 'dato' && Boolean(state.quick);
  pill.hidden = !show;
  $('search-pill').closest('.search-row').classList.toggle('has-pill', show);
  if (!show) return;
  const text = state.quick === DEFAULT_QUICK ? country().docs[0].label : PICK_LABEL[state.quick] ? t(PICK_LABEL[state.quick]) : fieldTitle(state.quick);
  pill.title = fieldTitle(state.quick) + ' (' + state.quick + ')';
  if ($('search-pill-text').textContent !== text) {
    $('search-pill-text').textContent = text;
    pill.classList.remove('pop');
    void pill.offsetWidth; // reinicia la animación
    pill.classList.add('pop');
  }
}
// La X de la pastilla quita el campo: el buscador queda libre para elegir otro.
function clearQuick() {
  state.quick = '';
  state.quickN = 0;
  renderQuick();
  $('search').focus();
}

// ---------- pestañas Dato | Perfil ----------
const TABS = ['dato', 'perfil'];
const PLACEHOLDER = { dato: 'Busca un campo: dni, email, iban, sku...', perfil: 'Filtra el perfil: nombre, email, iban...' };

function setTab(name, focus) {
  state.tab = name;
  $('search').placeholder = t(PLACEHOLDER[name]);
  $('search').value = '';
  closeList();
  for (const n of TABS) {
    const on = n === name;
    $('tab-' + n).setAttribute('aria-selected', String(on));
    $('tab-' + n).tabIndex = on ? 0 : -1;
    $('panel-' + n).hidden = !on;
  }
  $('quick-picks').hidden = name !== 'dato';
  renderSearchPill();
  if (state.config) saveSettings(state.config);
  filterProfile();
  if (focus) $('tab-' + name).focus();
}

// ---------- fichas (perfil del hero y panel lateral) ----------
function metaOf(fields) {
  const meta = new Map();
  for (const f of fields) {
    if (f.kind === 'gen' && f.id) meta.set(f.column, { cat: f.id.split('.')[0], label: t(short(f.field.label)) });
    else meta.set(f.column, { cat: '_rel', label: f.column });
  }
  return meta;
}

function recordTitle(row, fallback) {
  if (row.nombre_completo) return String(row.nombre_completo);
  if (row.nombre && row.apellidos) return row.nombre + ' ' + row.apellidos;
  for (const k of ['razon_social', 'producto', 'plan', 'concepto', 'diagnostico']) if (row[k]) return String(row[k]);
  return fallback;
}
function initials(title) {
  const words = String(title).replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  return ((words[0] || '?')[0] + (words[1] ? words[1][0] : '')).toUpperCase();
}

// Pinta un registro dentro de un contenedor con la estructura de la ficha (data-r=…).
// rec = { row, meta, title, sub, file, countryId, exportLabel, relations }
function renderRecordInto(root, rec) {
  const r = (name) => root.querySelector('[data-r="' + name + '"]');
  const { row, meta } = rec;
  const av = r('avatar');
  av.textContent = initials(rec.title);
  av.style.background = 'hsl(' + hue(rec.title) + ' 42% 40%)';
  r('title').textContent = rec.title;
  r('sub').replaceChildren(...rec.sub);

  // Grupos por categoría, en el orden del catálogo; lo que no es un campo del catálogo va al final.
  const groups = new Map();
  for (const col of Object.keys(row)) {
    const m = meta.get(col) || { cat: '_rel', label: col };
    if (!groups.has(m.cat)) groups.set(m.cat, []);
    groups.get(m.cat).push({ col, label: m.label });
  }
  const order = [...categories.map((c) => c.id), '_rel'];
  const body = r('body');
  const index = r('index');
  body.replaceChildren();
  index.replaceChildren();
  const entries = [];
  for (const cat of order) {
    const items = groups.get(cat);
    if (!items) continue;
    const name = cat === '_rel' ? t('Relaciones y calculados') : t(catLabel.get(cat));
    const gid = root.id + '-g-' + cat;
    const more = el('button', { type: 'button', class: 'row-btn', 'aria-label': t('Copiar o descargar {name}', { name }), title: t('Copiar o descargar este grupo'), 'aria-haspopup': 'menu', html: ICON.dots });
    more.addEventListener('click', () => openFormatMenu(more, {
      title: name,
      rows: () => [Object.fromEntries(items.map((it) => [it.col, row[it.col]]))],
      columns: items.map((it) => it.col),
      table: tableName(),
      file: rec.file + '_' + cat,
      what: name,
    }));
    const group = el('section', { class: 'p-group', id: gid, 'aria-label': name }, el('div', { class: 'p-group-head' }, el('h3', { text: name }), more));
    const entry = { group, rows: [], link: null };
    for (const it of items) {
      const value = show(row[it.col]);
      const v = el('button', { type: 'button', class: 'p-v' + (value ? '' : ' blank'), title: t('Clic para copiar'), text: value || t('(vacío)') });
      v.addEventListener('click', async () => {
        if (await writeClipboard(value)) {
          v.classList.add('done');
          setTimeout(() => v.classList.remove('done'), 1100);
          toast(t('Copiado: {v}', { v: value.length > 60 ? value.slice(0, 60) + '…' : value || t('(vacío)') }));
        }
      });
      const line = el('div', { class: 'p-row' }, el('span', { class: 'p-k', text: it.label }), v);
      entry.rows.push({ row: line, text: norm(it.label + ' ' + it.col + ' ' + name + ' ' + value) + ' ' + aliasText(it.col) });
      group.append(line);
    }
    entry.link = el('a', { href: '#' + gid, class: 'p-index-link', text: name, onclick: (ev) => {
      ev.preventDefault();
      group.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } });
    index.append(entry.link);
    entries.push(entry);
    body.append(group);
  }
  index.hidden = entries.length < 3;
  r('rel').replaceChildren(...(rec.relations ? [rec.relations] : []));
  r('empty').hidden = true;
  return entries;
}

// Perfil del hero: una persona entera, con todos los campos del país.
let profileIndex = [];

function renderPerson() {
  try {
    const ids = available().map((f) => f.id);
    const { plan, row } = generateOne(ids, 'perfil·' + state.personN);
    state.person = { row, meta: metaOf(plan.fields) };
  } catch (e) {
    toast(e.message, 'error');
    return;
  }
  const c = country();
  const row = state.person.row;
  const doc = row.documento ? ' · ' + (row.tipo_documento || c.docs[0].label) + ' ' + row.documento : '';
  profileIndex = renderRecordInto($('panel-perfil'), {
    row, meta: state.person.meta, title: recordTitle(row, t('Perfil')),
    sub: [document.createTextNode(t('Perfil ficticio') + ' · '), flagEl(c.id), document.createTextNode(' ' + countryName(c) + doc)],
    file: 'mockdata_' + c.id + '_perfil-' + (state.personN + 1),
  });
  filterProfile();
}

function filterProfile() {
  if (!profileIndex.length) return;
  const q = state.tab === 'perfil' ? norm($('search').value.trim()) : '';
  let shown = 0;
  for (const g of profileIndex) {
    let any = false;
    for (const r of g.rows) {
      const ok = !q || r.text.includes(q);
      r.row.hidden = !ok;
      if (ok) {
        any = true;
        shown++;
      }
    }
    g.group.hidden = !any;
    g.link.hidden = !any;
  }
  $('panel-perfil').querySelector('[data-r="empty"]').hidden = shown > 0;
}

function recordActions(root, getRec) {
  const copy = root.querySelector('[data-act="copy"]');
  const exp = root.querySelector('[data-act="export"]');
  copy.addEventListener('click', async () => {
    const rec = getRec();
    if (await writeClipboard(JSON.stringify(rec.row, null, 2))) {
      flashBtn(copy);
      toast(t('Registro copiado como JSON ({n} datos).', { n: Object.keys(rec.row).length }));
    }
  });
  exp.addEventListener('click', () => {
    const rec = getRec();
    openFormatMenu(exp, { title: t('Este registro'), rows: () => [rec.row], columns: Object.keys(rec.row), table: rec.table || tableName(), file: rec.file, what: t('Registro') });
  });
}

// Panel lateral: ficha de una fila de la tabla, con navegación y relaciones.
function drawerRecord() {
  const { view, index } = state.drawer;
  const isDs = Boolean(state.dataset);
  const tb = isDs ? state.plan.tables[view] : null;
  const rows = rowsOf(view);
  const row = rows[index];
  const c = planCountry();
  const where = isDs ? '«' + tb.name + '»' : batches() > 1 ? t('lote {n}', { n: view + 1 }) : t('tabla');
  return {
    row,
    meta: metaOf(isDs ? tb.fields : state.plan.fields),
    title: recordTitle(row, (isDs ? tb.name.charAt(0).toUpperCase() + tb.name.slice(1) : t('Fila')) + ' ' + (index + 1)),
    sub: [document.createTextNode(t('Fila {n} de {where}', { n: index + 1, where }) + ' · '), flagEl(c.id), document.createTextNode(' ' + countryName(c))],
    file: baseName() + (isDs ? '_' + tb.name : batches() > 1 ? '_lote-' + (view + 1) : '') + '_fila-' + (index + 1),
    table: isDs ? tb.name : tableName(),
    relations: isDs ? relationsBlock(view, row) : null,
    where,
  };
}

function openRow(index, view = state.view) {
  state.drawer = { view, index };
  renderDrawer();
  const d = $('drawer');
  if (!d.open) d.showModal();
  if (state.mode === 'table') renderOutput();
}

function renderDrawer() {
  if (!state.drawer || !state.plan) return;
  const rec = drawerRecord();
  renderRecordInto($('drawer'), rec);
  const order = visibleOrder(state.drawer.view);
  const pos = order.indexOf(state.drawer.index);
  $('d-pos').textContent = (pos + 1) + ' / ' + fmt(order.length);
  $('d-prev').disabled = pos <= 0;
  $('d-next').disabled = pos >= order.length - 1;
  $('d-where').textContent = state.dataset ? t('Tabla {where}', { where: rec.where }) : batches() > 1 ? t('Lote {n}', { n: state.drawer.view + 1 }) : '';
}

// Orden en que se ven las filas (si la tabla está ordenada por una columna y es la vista actual).
function visibleOrder(view) {
  const rows = rowsOf(view);
  if (view !== state.view || !state.sort.col) return rows.map((_, i) => i);
  return sortedRows(rows, columnsOf(view)).map((p) => p[1]);
}

function stepDrawer(delta) {
  if (!state.drawer) return;
  const order = visibleOrder(state.drawer.view);
  const pos = order.indexOf(state.drawer.index) + delta;
  if (pos < 0 || pos >= order.length) return;
  state.drawer.index = order[pos];
  if (state.drawer.view === state.view) state.page = Math.floor(pos / pageSize());
  renderDrawer();
  if (state.mode === 'table') renderOutput();
}

// Registro padre e hijos de una fila de un perfil relacional.
function relationsBlock(view, row) {
  const tables = state.plan.tables;
  const me = tables[view];
  const summary = (tb, r) => {
    const cols = tb.columns.filter((c) => c !== tb.foreignKey && c !== 'synthetic' && c !== 'edge_cases' && !/^(id|uuid)$/.test(c));
    return cols.slice(0, 3).map((c) => show(r[c])).filter(Boolean).join(' · ') || tb.name;
  };
  const groups = [];
  if (me.parent) {
    const pi = tables.findIndex((tb) => tb.name === me.parent);
    const rows = state.dataset[pi].rows;
    const index = rows.findIndex((r) => r[me.references] === row[me.foreignKey]);
    if (index >= 0) groups.push({ title: t('Pertenece a «{table}»', { table: me.parent }), items: [{ ti: pi, r: rows[index], index }], total: 1 });
  }
  tables.forEach((tb, ti) => {
    if (tb.parent !== me.name) return;
    const kids = [];
    state.dataset[ti].rows.forEach((r, index) => {
      if (r[tb.foreignKey] === row[tb.references]) kids.push({ ti, r, index });
    });
    groups.push({ title: t('«{table}» de este registro', { table: tb.name }), items: kids.slice(0, 12), total: kids.length, name: tb.name });
  });
  if (!groups.length) return null;
  const box = el('div', { class: 'p-rel' });
  for (const g of groups) {
    const list = el('div', { class: 'rel-list' });
    if (!g.items.length) list.append(el('p', { class: 'rel-none', text: t('Sin registros relacionados.') }));
    for (const it of g.items) {
      const tb = tables[it.ti];
      list.append(el('button', {
        type: 'button', class: 'rel-item', title: t('Abrir la ficha'),
        onclick: () => {
          state.drawer = { view: it.ti, index: it.index };
          renderDrawer();
        },
      }, el('span', { text: summary(tb, it.r) }), el('small', { text: tb.name + ' · ' + t('fila {n}', { n: it.index + 1 }) })));
    }
    if (g.total > g.items.length) list.append(el('p', { class: 'rel-none', text: t('… y {n} más en la tabla «{table}».', { n: g.total - g.items.length, table: g.name }) }));
    box.append(el('div', { class: 'p-rel-group' }, el('h3', {}, document.createTextNode(g.title + ' '), el('small', { text: '(' + g.total + ')' })), list));
  }
  return box;
}

// ---------- menú de formatos (copiar o descargar como…) ----------
let menuAnchor = null;
let menuCtx = null;

function openFormatMenu(anchor, ctx) {
  if (menuAnchor === anchor) return closeFormatMenu(true);
  closeFormatMenu(false);
  menuAnchor = anchor;
  menuCtx = ctx;
  const menu = $('fmt-menu');
  const host = anchor.closest('dialog[open]') || document.body;
  if (menu.parentElement !== host) host.append(menu);
  menu.replaceChildren();
  menu.setAttribute('aria-label', t('Exportar: {title}', { title: ctx.title }));
  menu.append(el('div', { class: 'fmt-top' }, el('p', { class: 'fmt-title', text: ctx.title }),
    el('button', { type: 'button', class: 'fmt-close', 'aria-label': t('Cerrar'), html: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>', onclick: () => closeFormatMenu(true) })));
  for (const a of ctx.extra || []) {
    menu.append(el('button', { type: 'button', role: 'menuitem', class: 'fmt-extra', tabindex: '-1', html: a.icon || '', onclick: () => {
      closeFormatMenu(false);
      a.run();
    } }, document.createTextNode(a.label)));
  }
  const only = ctx.only; // 'copy' | 'download' | undefined
  menu.append(el('div', { class: 'fmt-headrow', 'aria-hidden': 'true' }, el('span', { text: t('Formato') }), el('span', { text: only === 'download' ? t('Descargar') : only === 'copy' ? t('Copiar') : t('Copiar · Descargar') })));
  const current = $('format').value;
  for (const e of exporters) {
    if (only === 'copy' && e.binary) continue;
    const label = t(e.label);
    const acts = el('span', { class: 'fmt-acts' });
    if (only !== 'download') {
      acts.append(el('button', {
        type: 'button', role: 'menuitem', class: 'fmt-btn', tabindex: '-1', html: ICON.copy, disabled: e.binary,
        'aria-label': t('Copiar como {format}', { format: label }), title: e.binary ? t('{format} es binario: no se puede copiar', { format: label }) : t('Copiar como {format}', { format: label }),
        onclick: () => runFormat('copy', e),
      }));
    }
    if (only !== 'copy') {
      acts.append(el('button', {
        type: 'button', role: 'menuitem', class: 'fmt-btn', tabindex: '-1', html: ICON.down,
        'aria-label': t('Descargar como {format}', { format: label }), title: t('Descargar como {format}', { format: label }),
        onclick: () => runFormat('download', e),
      }));
    }
    menu.append(el('div', { class: 'fmt-row' + (e.id === current ? ' current' : '') }, el('span', { class: 'fmt-name', text: label }), el('small', { text: '.' + e.ext }), acts));
  }
  menu.hidden = false;
  menu.classList.toggle('sheet', isPhone());
  anchor.setAttribute('aria-expanded', 'true');
  placeMenu(menu, anchor);
  const first = menu.querySelector('.fmt-row.current [role=menuitem]:not(:disabled)') || menu.querySelector('[role=menuitem]:not(:disabled)');
  if (first) first.focus();
}

const PHONE = matchMedia('(max-width: 640px)');
const isPhone = () => PHONE.matches;

function placeMenu(menu, anchor) {
  if (isPhone()) {
    // En el móvil es una hoja que sube desde abajo (lo coloca el CSS).
    menu.style.left = menu.style.top = menu.style.maxHeight = '';
    return;
  }
  const a = anchor.getBoundingClientRect();
  const w = menu.offsetWidth;
  const h = Math.min(menu.scrollHeight, innerHeight - 24);
  let left = Math.min(Math.max(8, a.right - w), innerWidth - w - 8);
  let top = a.bottom + 6;
  if (top + h > innerHeight - 8) top = Math.max(8, a.top - h - 6 > 8 ? a.top - h - 6 : innerHeight - h - 8);
  menu.style.left = left + 'px';
  menu.style.top = top + 'px';
  menu.style.maxHeight = Math.min(480, innerHeight - 16) + 'px';
}

function closeFormatMenu(focusAnchor) {
  const menu = $('fmt-menu');
  if (menu.hidden) return;
  menu.hidden = true;
  if (menuAnchor) {
    menuAnchor.setAttribute('aria-expanded', 'false');
    if (focusAnchor) menuAnchor.focus();
  }
  menuAnchor = null;
  menuCtx = null;
}

async function runFormat(action, exp) {
  const ctx = menuCtx;
  const anchor = menuAnchor;
  closeFormatMenu(true);
  if (ctx.run) return ctx.run(action, exp, anchor);
  const rows = ctx.rows();
  const data = exp.serialize(rows, { columns: ctx.columns, table: ctx.table });
  if (action === 'copy') {
    if (await writeClipboard(data)) {
      flashBtn(anchor);
      toast(rows.length > 1
        ? t('{what} copiado en {format} ({n} registros).', { what: ctx.what, format: t(exp.label), n: fmt(rows.length) })
        : t('{what} copiado en {format}.', { what: ctx.what, format: t(exp.label) }));
    }
  } else {
    const name = ctx.file + '.' + exp.ext;
    download(name, withBom(exp, data), exp.mime);
    flashBtn(anchor);
    toast(t('Descargado {name}', { name }));
  }
}

// ---------- constructor de tablas ----------
function defaultFields() {
  state.selected = new Set(available().filter((f) => f.field.default).map((f) => f.id));
}

const presetIds = (p) => p.fields.map((s) => (typeof s === 'string' ? s : s.id));

function buildPills() {
  for (const p of presets) {
    $('preset-pills').append(el('button', { type: 'button', class: 'pill', 'data-preset': p.id, 'aria-pressed': 'false', text: t(p.label), onclick: () => applyPreset(p) }));
  }
  for (const p of profiles) {
    $('profile-pills').append(el('button', { type: 'button', class: 'pill', 'data-profile': p.id, 'aria-pressed': 'false', title: p.description ? t(p.description) : '', text: t(p.label), onclick: () => setProfile(state.profile === p.id ? null : p.id) }));
  }
}

function applyPreset(p) {
  if (state.profile) setProfile(null, false);
  const ok = new Set(available().map((f) => f.id));
  state.selected = new Set(presetIds(p).filter((id) => ok.has(id)));
  state.chipsOpen = false;
  renderChips();
  refresh();
  toast(t('Plantilla «{name}»: {n} campos.', { name: t(p.label), n: state.selected.size }));
}

function setProfile(id, doRefresh = true) {
  state.profile = id;
  state.view = 0;
  state.page = 0;
  state.sort = { col: null, dir: 1 };
  const p = profiles.find((x) => x.id === id);
  if (p) {
    $('country').value = p.config.country;
    const root = p.config.tables.find((t) => !t.parent);
    $('count').value = String(Math.min(root.count || 25, MAX_PROFILE_ROOT));
  } else {
    $('country').value = state.country;
  }
  $('country').disabled = Boolean(p);
  $('country-help').hidden = !p;
  if (p) $('country-help').textContent = t('El perfil fija el país.') + ' ' + (p.description ? t(p.description) : '');
  $('batches-field').hidden = Boolean(p);
  $('count').max = String(p ? MAX_PROFILE_ROOT : MAX_BATCH);
  $('count-label').textContent = p ? t('Filas de la tabla principal') : t('Filas');
  $('count-help').textContent = t('1 a {max}', { max: fmt(p ? MAX_PROFILE_ROOT : MAX_BATCH) });
  if (doRefresh) {
    renderChips();
    refresh();
  }
}

function syncPills() {
  const ok = new Set(available().map((f) => f.id));
  const sel = [...state.selected].sort().join(',');
  document.querySelectorAll('[data-preset]').forEach((b) => {
    const p = presets.find((x) => x.id === b.dataset.preset);
    b.setAttribute('aria-pressed', String(!state.profile && presetIds(p).filter((x) => ok.has(x)).sort().join(',') === sel));
  });
  document.querySelectorAll('[data-profile]').forEach((b) => b.setAttribute('aria-pressed', String(state.profile === b.dataset.profile)));
}

function renderChips() {
  const box = $('fields');
  box.replaceChildren();
  syncPills();
  const legend = $('fields-legend').firstChild;
  if (state.profile) {
    legend.textContent = t('Tablas del perfil') + ' ';
    if (!state.dataset) {
      $('field-count').textContent = '';
      return;
    }
    $('field-count').textContent = '(' + state.dataset.length + ')';
    const row = el('div', { class: 'chips' });
    state.dataset.forEach((tb, i) => {
      const meta = state.plan.tables[i];
      row.append(el('button', { type: 'button', class: 'chip table-chip', 'aria-pressed': String(i === state.view), onclick: () => {
        state.view = i;
        state.page = 0;
        state.sort = { col: null, dir: 1 };
        renderChips();
        renderOutput();
      } }, el('small', { text: meta.parent ? t('hija de {table}', { table: meta.parent }) : t('principal') }), document.createTextNode(tb.name + ' · ' + fmt(tb.rows.length))));
    });
    box.append(row);
    return;
  }
  legend.textContent = t('Campos elegidos') + ' ';
  const chosen = FIELDS.filter((f) => state.selected.has(f.id));
  $('field-count').textContent = '(' + chosen.length + ')';
  if (!chosen.length) box.append(el('p', { class: 'empty', text: t('Aún no hay campos. Añade uno o carga una plantilla.') }));
  // Agrupadas por categoría; con muchas, se pliegan.
  let shown = 0;
  // Solo se pliega si así se esconden al menos 5: plegar para ocultar uno no compensa.
  const limit = state.chipsOpen || chosen.length <= CHIP_LIMIT + 4 ? Infinity : CHIP_LIMIT;
  for (const cat of categories) {
    const list = chosen.filter((f) => f.cat === cat);
    if (!list.length || shown >= limit) continue;
    const chips = el('div', { class: 'chips' });
    for (const f of list) {
      if (shown >= limit) break;
      shown++;
      chips.append(el('button', { type: 'button', class: 'chip', 'aria-label': t('Quitar {field}', { field: fieldTitle(f.id) }), title: f.id + ' · ' + t('pulsa para quitar'), onclick: () => {
        state.selected.delete(f.id);
        renderChips();
        refresh();
      } }, document.createTextNode(fieldTitle(f.id)), el('span', { class: 'x-mark', 'aria-hidden': 'true', text: '×' })));
    }
    box.append(el('div', { class: 'chip-group' }, el('span', { class: 'chip-cat', text: t(cat.label) }), chips));
  }
  const tools = el('div', { class: 'chip-tools' });
  if (chosen.length > CHIP_LIMIT + 4) {
    tools.append(el('button', { type: 'button', class: 'link-btn', text: state.chipsOpen ? t('Mostrar menos') : t('+{n} más', { n: chosen.length - CHIP_LIMIT }), 'aria-expanded': String(state.chipsOpen), onclick: () => {
      state.chipsOpen = !state.chipsOpen;
      renderChips();
    } }));
  }
  tools.append(el('button', { type: 'button', class: 'chip add', text: t('+ Añadir campos'), onclick: openPicker }));
  box.append(tools);
}

// Selector de campos (diálogo)
function openPicker() {
  const groups = $('fd-groups');
  groups.replaceChildren();
  const c = country();
  $('fd-note').textContent = t('{n} campos disponibles para {country}. Los cambios se aplican al momento.', { n: available(c).length, country: countryName(c) });
  for (const cat of categories) {
    const fields = available(c).filter((f) => f.cat === cat);
    if (!fields.length) continue;
    const toggle = el('button', { type: 'button', class: 'link-btn', text: t('Todos') });
    const g = el('div', { class: 'picker-group' }, el('h3', {}, document.createTextNode(t(cat.label)), toggle));
    for (const f of fields) {
      const cb = el('input', { type: 'checkbox', value: f.id });
      cb.checked = state.selected.has(f.id);
      cb.addEventListener('change', () => {
        if (cb.checked) state.selected.add(f.id);
        else state.selected.delete(f.id);
        pickerChanged();
      });
      g.append(el('label', { class: 'check', 'data-text': norm(fieldTitle(f.id) + ' ' + f.id + ' ' + cat.label) + ' ' + aliasText(f.id) }, cb, el('span', {}, document.createTextNode(fieldTitle(f.id) + ' '), el('small', { text: f.field.key }))));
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
  $('fd-count').textContent = t('{n} elegidos', { n: state.selected.size });
  $('fields-dialog').showModal();
  if (!isPhone()) $('fd-search').focus();
  else $('fd-done').focus();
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
  $('fd-count').textContent = t('{n} elegidos', { n: state.selected.size });
  renderChips();
  clearTimeout(pickerTimer);
  pickerTimer = setTimeout(refresh, 150);
}

// ---------- opciones, configuración y enlace ----------
const tableName = () => {
  const t = $('table').value.trim();
  return /^[A-Za-z_][A-Za-z0-9_]*$/.test(t) ? t : 'datos_qa';
};
const batches = () => (state.profile ? 1 : Number($('batches').value) || 1);

// Valida un número y marca el campo si está fuera de rango.
function intIn(id, min, max) {
  const v = Number($(id).value);
  const ok = $(id).value !== '' && Number.isInteger(v) && v >= min && v <= max;
  $(id).setAttribute('aria-invalid', String(!ok));
  return ok ? v : null;
}

function readConfig() {
  const errors = [];
  const maxRows = state.profile ? MAX_PROFILE_ROOT : MAX_BATCH;
  const count = intIn('count', 1, maxRows);
  if (count === null) errors.push(t('{label}: de 1 a {max}.', { label: state.profile ? t('Filas de la tabla principal') : t('Filas'), max: fmt(maxRows) }));
  const nb = state.profile ? 1 : intIn('batches', 1, 100);
  if (nb === null) errors.push(t('Lotes: de 1 a 100.'));
  if (count && nb && count * nb > MAX_TOTAL) errors.push(t('El total supera {max} registros.', { max: fmt(MAX_TOTAL) }));
  const edge = intIn('edge', 0, 100);
  const blank = intIn('blank', 0, 100);
  if (edge === null || blank === null) errors.push(t('Los porcentajes van de 0 a 100.'));
  const amin = intIn('age-min', 0, 120);
  const amax = intIn('age-max', 0, 120);
  if (amin === null || amax === null || amin > amax) {
    errors.push(t('Revisa la edad mínima y máxima.'));
    $('age-min').setAttribute('aria-invalid', 'true');
    $('age-max').setAttribute('aria-invalid', 'true');
  }
  if (!state.profile && !state.selected.size) errors.push(t('Elige al menos un campo, o carga una plantilla o un perfil.'));
  if (errors.length) return { errors };
  const common = {
    seed: seedValue(), validity: validity(), blankRate: blank, edgeRate: edge, edgeKind: $('edge-kind').value,
    marker: $('marker').checked, age: { min: amin, max: amax, distribution: $('age-dist').value }, format: $('format').value, table: tableName(),
  };
  if (state.profile) return { config: { ...common, profile: state.profile, count } };
  const fields = FIELDS.filter((f) => state.selected.has(f.id)).map((f) => f.id);
  return { config: { ...common, country: state.country, count, batches: nb, fields } };
}

// Configuración ⇄ parámetros: se usa para guardar en el navegador y para el enlace de «Copiar enlace».
function configParams(cfg) {
  const p = new URLSearchParams({ s: cfg.seed, n: cfg.count, f: cfg.format, v: cfg.validity });
  if (cfg.profile) p.set('p', cfg.profile);
  else {
    p.set('c', cfg.country);
    p.set('k', cfg.fields.join(','));
    if (cfg.batches > 1) p.set('b', cfg.batches);
  }
  if (cfg.table !== 'datos_qa') p.set('t', cfg.table);
  if (cfg.edgeRate) p.set('x', cfg.edgeRate + ':' + cfg.edgeKind);
  if (cfg.blankRate) p.set('e', cfg.blankRate);
  if (!cfg.marker) p.set('m', '0');
  if (cfg.age.min !== 18 || cfg.age.max !== 85 || cfg.age.distribution !== 'uniform') p.set('a', cfg.age.min + '-' + cfg.age.max + '-' + cfg.age.distribution);
  return p;
}

const shareUrl = () => location.origin + location.pathname + '#' + configParams(state.config).toString();

function saveSettings(cfg) {
  try {
    const p = configParams(cfg);
    p.set('tab', state.tab);
    localStorage.setItem(STATE_KEY, p.toString());
  } catch { /* almacenamiento bloqueado o lleno */ }
}

// Ajustes iniciales: un enlace compartido (y entonces se limpia la URL) o los guardados en este navegador.
function loadSettings() {
  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.has('k') || hash.has('p')) {
    history.replaceState(null, '', location.pathname + location.search);
    return { params: hash, shared: true };
  }
  try {
    const saved = localStorage.getItem(STATE_KEY);
    if (saved) return { params: new URLSearchParams(saved), shared: false };
  } catch { /* sin almacenamiento */ }
  return null;
}

function applyParams(p) {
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
// Barra plegable de ajustes (móvil): resume lo elegido en una línea.
function updateSettingsSummary() {
  const p = profiles.find((x) => x.id === state.profile);
  const n = Number($('count').value) || 0;
  const parts = [
    p ? t(p.label) : countryName(country()),
    (p ? t('{n} filas (principal)', { n: fmt(n) }) : t('{n} filas', { n: fmt(n) })) + (!p && batches() > 1 ? ' × ' + t('{n} lotes', { n: batches() }) : ''),
    strip(t(currentExporter().label)),
    t(VALIDITY_LABEL[validity()]),
    t('semilla {seed}', { seed: seedValue() }),
  ];
  if (Number($('edge').value)) parts.push(t('{n} % límite', { n: $('edge').value }));
  $('settings-summary').textContent = parts.join(' · ');
}

function setError(msg) {
  state.error = msg;
  $('status').textContent = msg;
  $('status').hidden = !msg;
}

function clearOutput(message) {
  state.key = '';
  state.plan = null;
  state.config = null;
  state.dataset = null;
  state.cache = [];
  $('output').textContent = '';
  $('gutter').textContent = '';
  $('out-table').querySelector('thead').replaceChildren();
  $('out-table').querySelector('tbody').replaceChildren();
  $('out-note').hidden = true;
  $('batch-wrap').hidden = true;
  $('all-wrap').hidden = true;
  $('summary').replaceChildren();
  for (const id of ['copy', 'copy-more', 'download', 'download-more', 'download-config', 'copy-link', 'regen']) $(id).disabled = true;
  $('out').classList.remove('busy');
  setError(message);
  if (state.profile) renderChips();
}

// Con muchos datos se avisa antes y se genera en el siguiente fotograma, para que el aviso llegue a pintarse.
let refreshTimer = 0;
function refresh() {
  clearTimeout(refreshTimer);
  const count = Number($('count').value) || 0;
  const cells = count * Math.max(1, state.profile ? 8 : state.selected.size);
  // Fuera de rango se valida al momento (no hay nada que generar).
  if (cells < BUSY_CELLS || count > (state.profile ? MAX_PROFILE_ROOT : MAX_BATCH)) return doRefresh();
  $('out').classList.add('busy');
  $('out').setAttribute('aria-busy', 'true');
  refreshTimer = setTimeout(() => {
    doRefresh();
    $('out').classList.remove('busy');
    $('out').removeAttribute('aria-busy');
  }, 30);
}

function doRefresh() {
  const { config, errors } = readConfig();
  $('table-field').hidden = !['sql', 'sql-ddl', 'dbunit'].includes($('format').value);
  updateSettingsSummary();
  if (errors) {
    // Con un error, los ajustes se despliegan para que se vea el campo marcado.
    if (isPhone()) toggleSettings(true);
    return clearOutput(errors.join(' '));
  }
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
    if ($('drawer').open) $('drawer').close();
  }
  state.plan = plan;
  state.config = config;
  state.view = Math.min(state.view, views() - 1);
  for (const id of ['copy', 'copy-more', 'download', 'download-more', 'download-config', 'copy-link', 'regen']) $(id).disabled = false;
  setError('');
  fillViewSelect();
  if (state.profile) renderChips();
  renderOutput();
  saveSettings(config);
}

const views = () => (state.dataset ? state.dataset.length : batches());
// País de los datos de la tabla: el del perfil relacional, o el elegido.
const planCountry = () => countryById(state.profile ? profiles.find((p) => p.id === state.profile).config.country : state.country) || country();
const currentExporter = () => exporterById($('format').value);
const withBom = (exp, data) => (exp.bom && typeof data === 'string' ? BOM + data : data);
const totalRows = () => (state.dataset ? state.dataset.reduce((a, t) => a + t.rows.length, 0) : state.config.count * batches());
const pageSize = () => Number($('page-size').value) || 50;

function rowsOf(view) {
  if (state.dataset) return state.dataset[view].rows;
  if (!state.cache[view]) state.cache[view] = generateBatch(state.plan, view);
  return state.cache[view];
}
const columnsOf = (view) => (state.dataset ? state.plan.tables[view].columns : state.plan.columns);
const currentRows = () => rowsOf(state.view);
const currentColumns = () => columnsOf(state.view);
const exportOptions = () => ({ columns: currentColumns(), table: state.dataset ? state.plan.tables[state.view].name : tableName() });
const baseName = () => 'mockdata_' + (state.profile || state.country) + '_' + seedValue().replace(/[^\w-]+/g, '-');
const viewSuffix = () => (state.dataset ? state.plan.tables[state.view].name : batches() > 1 ? 'lote-' + (state.view + 1) : '');
const viewFile = () => baseName() + (viewSuffix() ? '_' + viewSuffix() : '');
const viewWhat = () => (state.dataset ? t('Tabla «{table}»', { table: state.plan.tables[state.view].name }) : batches() > 1 ? t('Lote {n}', { n: state.view + 1 }) : t('Tabla'));

function fillViewSelect() {
  const sel = $('batch-select');
  const n = views();
  $('batch-wrap').hidden = n < 2 || Boolean(state.dataset);
  if (!state.dataset && n > 1) {
    sel.replaceChildren(...Array.from({ length: n }, (_, i) => el('option', { value: String(i), text: t('{n} de {total}', { n: i + 1, total: n }) })));
    sel.value = String(state.view);
  }
  $('all-wrap').hidden = n < 2;
  $('download-all').textContent = state.dataset ? t('Descargar las {n} tablas', { n }) : t('Descargar los {n} lotes', { n });
}

function renderOutput() {
  const exp = currentExporter();
  const rows = currentRows();
  const cols = currentColumns();
  $('filename').textContent = viewFile() + '.' + exp.ext;
  const notes = [];
  if (state.mode === 'text') {
    let text;
    let lang = exp.id;
    if (exp.binary) {
      text = exporterById('json').serialize(rows, exportOptions());
      lang = 'json';
      notes.push(t('{format} es binario: aquí ves JSON y «Copiar» copia JSON; «Descargar» guarda el {format}.', { format: t(exp.label) }));
    } else text = exp.serialize(rows, exportOptions());
    if (text.length > OUTPUT_LIMIT) {
      notes.push(t('Mostrando los primeros {limit} de {total} caracteres. «Copiar» y «Descargar» incluyen todo.', { limit: fmt(OUTPUT_LIMIT), total: fmt(text.length) }));
      text = text.slice(0, OUTPUT_LIMIT) + '\n…';
    }
    paintCode(text, lang);
  } else if (isPhone()) renderCards(rows, cols);
  else renderTable(rows, cols);
  const cards = state.mode === 'table' && isPhone();
  $('output-wrap').hidden = state.mode !== 'text';
  $('out-table').hidden = state.mode !== 'table' || cards;
  $('out-cards').hidden = !cards;
  $('cards-bar').hidden = !cards;
  $('pager-bar').hidden = state.mode !== 'table';
  $('out-note').hidden = !notes.length;
  $('out-note').textContent = notes.join(' ');
  $('copy').querySelector('span').textContent = exp.binary ? t('Copiar JSON') : t('Copiar');
  renderSummary(exp, rows);
}

// ---------- resaltado de sintaxis ----------
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const LANGS = {
  code: /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')(\s*(?::(?!:)|=>))?|(\/\/[^\n]*|#[^\n]*|<\?php)|(-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)|\b(true|false|null|None|True|False|nil|export|const|default|interface|return|DATA|freeze)\b/g,
  yaml: /^(\s*(?:- )?)([^\s:#][^:\n]*?)(:)(?=\s|$)|("(?:\\.|[^"\\\n])*")|(#[^\n]*)|(-?\b\d+(?:\.\d+)?\b)|\b(true|false|null)\b/gm,
  sql: /('(?:''|[^'])*')|("(?:[^"])*")|(--[^\n]*)|(-?\b\d+(?:\.\d+)?(?:e[+-]?\d+)?\b)|\b(INSERT|INTO|VALUES|CREATE|TABLE|NULL|TRUE|FALSE|PRIMARY|KEY|NOT|VARCHAR|INTEGER|BIGINT|NUMERIC|BOOLEAN|DATE|TIMESTAMP|TEXT)\b/g,
  markup: /(<!--[\s\S]*?-->)|(<\/?[\w:.-]+|\/?>|<\?xml|\?>|<!doctype)|([\w:.-]+)(=)("[^"]*")/gi,
};
const LANG_OF = { json: 'code', ndjson: 'code', js: 'code', ts: 'code', py: 'code', php: 'code', rb: 'code', yaml: 'yaml', openapi: 'yaml', sql: 'sql', 'sql-ddl': 'sql', xml: 'markup', dbunit: 'markup', html: 'markup' };

function highlight(text, lang) {
  const kind = LANG_OF[lang];
  if (!kind) {
    // CSV, TSV, Markdown: solo la cabecera resaltada.
    const nl = text.indexOf('\n');
    return nl < 0 ? '<span class="t-key">' + esc(text) + '</span>' : '<span class="t-key">' + esc(text.slice(0, nl)) + '</span>' + esc(text.slice(nl));
  }
  const re = LANGS[kind];
  re.lastIndex = 0;
  let out = '';
  let last = 0;
  let m;
  const span = (cls, s) => '<span class="t-' + cls + '">' + esc(s) + '</span>';
  while ((m = re.exec(text))) {
    if (m[0] === '') {
      re.lastIndex++;
      continue;
    }
    out += esc(text.slice(last, m.index));
    if (kind === 'code') {
      if (m[1]) out += span(m[2] ? 'key' : 'str', m[1]) + (m[2] ? esc(m[2]) : '');
      else if (m[3]) out += span('com', m[3]);
      else if (m[4]) out += span('num', m[4]);
      else out += span('kw', m[5]);
    } else if (kind === 'yaml') {
      if (m[2]) out += esc(m[1]) + span('key', m[2]) + esc(m[3]);
      else if (m[4]) out += span('str', m[4]);
      else if (m[5]) out += span('com', m[5]);
      else if (m[6]) out += span('num', m[6]);
      else out += span('kw', m[7]);
    } else if (kind === 'sql') {
      if (m[1]) out += span('str', m[1]);
      else if (m[2]) out += span('key', m[2]);
      else if (m[3]) out += span('com', m[3]);
      else if (m[4]) out += span('num', m[4]);
      else out += span('kw', m[5]);
    } else {
      if (m[1]) out += span('com', m[1]);
      else if (m[2]) out += span('kw', m[2]);
      else out += span('key', m[3]) + esc(m[4]) + span('str', m[5]);
    }
    last = re.lastIndex;
  }
  return out + esc(text.slice(last));
}

function paintCode(text, lang) {
  text = text.replace(/\r\n?/g, '\n'); // CSV usa CRLF: en pantalla, un solo salto (copiar y descargar no cambian)
  const lines = text.split('\n');
  if (lines.length > 1 && lines[lines.length - 1] === '') lines.pop();
  $('gutter').textContent = lines.map((_, i) => i + 1).join('\n');
  $('output').innerHTML = highlight(text.replace(/\n$/, ''), lang);
}

// ---------- tabla: orden, páginas y acciones por fila ----------
function sortedRows(rows, cols) {
  const { col, dir } = state.sort;
  const pairs = rows.map((r, i) => [r, i]);
  if (!col || !cols.includes(col)) return pairs;
  const collator = new Intl.Collator('es', { numeric: true, sensitivity: 'base' });
  const empty = (v) => v === null || v === undefined || v === '';
  return pairs.sort(([a], [b]) => {
    const x = a[col];
    const y = b[col];
    if (empty(x)) return empty(y) ? 0 : 1;
    if (empty(y)) return -1;
    return dir * (typeof x === 'number' && typeof y === 'number' ? x - y : collator.compare(String(x), String(y)));
  });
}

function sortBy(col) {
  state.sort = state.sort.col === col ? (state.sort.dir === 1 ? { col, dir: -1 } : { col: null, dir: 1 }) : { col, dir: 1 };
  state.page = 0;
  renderOutput();
}

function renderPager(total, size, pages) {
  const p = state.page;
  const btn = (label, page, aria, current = false) => el('button', {
    type: 'button', class: 'page-btn', text: label, 'aria-label': aria, 'aria-current': current ? 'page' : false, disabled: page === null,
    onclick: page === null ? null : () => {
      state.page = page;
      renderOutput();
      if (isPhone()) $('out-cards').scrollIntoView({ block: 'start' });
    },
  });
  const host = $('pager');
  if (isPhone()) {
    host.replaceChildren(btn('‹', p > 0 ? p - 1 : null, t('Página anterior')), el('span', { class: 'page-now', text: (p + 1) + ' / ' + pages }), btn('›', p < pages - 1 ? p + 1 : null, t('Página siguiente')));
    $('pager-info').textContent = t('{from}–{to} de {total}', { from: total ? fmt(p * size + 1) : '0', to: fmt(Math.min(total, (p + 1) * size)), total: fmt(total) });
    return;
  }
  host.replaceChildren(btn('«', p > 0 ? 0 : null, t('Primera página')), btn('‹', p > 0 ? p - 1 : null, t('Página anterior')));
  const from = Math.max(0, Math.min(p - 2, pages - 5));
  const to = Math.min(pages - 1, from + 4);
  for (let i = from; i <= to; i++) host.append(btn(String(i + 1), i === p ? null : i, t('Página {n}', { n: i + 1 }), i === p));
  host.append(btn('›', p < pages - 1 ? p + 1 : null, t('Página siguiente')), btn('»', p < pages - 1 ? pages - 1 : null, t('Última página')));
  $('pager-info').textContent = t('{from}–{to} de {total}', { from: total ? fmt(p * size + 1) : '0', to: fmt(Math.min(total, (p + 1) * size)), total: fmt(total) });
}

function rowMenu(button, i) {
  const row = currentRows()[i];
  openFormatMenu(button, {
    title: t('Fila {n}', { n: i + 1 }),
    rows: () => [row],
    columns: currentColumns(),
    table: exportOptions().table,
    file: viewFile() + '_fila-' + (i + 1),
    what: t('Fila {n}', { n: i + 1 }),
    extra: [{ label: t('Ver la ficha'), icon: ICON.open, run: () => openRow(i) }],
  });
}

function renderTable(rows, cols) {
  const table = $('out-table').querySelector('table');
  const size = pageSize();
  const pages = Math.max(1, Math.ceil(rows.length / size));
  state.page = Math.min(state.page, pages - 1);
  const head = cols.map((c) => {
    const on = state.sort.col === c;
    const b = el('button', { type: 'button', class: 'sort-btn' + (on ? ' on' + (state.sort.dir === -1 ? ' desc' : '') : ''), title: t('Ordenar por {col}', { col: c }), html: ICON.sort, onclick: () => sortBy(c) });
    b.prepend(c);
    return el('th', { scope: 'col', 'aria-sort': on ? (state.sort.dir === 1 ? 'ascending' : 'descending') : false }, b);
  });
  table.tHead.replaceChildren(el('tr', {}, el('th', { class: 'row-acts' }, el('span', { class: 'visually-hidden', text: t('Acciones') })), el('th', { text: '#' }), ...head));
  const body = document.createDocumentFragment();
  const open = $('drawer').open && state.drawer && state.drawer.view === state.view ? state.drawer.index : -1;
  for (const [row, i] of sortedRows(rows, cols).slice(state.page * size, (state.page + 1) * size)) {
    const more = el('button', { type: 'button', class: 'row-btn', title: t('Copiar o descargar esta fila'), 'aria-label': t('Acciones de la fila {n}', { n: i + 1 }), 'aria-haspopup': 'menu', html: ICON.dots });
    more.addEventListener('click', () => rowMenu(more, i));
    const acts = el('td', { class: 'row-acts' },
      el('button', { type: 'button', class: 'row-btn', title: t('Ver la ficha'), 'aria-label': t('Ver la ficha de la fila {n}', { n: i + 1 }), html: ICON.open, onclick: () => openRow(i) }),
      more);
    const tr = el('tr', { class: i === open ? 'current' : false }, acts, el('td', { class: 'n', text: String(i + 1) }), ...cols.map((c) => el('td', { text: show(row[c]) })));
    tr.addEventListener('click', (ev) => {
      if (!ev.target.closest('button')) openRow(i);
    });
    body.append(tr);
  }
  table.tBodies[0].replaceChildren(body);
  renderPager(rows.length, size, pages);
}

// Móvil: una tarjeta por registro en vez de una tabla ancha.
const HIDDEN_COLS = new Set(['synthetic', 'edge_cases']);
const TITLE_COLS = [['nombre_completo'], ['nombre', 'apellidos'], ['razon_social'], ['producto'], ['plan'], ['concepto'], ['diagnostico']];
const SUB_COLS = ['email', 'email_corporativo', 'email_empleado', 'email_envio', 'telefono', 'msisdn', 'sku', 'ciudad'];
const looksId = (c, v) => /(^|_)(id|uuid)$/.test(c) || /^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(String(v));

function cardParts(row, cols) {
  const visible = cols.filter((c) => !HIDDEN_COLS.has(c));
  const used = new Set();
  let title = null;
  for (const set of TITLE_COLS) {
    if (set.every((c) => visible.includes(c) && show(row[c]))) {
      title = set.map((c) => show(row[c])).join(' ');
      set.forEach((c) => used.add(c));
      break;
    }
  }
  if (!title) {
    const c = visible.find((x) => !looksId(x, row[x]) && show(row[x])) || visible[0];
    title = show(row[c]) || t('(vacío)');
    used.add(c);
  }
  const subCol = SUB_COLS.find((c) => visible.includes(c) && !used.has(c) && show(row[c]));
  if (subCol) used.add(subCol);
  let rest = visible.filter((c) => !used.has(c));
  // La columna por la que se ordena va primero; los identificadores, al final.
  rest = [...rest.filter((c) => c === state.sort.col), ...rest.filter((c) => c !== state.sort.col && !looksId(c, row[c])), ...rest.filter((c) => c !== state.sort.col && looksId(c, row[c]))];
  return { title, sub: subCol ? show(row[subCol]) : '', fields: rest.slice(0, 4), more: Math.max(0, rest.length - 4) };
}

function renderCards(rows, cols) {
  const size = pageSize();
  const pages = Math.max(1, Math.ceil(rows.length / size));
  state.page = Math.min(state.page, pages - 1);
  // Barra de orden
  const sel = $('card-sort');
  const opts = ['', ...cols.filter((c) => !HIDDEN_COLS.has(c))];
  if (sel.dataset.cols !== opts.join(',')) {
    sel.replaceChildren(...opts.map((c) => el('option', { value: c, text: c || t('Orden original') })));
    sel.dataset.cols = opts.join(',');
  }
  sel.value = state.sort.col || '';
  const dir = $('card-dir');
  dir.disabled = !state.sort.col;
  dir.classList.toggle('desc', state.sort.dir === -1);
  dir.setAttribute('aria-label', state.sort.dir === -1 ? t('Orden descendente (cambiar)') : t('Orden ascendente (cambiar)'));

  const open = $('drawer').open && state.drawer && state.drawer.view === state.view ? state.drawer.index : -1;
  const frag = document.createDocumentFragment();
  for (const [row, i] of sortedRows(rows, cols).slice(state.page * size, (state.page + 1) * size)) {
    const p = cardParts(row, cols);
    const more = el('button', { type: 'button', class: 'row-btn', title: t('Copiar o descargar'), 'aria-label': t('Copiar o descargar la fila {n}', { n: i + 1 }), 'aria-haspopup': 'menu', html: ICON.dots });
    more.addEventListener('click', () => rowMenu(more, i));
    const edge = typeof row.edge_cases === 'string' && row.edge_cases;
    const card = el('article', { class: 'rcard' + (i === open ? ' current' : ''), tabindex: '0', 'aria-label': t('Fila {n}: {title}', { n: i + 1, title: p.title }) },
      el('div', { class: 'rcard-head' },
        el('span', { class: 'rnum', text: String(i + 1) }),
        el('div', { class: 'rcard-id' }, el('strong', { class: 'rtitle', text: p.title }), p.sub ? el('span', { class: 'rsub', text: p.sub }) : null),
        more),
      p.fields.length ? el('dl', { class: 'rfields' }, ...p.fields.map((c) => el('div', { class: c === state.sort.col ? 'sorted' : false },
        el('dt', { text: c }), el('dd', { class: show(row[c]) ? false : 'blank', text: show(row[c]) || t('(vacío)') })))) : null,
      el('div', { class: 'rcard-foot' },
        edge ? el('span', { class: 'redge', title: t('Casos límite en: {cols}', { cols: edge }), text: t('caso límite') }) : null,
        p.more ? el('span', { class: 'rmore', text: t('+{n} campos', { n: p.more }) }) : null,
        el('span', { class: 'ropen', 'aria-hidden': 'true', text: t('Ver ficha ›') })));
    card.addEventListener('click', (ev) => {
      if (!ev.target.closest('button')) openRow(i);
    });
    card.addEventListener('keydown', (ev) => {
      if ((ev.key === 'Enter' || ev.key === ' ') && ev.target === card) {
        ev.preventDefault();
        openRow(i);
      }
    });
    frag.append(card);
  }
  $('out-cards').replaceChildren(frag);
  renderPager(rows.length, size, pages);
}

const sizeOf = (data) => {
  const b = typeof data === 'string' ? new Blob([data]).size : data.byteLength;
  return b < 1024 ? b + ' B' : b < 1048576 ? (b / 1024).toFixed(b < 10240 ? 1 : 0) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
};

// Resumen: lo que se va a descargar.
function renderSummary(exp, rows) {
  const cfg = state.config;
  const c = planCountry();
  // La clase «aux» marca lo que en el móvil ya se ve en la barra de ajustes.
  const items = [
    [t('Registros'), fmt(totalRows())],
    [state.dataset ? t('Tablas') : t('Lotes'), String(views()), !state.dataset && views() < 2],
    [t('Columnas'), String(currentColumns().length)],
    [t('Tamaño'), [sizeOf(exp.serialize(rows, exportOptions())), state.dataset ? t('esta tabla') : batches() > 1 ? t('por lote') : ''].filter(Boolean).join(' ') + ' · ' + t(exp.label)],
    [t('País'), countryName(c), true],
    [t('Documentos'), c.level === 'full' ? t(VALIDITY_LABEL[cfg.validity]) : t('Seguros (país básico)'), true],
    [t('Casos límite'), cfg.edgeRate ? cfg.edgeRate + ' %' : t('No'), !cfg.edgeRate],
  ];
  if (cfg.blankRate) items.push([t('Vacíos'), cfg.blankRate + ' %']);
  $('summary').replaceChildren(...items.map(([k, v, aux]) => el('div', { class: aux ? 'aux' : false }, el('dt', { text: k }), el('dd', { text: v }))));
}

// ---------- copiar y descargar ----------
async function writeClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    toast(t('El navegador no permitió copiar. Selecciona el texto y usa Ctrl+C.'), 'error');
    return false;
  }
}

function flashBtn(button) {
  if (!button) return;
  if (button.classList.contains('row-btn') || button.classList.contains('ibtn') || button.classList.contains('caret')) {
    button.classList.add('done');
    setTimeout(() => button.classList.remove('done'), 1300);
    return;
  }
  button.classList.add('done');
  setTimeout(() => button.classList.remove('done'), 1600);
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

async function copyCurrent() {
  const exp = currentExporter();
  const rows = currentRows();
  const e = exp.binary ? exporterById('json') : exp;
  const text = e.serialize(rows, exportOptions());
  if (await writeClipboard(text)) {
    flashBtn($('copy'));
    toast(t('{what}: {n} filas copiadas en {format}.', { what: viewWhat(), n: fmt(rows.length), format: t(e.label) }));
  }
}

function downloadCurrent() {
  const exp = currentExporter();
  const name = viewFile() + '.' + exp.ext;
  download(name, withBom(exp, exp.serialize(currentRows(), exportOptions())), exp.mime);
  flashBtn($('download'));
  toast(t('Descargado {name}', { name }));
}

function viewMenu(anchor, only) {
  openFormatMenu(anchor, {
    title: t('{what} · {n} filas', { what: viewWhat(), n: fmt(currentRows().length) }),
    rows: currentRows,
    columns: currentColumns(),
    table: exportOptions().table,
    file: viewFile(),
    what: viewWhat(),
    only,
  });
}

// La descarga completa se genera en un worker: misma configuración, mismos bytes que el CLI.
let worker = null;
let jobId = 0;
function downloadAll(exp = currentExporter()) {
  const info = state.dataset ? datasetFile(exp) : { ext: exp.ext, mime: exp.mime };
  const name = baseName() + (state.dataset ? '' : '_todos') + '.' + info.ext;
  const total = totalRows();
  const id = ++jobId;
  if (!worker) worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  $('download-all').disabled = true;
  toast(t('Generando {n} registros en segundo plano…', { n: fmt(total) }));
  worker.onmessage = ({ data }) => {
    if (data.id !== jobId) return;
    $('download-all').disabled = false;
    if (!data.ok) return toast(t('No se pudo generar la descarga: {error}', { error: data.message }), 'error');
    download(name, new Blob(data.parts, { type: info.mime }));
    toast(info.ext === 'zip'
      ? t('Descargados {n} registros en {format} (ZIP, un fichero por tabla).', { n: fmt(total), format: t(exp.label) })
      : t('Descargados {n} registros en {format}.', { n: fmt(total), format: t(exp.label) }));
  };
  worker.postMessage({ id, config: { ...state.config, format: exp.id }, bom: Boolean(exp.bom) && !state.dataset });
}

function downloadConfig() {
  const name = baseName() + '_config.json';
  download(name, JSON.stringify(state.config, null, 2) + '\n', 'application/json');
  flashBtn($('download-config'));
  toast(t('Configuración guardada. En la terminal: {cmd}', { cmd: 'node bin/mockdata.js --config ' + name }));
}

// ---------- tema y menú ----------
// Tema: claro → oscuro → alto contraste → claro. Sin elección guardada se sigue al sistema
// (prefers-color-scheme y prefers-contrast: more).
const THEMES = ['light', 'dark', 'high-contrast']; // los valores de data-theme de LUZ
const THEME_NAME = { light: 'claro', dark: 'oscuro', 'high-contrast': 'alto contraste' };
function currentTheme() {
  const t = document.documentElement.dataset.theme;
  if (THEMES.includes(t)) return t;
  if (matchMedia('(prefers-contrast: more)').matches) return 'high-contrast';
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
function syncThemeButton() {
  const now = currentTheme();
  const next = THEMES[(THEMES.indexOf(now) + 1) % THEMES.length];
  $('theme-btn').setAttribute('aria-label', t('Tema: {now}. Cambiar a {next}', { now: t(THEME_NAME[now]), next: t(THEME_NAME[next]) }));
}
function toggleTheme() {
  const root = document.documentElement;
  root.dataset.theme = THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length];
  try {
    localStorage.setItem(THEME_KEY, root.dataset.theme);
  } catch { /* almacenamiento bloqueado */ }
  syncThemeButton();
  toast(t('Tema: {name}', { name: t(THEME_NAME[root.dataset.theme]) }));
}

function toggleSettings(open) {
  const s = $('settings');
  const on = open ?? !s.classList.contains('open');
  s.classList.toggle('open', on);
  $('settings-toggle').setAttribute('aria-expanded', String(on));
}

function toggleNav(open) {
  const nav = $('top-nav');
  const on = open ?? !nav.classList.contains('open');
  nav.classList.toggle('open', on);
  $('nav-toggle').setAttribute('aria-expanded', String(on));
}

// ---------- eventos ----------
function bind() {
  const search = $('search');
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $('search-hint').textContent = '⌘K';
  search.addEventListener('focus', openList);
  search.addEventListener('click', () => {
    if ($('sugg').hidden) openList();
  });
  search.addEventListener('input', () => (state.tab === 'perfil' ? filterProfile() : openList()));
  search.addEventListener('blur', closeList);
  // la X no le quita el foco al campo; vacía y dispara 'input' para que la lista o el perfil se actualicen
  $('search-pill-x').addEventListener('mousedown', (ev) => ev.preventDefault());
  $('search-pill-x').addEventListener('click', clearQuick);
  $('search-pill').addEventListener('mousedown', (ev) => ev.preventDefault());
  $('search-pill').addEventListener('click', (ev) => {
    if (!ev.target.closest('.search-pill-x')) search.focus();
  });
  $('search-clear').addEventListener('mousedown', (ev) => ev.preventDefault());
  $('search-clear').addEventListener('click', () => {
    search.value = '';
    search.dispatchEvent(new Event('input'));
    search.focus();
  });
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
    else if (ev.key === 'Backspace' && !search.value && state.tab === 'dato' && state.quick) clearQuick();
  });
  document.addEventListener('keydown', (ev) => {
    // Ctrl/Cmd+K: un atajo con modificador no se dispara al dictar o al pulsar una tecla suelta (WCAG 2.1.4)
    if (ev.key.toLowerCase() === 'k' && (ev.metaKey || ev.ctrlKey) && !ev.altKey && !ev.shiftKey && !$('drawer').open) {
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
    if (!state.quick) return;
    state.quickN++;
    renderQuick();
    flash($('q-value'));
  });
  $('country-btn').addEventListener('click', openCountry);
  $('cd-close').addEventListener('click', () => $('country-dialog').close());
  // Aviso legal y privacidad: diálogos abiertos desde el pie
  // delegado: los textos traducidos se repintan con innerHTML y los botones de dentro se recrean
  document.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-open-dialog]');
    if (!b) return;
    b.closest('dialog')?.close(); // desde el aviso legal se pasa a la licencia sin apilar diálogos
    $(b.dataset.openDialog).showModal();
  });
  $('lang-select').addEventListener('change', () => {
    setLang($('lang-select').value);
    relabel();
  });
  // guía paso a paso de la tabla de datos
  const openTour = () => startTour(() => toggleSettings(true));
  $('tour-btn').addEventListener('click', openTour);
  document.querySelectorAll('dialog [data-close]').forEach((b) => b.addEventListener('click', () => b.closest('dialog').close()));
  $('forget-settings').addEventListener('click', () => {
    try {
      for (const k of [THEME_KEY, STATE_KEY, LANG_KEY, 'mockdata-guia']) localStorage.removeItem(k);
    } catch {}
    delete document.documentElement.dataset.theme;
    syncThemeButton();
    toast(t('Ajustes borrados de este navegador. El tema vuelve a seguir al sistema.'));
  });
  for (const d of ['country-dialog', 'fields-dialog', 'drawer', 'legal-dialog', 'privacy-dialog', 'license-dialog']) {
    $(d).addEventListener('click', (ev) => {
      if (ev.target === $(d)) $(d).close();
    });
    $(d).addEventListener('close', () => closeFormatMenu(false));
  }

  recordActions($('panel-perfil'), () => ({ ...state.person, file: 'mockdata_' + state.country + '_perfil-' + (state.personN + 1) }));
  $('panel-perfil').querySelector('[data-act="again"]').addEventListener('click', () => {
    state.personN++;
    renderPerson();
  });
  recordActions($('drawer'), drawerRecord);
  $('d-prev').addEventListener('click', () => stepDrawer(-1));
  $('d-next').addEventListener('click', () => stepDrawer(1));
  $('d-close').addEventListener('click', () => $('drawer').close());
  $('drawer').addEventListener('keydown', (ev) => {
    if (isTyping(ev.target) || ev.metaKey || ev.ctrlKey || ev.altKey || !$('fmt-menu').hidden) return;
    if (ev.key === 'ArrowLeft') stepDrawer(-1);
    else if (ev.key === 'ArrowRight') stepDrawer(1);
  });
  $('drawer').addEventListener('close', () => {
    closeFormatMenu(false);
    if (state.mode === 'table' && state.plan) renderOutput();
  });

  $('preset-reset').addEventListener('click', () => {
    setProfile(null, false);
    defaultFields();
    state.chipsOpen = false;
    renderChips();
    refresh();
    toast(t('Campos predeterminados.'));
  });
  $('country').addEventListener('change', () => {
    setCountry($('country').value);
    afterCountryChange();
  });
  $('format').addEventListener('change', refresh);
  for (const id of ['count', 'batches', 'table', 'edge', 'blank', 'age-min', 'age-max']) $(id).addEventListener('change', refresh);
  for (const id of ['edge-kind', 'marker']) $(id).addEventListener('change', refresh);
  $('age-dist').addEventListener('change', () => {
    refresh();
    renderPerson();
  });
  $('seed').addEventListener('change', () => {
    refresh();
    renderQuick();
    renderPerson();
  });
  for (const r of $('generator').elements.validity) r.addEventListener('change', () => {
    $('validity-help').textContent = t(VALIDITY_HELP[validity()]);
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
    toast(t('Semilla nueva: {seed}', { seed: $('seed').value }));
  };
  $('seed-random').addEventListener('click', newSeed);
  $('regen').addEventListener('click', newSeed);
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
  $('view-table').addEventListener('click', () => setMode('table'));
  $('card-sort').addEventListener('change', () => {
    state.sort = { col: $('card-sort').value || null, dir: 1 };
    state.page = 0;
    renderOutput();
  });
  $('card-dir').addEventListener('click', () => {
    if (!state.sort.col) return;
    state.sort = { col: state.sort.col, dir: -state.sort.dir };
    state.page = 0;
    renderOutput();
  });
  // Al girar el móvil o cambiar el tamaño de la ventana se cambia entre tarjetas y tabla.
  PHONE.addEventListener('change', () => {
    closeFormatMenu(false);
    if (state.plan) renderOutput();
  });
  $('page-size').addEventListener('change', () => {
    state.page = 0;
    renderOutput();
  });
  $('copy').addEventListener('click', copyCurrent);
  $('copy-more').addEventListener('click', () => viewMenu($('copy-more'), 'copy'));
  $('download').addEventListener('click', downloadCurrent);
  $('download-more').addEventListener('click', () => viewMenu($('download-more'), 'download'));
  $('download-all').addEventListener('click', () => downloadAll());
  $('download-all-more').addEventListener('click', () => openFormatMenu($('download-all-more'), {
    title: t('Todo · {n} registros', { n: fmt(totalRows()) }),
    only: 'download',
    run: (action, exp) => downloadAll(exp),
  }));
  $('download-config').addEventListener('click', downloadConfig);
  $('copy-link').addEventListener('click', async () => {
    if (await writeClipboard(shareUrl())) {
      flashBtn($('copy-link'));
      toast(t('Enlace copiado: reproduce esta configuración y estos mismos datos.'));
    }
  });

  // Menú de formatos: teclado, clic fuera y recolocación.
  const menu = $('fmt-menu');
  menu.addEventListener('keydown', (ev) => {
    const items = [...menu.querySelectorAll('[role=menuitem]:not(:disabled)')];
    const i = items.indexOf(document.activeElement);
    const go = { ArrowDown: (i + 1) % items.length, ArrowUp: (i - 1 + items.length) % items.length, Home: 0, End: items.length - 1 }[ev.key];
    if (go !== undefined) {
      ev.preventDefault();
      items[go].focus();
    } else if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') {
      const row = document.activeElement.closest('.fmt-row');
      const btns = row ? [...row.querySelectorAll('[role=menuitem]:not(:disabled)')] : [];
      const j = btns.indexOf(document.activeElement) + (ev.key === 'ArrowRight' ? 1 : -1);
      if (btns[j]) {
        ev.preventDefault();
        btns[j].focus();
      }
    } else if (ev.key === 'Escape') {
      ev.preventDefault();
      ev.stopPropagation();
      closeFormatMenu(true);
    } else if (ev.key === 'Tab') closeFormatMenu(false);
  });
  document.addEventListener('mousedown', (ev) => {
    if (!menu.hidden && !menu.contains(ev.target) && ev.target.closest('[aria-haspopup=menu]') !== menuAnchor) closeFormatMenu(false);
    if ($('top-nav').classList.contains('open') && !ev.target.closest('.top')) toggleNav(false);
  });
  addEventListener('resize', () => closeFormatMenu(false));
  addEventListener('scroll', () => {
    if (!menu.hidden && menuAnchor) placeMenu(menu, menuAnchor);
  }, { passive: true });

  $('fd-close').addEventListener('click', () => $('fields-dialog').close());
  $('fd-done').addEventListener('click', () => $('fields-dialog').close());
  $('fd-search').addEventListener('input', filterPicker);
  $('fd-all').addEventListener('click', () => pickerAll(true));
  $('fd-none').addEventListener('click', () => pickerAll(false));

  $('theme-btn').addEventListener('click', toggleTheme);
  syncThemeButton();
  $('nav-toggle').addEventListener('click', () => toggleNav());
  $('settings-toggle').addEventListener('click', () => toggleSettings());
  // engranaje de la cabecera: lleva a la tabla de datos con sus ajustes abiertos
  $('config-btn').addEventListener('click', () => {
    toggleNav(false);
    toggleSettings(true);
    // la primera vez, el engranaje abre la guía; después solo lleva a los ajustes
    if (!tourSeen()) return openTour();
    $('tabla').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  document.querySelectorAll('a[data-open-table]').forEach((a) => a.addEventListener('click', (ev) => {
    ev.preventDefault();
    toggleNav(false);
    $('tabla').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }));
  $('top-nav').addEventListener('click', (ev) => {
    if (ev.target.closest('a')) toggleNav(false);
  });

  // Copiar los comandos de la terminal.
  document.querySelectorAll('.cmds li').forEach((li) => {
    const code = li.querySelector('code');
    const b = el('button', { type: 'button', class: 'row-btn cmd-copy', 'aria-label': t('Copiar el comando'), title: t('Copiar'), html: ICON.copy });
    b.addEventListener('click', async () => {
      if (await writeClipboard(code.textContent)) {
        flashBtn(b);
        toast(t('Comando copiado.'));
      }
    });
    li.append(b);
  });
}

function setMode(mode) {
  state.mode = mode;
  $('view-text').setAttribute('aria-pressed', String(mode === 'text'));
  $('view-table').setAttribute('aria-pressed', String(mode === 'table'));
  if (state.plan) renderOutput();
}

// ---------- arranque ----------
function fillSelects() {
  const keep = { country: $('country').value, format: $('format').value, page: $('page-size').value };
  $('country').replaceChildren(...countries.map((c) => el('option', { value: c.id, text: countryName(c) })));
  $('format').replaceChildren(...exporters.map((e) => el('option', { value: e.id, text: t(e.label) })));
  $('page-size').replaceChildren(...PAGE_SIZES.map((n) => el('option', { value: String(n), text: t('{n} por página', { n }) })));
  if (keep.country) $('country').value = keep.country;
  if (keep.format) $('format').value = keep.format;
  $('page-size').value = keep.page || '50';
}

// Cambio de idioma: textos marcados en el HTML (applyLang) y todo lo que pinta el JavaScript.
function setLang(lang, { save = true } = {}) {
  applyLang(lang);
  $('lang-select').value = currentLang();
  document.title = t('MockData · Generador de datos ficticios para QA');
  if (save) {
    try {
      localStorage.setItem(LANG_KEY, currentLang());
    } catch { /* sin almacenamiento */ }
    const url = new URL(location.href);
    if (currentLang() === 'es') url.searchParams.delete('lang');
    else url.searchParams.set('lang', currentLang());
    history.replaceState(null, '', url);
  }
}
function rowsLabels() {
  $('count-label').textContent = state.profile ? t('Filas de la tabla principal') : t('Filas');
  $('count-help').textContent = t('1 a {max}', { max: fmt(state.profile ? MAX_PROFILE_ROOT : MAX_BATCH) });
}
function relabel() {
  fillSelects();
  for (const p of presets) {
    const b = document.querySelector('[data-preset="' + p.id + '"]');
    if (b) b.textContent = t(p.label);
  }
  for (const p of profiles) {
    const b = document.querySelector('[data-profile="' + p.id + '"]');
    if (b) {
      b.textContent = t(p.label);
      b.title = p.description ? t(p.description) : '';
    }
  }
  $('picks').dataset.key = ''; // fuerza a repintar las tarjetas con los nombres nuevos
  setCountry(state.country, { keepFields: true });
  setTab(state.tab);
  rowsLabels();
  $('validity-help').textContent = t(VALIDITY_HELP[validity()]);
  updateSettingsSummary();
  syncThemeButton();
  renderChips();
  refresh();
  renderQuick();
  renderPerson();
}

function init() {
  setLang(detectLang(), { save: false });
  fillSelects();
  $('page-size').value = '50';
  buildPills();
  state.country = detected.code;
  defaultFields();
  const loaded = loadSettings();
  const fromSaved = loaded ? applyParams(loaded.params) : false;
  // primera visita (o ajustes sin semilla): semilla única con país, fecha, hora y un número aleatorio
  if (!loaded || !loaded.params.get('s')) $('seed').value = uniqueSeed(state.country);
  setCountry(state.country, { keepFields: fromSaved });
  if (!state.selected.size) defaultFields();
  $('validity-help').textContent = t(VALIDITY_HELP[validity()]);
  bind();
  updateSettingsSummary();
  const savedTab = loaded && loaded.params.get('tab');
  setTab(TABS.includes(savedTab) ? savedTab : 'dato');
  if (loaded && loaded.shared) setTimeout(() => toast(t('Enlace cargado: estos son los mismos datos que se compartieron.')), 300);
  renderChips();
  refresh();
  renderQuick();
  renderPerson();
  rowsLabels();
  initReveal();
}

init();
