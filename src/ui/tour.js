// Guía paso a paso por la «Tabla de datos», con driver.js (copia local en assets/vendor/driver.js, MIT).
// Se carga solo cuando hace falta. Se abre con el botón «Guía paso a paso» de la sección o, la primera
// vez, con el engranaje de la cabecera. Siempre se puede saltar (botón «Saltar guía», × o Esc).
import { t } from './i18n.js';

export const TOUR_KEY = 'mockdata-guia';
let loading = null;

function loadDriver() {
  if (!loading) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = new URL('../../assets/vendor/driver.js/driver.css', import.meta.url).href;
    document.head.append(css);
    loading = import('../../assets/vendor/driver.js/driver.js.mjs');
  }
  return loading;
}

export const tourSeen = () => {
  try {
    return localStorage.getItem(TOUR_KEY) === 'vista';
  } catch {
    return true; // sin almacenamiento no se insiste
  }
};
const markSeen = () => {
  try {
    localStorage.setItem(TOUR_KEY, 'vista');
  } catch { /* sin almacenamiento */ }
};

const field = (id) => () => document.getElementById(id)?.closest('.field, fieldset') || document.getElementById(id);

function steps() {
  return [
    { element: '#tabla-title', popover: { title: t('Tabla de datos'), description: t('Aquí generas muchas filas de datos ficticios de una vez. Te enseño cómo, paso a paso.') } },
    { element: '#preset-pills', popover: { title: t('1. Empieza por una plantilla'), description: t('Carga de golpe los campos típicos de usuarios, clientes, pedidos o pagos. Luego puedes cambiarlos.') } },
    { element: '#profile-pills', popover: { title: t('O por un perfil relacional'), description: t('Genera varias tablas enlazadas, como clientes → pedidos → líneas, con claves foráneas coherentes.') } },
    { element: field('country'), popover: { title: t('2. País'), description: t('Nombres, direcciones, teléfonos, cuentas y documentos siguen al país que elijas.') } },
    { element: field('count'), popover: { title: t('3. Filas'), description: t('Cuántos registros quieres en cada lote (hasta 10.000). Con «Lotes» generas varios de golpe.') } },
    { element: field('format'), popover: { title: t('4. Formato'), description: t('JSON, CSV, SQL, Excel, Parquet… hasta 20 formatos, listos para importar en tu herramienta.') } },
    { element: field('validity-help'), popover: { title: t('5. Validez'), description: t('«Seguros» (recomendado): formato correcto pero imposibles. «Válidos» pasan el control oficial y «Inválidos» fallan a propósito.') } },
    { element: field('seed'), popover: { title: t('6. Semilla'), description: t('Con la misma semilla salen los mismos datos, para reproducir un fallo. El dado crea una nueva.') } },
    { element: '#fields-box', popover: { title: t('7. Campos'), description: t('Quita un campo con su × o pulsa «Añadir campos» para elegir entre más de 90.') } },
    { element: '#out', popover: { title: t('8. Resultado'), description: t('Míralo como texto o como tabla, cópialo o descárgalo. Pulsa una fila para ver su ficha.') } },
    { element: '.out-foot', popover: { title: t('9. Llévatelo'), description: t('«Descargar todo» genera todos los lotes, «Config CLI» guarda la configuración para la terminal y «Copiar enlace» la comparte.') } },
  ].filter((s) => typeof s.element === 'function' ? s.element() : document.querySelector(s.element));
}

/** Abre la guía. before(): prepara la página (abre los ajustes plegados en móvil, etc.). */
export async function startTour(before) {
  const { driver } = await loadDriver();
  before?.();
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const tour = driver({
    steps: steps(),
    showProgress: true,
    animate: !reduce,
    smoothScroll: !reduce,
    allowClose: true,
    overlayOpacity: 0.6,
    stagePadding: 6,
    popoverClass: 'md-tour',
    nextBtnText: t('Siguiente'),
    prevBtnText: t('Anterior'),
    doneBtnText: t('Terminar'),
    progressText: t('{{current}} de {{total}}'),
    onPopoverRender: (popover) => {
      // botón visible para saltar la guía en cualquier paso (además de × y Esc)
      const skip = document.createElement('button');
      skip.type = 'button';
      skip.className = 'md-tour-skip';
      skip.textContent = t('Saltar guía');
      skip.addEventListener('click', () => tour.destroy());
      popover.footerButtons.prepend(skip);
      popover.closeButton.setAttribute('aria-label', t('Cerrar la guía'));
    },
    onDestroyed: markSeen,
  });
  tour.drive();
}
