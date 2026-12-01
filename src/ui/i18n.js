// Idiomas de la interfaz: español (origen), inglés y árabe (de derecha a izquierda).
// El texto en español es la clave: t('Copiar') busca 'Copiar' en el diccionario del idioma activo y,
// si no está, devuelve el español. Así una cadena sin traducir nunca deja un hueco.
//
// En el HTML basta con marcar el elemento:
//   data-i18n        → se traduce su texto
//   data-i18n-html   → se traduce su HTML (enlaces, <strong>, <kbd>…), siempre de nuestros diccionarios
//   data-i18n-attr="title aria-label placeholder" → se traducen esos atributos
// El original en español se guarda la primera vez, para poder volver a él o pasar a otro idioma.
import en from './i18n/en.js';
import ar from './i18n/ar.js';

export const LANGS = [
  { id: 'es', name: 'Español', dir: 'ltr' },
  { id: 'en', name: 'English', dir: 'ltr' },
  { id: 'ar', name: 'العربية', dir: 'rtl' },
];
const DICTS = { es: {}, en, ar };
export const LANG_KEY = 'mockdata-lang';
let lang = 'es';

export const currentLang = () => lang;

/** Traduce un texto en español; {nombre} se sustituye por vars.nombre. */
export function t(es, vars) {
  let s = (DICTS[lang] && DICTS[lang][es]) || es;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}

/** Idioma inicial: ?lang= en la URL, luego la elección guardada, luego el del navegador; si no, español. */
export function detectLang() {
  const ok = (l) => LANGS.some((x) => x.id === l);
  const fromUrl = new URLSearchParams(location.search).get('lang');
  if (ok(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (ok(saved)) return saved;
  } catch { /* sin almacenamiento */ }
  for (const l of navigator.languages || [navigator.language || 'es']) {
    const base = String(l).slice(0, 2).toLowerCase();
    if (ok(base)) return base;
  }
  return 'es';
}

const ORIG_TEXT = new WeakMap();
const ORIG_ATTR = new WeakMap();

/** Aplica el idioma al documento: lang, dir y todo lo marcado con data-i18n*. */
export function applyLang(next, root = document) {
  lang = DICTS[next] ? next : 'es';
  const info = LANGS.find((x) => x.id === lang);
  document.documentElement.lang = lang;
  document.documentElement.dir = info.dir;
  root.querySelectorAll('[data-i18n], [data-i18n-html]').forEach((el) => {
    const html = el.hasAttribute('data-i18n-html');
    if (!ORIG_TEXT.has(el)) ORIG_TEXT.set(el, (html ? el.innerHTML : el.textContent).trim().replace(/\s+/g, ' '));
    const src = ORIG_TEXT.get(el);
    if (html) el.innerHTML = t(src);
    else el.textContent = t(src);
  });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    if (!ORIG_ATTR.has(el)) {
      const o = {};
      for (const a of el.getAttribute('data-i18n-attr').split(/\s+/)) if (el.hasAttribute(a)) o[a] = el.getAttribute(a);
      ORIG_ATTR.set(el, o);
    }
    for (const [a, v] of Object.entries(ORIG_ATTR.get(el))) el.setAttribute(a, t(v));
  });
}

/** Nombre de un país en el idioma activo (Intl), con el nombre en español como respaldo. */
const regionNames = {};
export function countryName(country) {
  if (lang === 'es') return country.name;
  try {
    regionNames[lang] ||= new Intl.DisplayNames([lang], { type: 'region' });
    return regionNames[lang].of(country.id.toUpperCase()) || country.name;
  } catch {
    return country.name;
  }
}
