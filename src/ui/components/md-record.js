// <md-record>: la estructura de una ficha de registro (cabecera con avatar y acciones, índice de categorías,
// relaciones, cuerpo y aviso de «sin resultados»). Se usa dos veces, en la pestaña Perfil y en el cajón de una fila,
// y antes el marcado estaba copiado en index.html.
//
// Solo pone el esqueleto. El contenido lo pinta renderRecordInto() de main.js buscando los data-r="…", así que
// esos nombres (avatar, title, sub, index, rel, body, empty) y data-act (export, copy, again) no se pueden cambiar.
// Light DOM, sin Shadow DOM: el CSS de la página y las traducciones (data-i18n-attr) siguen valiendo.
// Atributos:
//   heading-id  id del título (lo usa aria-labelledby del cajón)
//   heading     texto inicial del título (en el cajón va vacío)
//   again       si está, añade el botón «Otro perfil»
const SVG = (inner) => '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
const ICONS = {
  export: SVG('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"></path>'),
  copy: SVG('<rect x="9" y="9" width="11" height="11" rx="2"></rect><path d="M15 9V5.5A1.5 1.5 0 0 0 13.5 4h-8A1.5 1.5 0 0 0 4 5.5v8A1.5 1.5 0 0 0 5.5 15H9"></path>'),
  again: SVG('<path d="M20 11a8 8 0 0 0-14.5-4.2L4 9"></path><path d="M4 4v5h5"></path><path d="M4 13a8 8 0 0 0 14.5 4.2L20 15"></path><path d="M20 20v-5h-5"></path>'),
};

const button = (act, label, tip, primary) =>
  '<button type="button" class="ibtn' + (primary ? ' primary' : '') + '" data-act="' + act + '" aria-label="' + label + '" data-tip="' + tip + '"' +
  (act === 'export' ? ' aria-haspopup="menu" aria-expanded="false"' : '') + ' data-i18n-attr="aria-label data-tip">' + ICONS[act] + '</button>';

export class MdRecord extends HTMLElement {
  connectedCallback() {
    if (this.firstElementChild) return; // ya pintada (el elemento se movió o se volvió a conectar)
    this.innerHTML =
      '<div class="p-head">' +
        '<div class="p-avatar" data-r="avatar" aria-hidden="true"></div>' +
        '<div class="p-id"><h2 data-r="title"></h2><p class="p-sub" data-r="sub"></p></div>' +
        '<div class="p-actions">' +
          button('export', 'Copiar o descargar en otro formato', 'Exportar') +
          button('copy', 'Copiar JSON', 'Copiar JSON', true) +
          (this.hasAttribute('again') ? button('again', 'Otro perfil', 'Otro perfil') : '') +
        '</div>' +
      '</div>' +
      '<nav class="p-index" data-r="index" aria-label="Categorías" data-i18n-attr="aria-label"></nav>' +
      '<div data-r="rel"></div>' +
      '<div class="p-body" data-r="body"></div>' +
      '<p class="p-empty" data-r="empty" role="status" data-i18n hidden>Ningún dato coincide.</p>';
    const h = this.querySelector('[data-r="title"]');
    if (this.hasAttribute('heading-id')) h.id = this.getAttribute('heading-id');
    h.textContent = this.getAttribute('heading') || '';
  }
}

if (typeof customElements !== 'undefined' && !customElements.get('md-record')) customElements.define('md-record', MdRecord);
