// Banderas en SVG (los emojis de bandera no se pintan en Windows).
const flag = (body) => '<svg viewBox="0 0 30 20" width="24" height="16" aria-hidden="true" focusable="false">' + body + '</svg>';
const h3 = (a, b, c) => flag('<rect width="30" height="20" fill="' + a + '"/><rect y="6.67" width="30" height="6.67" fill="' + b + '"/><rect y="13.33" width="30" height="6.67" fill="' + c + '"/>');
const v3 = (a, b, c) => flag('<rect width="10" height="20" fill="' + a + '"/><rect x="10" width="10" height="20" fill="' + b + '"/><rect x="20" width="10" height="20" fill="' + c + '"/>');
const usStripes = Array.from({ length: 6 }, (_, k) => '<rect y="' + ((20 / 13) * (2 * k + 1)).toFixed(2) + '" width="30" height="1.54" fill="#fff"/>').join('');

export const FLAGS = {
  sa: flag('<rect width="30" height="20" fill="#006c35"/><rect x="8" y="6" width="14" height="3" rx="1" fill="#fff"/><path d="M8 13h14l-2 1.5" stroke="#fff" stroke-width="1.2" fill="none"/>'),
  ae: flag('<rect width="30" height="20" fill="#00732f"/><rect y="6.67" width="30" height="6.67" fill="#fff"/><rect y="13.33" width="30" height="6.67" fill="#000"/><rect width="8" height="20" fill="#ff0000"/>'),
  eg: flag('<rect width="30" height="20" fill="#ce1126"/><rect y="6.67" width="30" height="6.67" fill="#fff"/><rect y="13.33" width="30" height="6.67" fill="#000"/><circle cx="15" cy="10" r="2" fill="#c09300"/>'),
  ma: flag('<rect width="30" height="20" fill="#c1272d"/><path d="M15 5.5l1.3 4h4.2l-3.4 2.5 1.3 4-3.4-2.5-3.4 2.5 1.3-4-3.4-2.5h4.2z" fill="none" stroke="#006233" stroke-width=".9"/>'),
  es: flag('<rect width="30" height="20" fill="#c60b1e"/><rect y="5" width="30" height="10" fill="#ffc400"/>'),
  us: flag('<rect width="30" height="20" fill="#b22234"/>' + usStripes + '<rect width="13" height="10.77" fill="#3c3b6e"/>'),
  gb: flag('<rect width="30" height="20" fill="#012169"/><path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4"/><path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.4"/><path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6"/><path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="3.4"/>'),
  mx: flag('<rect width="10" height="20" fill="#006847"/><rect x="10" width="10" height="20" fill="#fff"/><rect x="20" width="10" height="20" fill="#ce1126"/><circle cx="15" cy="10" r="2.2" fill="#8c6d2c"/>'),
  ar: flag('<rect width="30" height="20" fill="#74acdf"/><rect y="6.67" width="30" height="6.67" fill="#fff"/><circle cx="15" cy="10" r="2" fill="#f6b40e"/>'),
  co: flag('<rect width="30" height="10" fill="#fcd116"/><rect y="10" width="30" height="5" fill="#003893"/><rect y="15" width="30" height="5" fill="#ce1126"/>'),
  cl: flag('<rect width="30" height="20" fill="#fff"/><rect y="10" width="30" height="10" fill="#d52b1e"/><rect width="10" height="10" fill="#0039a6"/><circle cx="5" cy="5" r="1.6" fill="#fff"/>'),
  fr: v3('#0055a4', '#fff', '#ef4135'),
  de: h3('#000', '#dd0000', '#ffce00'),
  br: flag('<rect width="30" height="20" fill="#009c3b"/><path d="M15 2.5 27 10 15 17.5 3 10z" fill="#ffdf00"/><circle cx="15" cy="10" r="4.2" fill="#002776"/>'),
};
