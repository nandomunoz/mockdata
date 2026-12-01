// Animaciones discretas: las secciones aparecen al llegar a ellas y el valor generado se ilumina al cambiar.
// Solo con prefers-reduced-motion: no-preference; sin JavaScript todo se ve desde el principio.
const calm = () => !matchMedia('(prefers-reduced-motion: no-preference)').matches;

export function initReveal() {
  if (calm() || !('IntersectionObserver' in window)) return;
  const items = document.querySelectorAll('main > section:not(.hero) > :is(h2, .table-head, .lede, .grid, .how-grid, details, .dataset)');
  document.documentElement.classList.add('motion');
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      e.target.classList.add('in');
      io.unobserve(e.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach((el, i) => {
    el.classList.add('reveal');
    el.style.setProperty('--d', (i % 4) * 60 + 'ms');
    io.observe(el);
  });
}

/** Ilumina un momento un elemento cuyo contenido acaba de cambiar (valor nuevo, perfil nuevo). */
export function flash(el) {
  if (!el || calm()) return;
  el.classList.remove('flash');
  void el.offsetWidth;
  el.classList.add('flash');
}
