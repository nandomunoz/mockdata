// <md-field-search>: el buscador de campos de la cabecera: un combobox (WAI-ARIA) con pastilla del campo elegido,
// botón de borrar, atajo Ctrl/⌘ K y una lista de sugerencias agrupada. LUZ solo trae un buscador de páginas del
// sitio (<luz-search>, que lee un índice JSON de enlaces), no un selector de campos, por eso este es propio.
//
// Light DOM, sin Shadow DOM: el CSS de la página (.search-row .search …) y las traducciones (data-i18n) siguen valiendo,
// y los id (search, sugg, search-pill…) se conservan porque main.js los usa. Va con class="search" (display: contents).
//
// API:
//   getOptions   función que devuelve las opciones: [{ id, group, label, hint, haystack, badge }]. Se llama cada vez
//                que se abre o cambia la lista, porque depende del país, del idioma y de los campos ya elegidos.
//                haystack = texto donde se busca (sin normalizar); badge = marca «en la tabla».
//   listDisabled si es true, la lista no se abre (en la pestaña Perfil el buscador solo filtra).
//   open() / close() / isOpen / input
// Eventos:
//   md-choose    { detail: { id } }  se eligió una opción (con clic o Intro); el campo ya está vacío y la lista cerrada.
// El evento 'input' del campo no lo trata el componente: cambia según la pestaña y lo gestiona main.js.
import { t } from '../i18n.js';

const norm = (s) => String(s).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const optId = (id) => 'opt-' + id.replace(/\./g, '-');
const h = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined) continue;
    if (k === 'text') n.textContent = v;
    else n.setAttribute(k, v);
  }
  n.append(...kids.filter(Boolean));
  return n;
};

export class MdFieldSearch extends HTMLElement {
  getOptions = () => [];
  #disabled = false;
  #matches = [];
  #active = -1;

  // En la pestaña Perfil la lista no se abre y el campo solo filtra: deja de ser un combobox para los lectores de pantalla.
  get listDisabled() { return this.#disabled; }
  set listDisabled(v) {
    this.#disabled = Boolean(v);
    const input = this.input;
    if (!input) return;
    if (this.#disabled) {
      input.setAttribute('role', 'searchbox');
      for (const a of ['aria-controls', 'aria-expanded', 'aria-autocomplete', 'aria-activedescendant']) input.removeAttribute(a);
    } else {
      input.setAttribute('role', 'combobox');
      input.setAttribute('aria-controls', 'suggestions');
      input.setAttribute('aria-expanded', String(this.isOpen));
      input.setAttribute('aria-autocomplete', 'list');
    }
  }

  get input() { return this.querySelector('#search'); }
  get isOpen() { return !this.querySelector('#sugg').hidden; }

  connectedCallback() {
    if (this.firstElementChild) return; // ya pintado
    this.innerHTML =
      '<svg class="search-ico" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5"></circle><path d="m16 16 4.5 4.5"></path></svg>' +
      '<label class="visually-hidden" id="search-label" for="search" data-i18n>Buscar campos</label>' +
      '<span class="search-pill" id="search-pill" hidden><span class="search-pill-text" id="search-pill-text"></span><button type="button" class="search-pill-x" id="search-pill-x" aria-label="Quitar el campo elegido" title="Quitar" data-i18n-attr="aria-label title"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg></button></span>' +
      '<input id="search" type="text" role="combobox" aria-expanded="false" aria-controls="suggestions" aria-autocomplete="list" aria-keyshortcuts="Control+K Meta+K" autocomplete="off" spellcheck="false" placeholder="Busca un campo: dni, email, iban, sku..." data-i18n-attr="placeholder">' +
      '<button type="button" class="search-clear" id="search-clear" aria-label="Borrar búsqueda" title="Borrar búsqueda" data-i18n-attr="aria-label title"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"></path></svg></button>' +
      '<kbd class="hint" id="search-hint" aria-hidden="true">Ctrl K</kbd>' +
      '<span class="visually-hidden" id="sugg-status" role="status"></span>' +
      '<div class="sugg" id="sugg" hidden>' +
        '<ul id="suggestions" class="suggestions" role="listbox" aria-label="Campos" data-i18n-attr="aria-label"></ul>' +
        '<div class="sugg-more" id="sugg-more" hidden>↓ <span id="sugg-more-n"></span></div>' +
        '<div class="sugg-foot"><span id="sugg-count"></span><span class="keys" data-i18n-html><kbd>↑</kbd><kbd>↓</kbd> navegar <kbd>↵</kbd> elegir <kbd>Esc</kbd> cerrar</span></div>' +
      '</div>';

    const input = this.input;
    this.listDisabled = this.#disabled; // si main.js lo fijó antes de que se pintara
    input.addEventListener('focus', () => this.open());
    input.addEventListener('click', () => { if (!this.isOpen) this.open(); });
    input.addEventListener('blur', () => this.close());
    this.querySelector('#suggestions').addEventListener('scroll', () => this.#updateMore());
    input.addEventListener('keydown', (ev) => this.#onKey(ev));
  }

  #onKey(ev) {
    const last = this.#matches.length - 1;
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      if (!this.isOpen) return this.open();
      if (!this.#matches.length) return;
      this.#active = this.#active < last ? this.#active + 1 : 0;
      this.#syncActive(true);
      this.#updateMore();
    } else if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      if (!this.#matches.length) return;
      this.#active = this.#active > 0 ? this.#active - 1 : last;
      this.#syncActive(true);
      this.#updateMore();
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      if (this.isOpen) this.#choose(this.#active);
    } else if (ev.key === 'Escape') this.close();
  }

  open() {
    if (this.listDisabled) return this.close();
    this.querySelector('#sugg').hidden = false;
    this.input.setAttribute('aria-expanded', 'true');
    this.#render();
  }

  close() {
    this.querySelector('#sugg').hidden = true;
    if (!this.#disabled) this.input.setAttribute('aria-expanded', 'false'); // un searchbox no lleva aria-expanded
    this.input.removeAttribute('aria-activedescendant');
    this.querySelector('#sugg-status').textContent = '';
  }

  #render() {
    const list = this.querySelector('#suggestions');
    const raw = this.input.value.trim();
    const q = norm(raw);
    const pool = this.getOptions();
    this.#matches = pool.filter((o) => !q || norm(o.haystack).includes(q));
    // Con el campo vacío no se preselecciona nada (Intro no elige a ciegas y el lector no anuncia una opción al enfocar);
    // al escribir, la primera coincidencia queda activa.
    this.#active = this.#matches.length && q ? 0 : -1;
    list.replaceChildren();
    this.querySelector('#sugg-count').textContent = q
      ? t('{n} de {total} campos', { n: this.#matches.length, total: pool.length })
      : t('{n} campos', { n: pool.length });
    const none = t('Ningún campo coincide con «{q}»', { q: raw });
    if (!this.#matches.length) list.append(h('li', { class: 'none', role: 'presentation', text: none }));
    this.querySelector('#sugg-status').textContent = this.#matches.length ? this.querySelector('#sugg-count').textContent : none; // lo anuncia el lector
    let group = '';
    this.#matches.forEach((o, i) => {
      if (o.group !== group) {
        group = o.group;
        list.append(h('li', { class: 'group', role: 'presentation', text: group }));
      }
      const li = h('li', { id: optId(o.id), class: 'opt', role: 'option', 'aria-selected': 'false' },
        h('span', { class: 'opt-name' }, document.createTextNode(o.label), o.badge ? h('span', { class: 'in-table', text: t('en la tabla') }) : null),
        h('small', { text: o.hint }));
      li.addEventListener('mousedown', (ev) => ev.preventDefault());
      li.addEventListener('mousemove', () => {
        if (this.#active !== i) {
          this.#active = i;
          this.#syncActive(false);
        }
      });
      li.addEventListener('click', () => this.#choose(i));
      list.append(li);
    });
    list.scrollTop = 0;
    this.#syncActive(false);
    this.#updateMore();
  }

  #syncActive(scroll) {
    const opts = [...this.querySelectorAll('#suggestions [role=option]')];
    opts.forEach((li, i) => {
      li.setAttribute('aria-selected', i === this.#active ? 'true' : 'false');
      if (i === this.#active && scroll !== false) li.scrollIntoView({ block: 'nearest' });
    });
    if (this.#active >= 0) this.input.setAttribute('aria-activedescendant', optId(this.#matches[this.#active].id));
    else this.input.removeAttribute('aria-activedescendant');
  }

  #updateMore() {
    const list = this.querySelector('#suggestions');
    let n = 0;
    const edge = list.scrollTop + list.clientHeight;
    list.querySelectorAll('[role=option]').forEach((li) => {
      if (li.offsetTop + li.offsetHeight > edge + 2) n++;
    });
    this.querySelector('#sugg-more-n').textContent = t('{n} más', { n });
    this.querySelector('#sugg-more').hidden = n === 0;
  }

  #choose(i) {
    const o = this.#matches[i];
    if (!o) return;
    this.input.value = '';
    this.close();
    this.dispatchEvent(new CustomEvent('md-choose', { detail: { id: o.id } }));
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('md-field-search')) customElements.define('md-field-search', MdFieldSearch);
