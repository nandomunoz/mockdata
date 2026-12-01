import es from './es.js';
import us from './us.js';
import gb from './gb.js';
import mx from './mx.js';
import ar from './ar.js';
import co from './co.js';
import cl from './cl.js';
import fr from './fr.js';
import de from './de.js';
import br from './br.js';
import sa from './sa.js';
import ae from './ae.js';
import eg from './eg.js';
import ma from './ma.js';

// Países de nivel básico: datos con patrones fijos; ignoran el modo de validez (siempre "safe").
const TIMEZONES = {
  mx: 'America/Mexico_City',
  ar: 'America/Argentina/Buenos_Aires',
  co: 'America/Bogota',
  cl: 'America/Santiago',
  fr: 'Europe/Paris',
  de: 'Europe/Berlin',
  br: 'America/Sao_Paulo',
  sa: 'Asia/Riyadh',
  ae: 'Asia/Dubai',
  eg: 'Africa/Cairo',
  ma: 'Africa/Casablanca',
};

function basic(l) {
  const postalPattern = l.postal;
  const phonePattern = l.phone;
  return {
    ...l,
    level: 'basic',
    timezone: TIMEZONES[l.id],
    taxId: (rng) => rng.pattern(l.taxPattern),
    account: (rng) => rng.pattern(l.account),
    accountLabel: l.accountKind,
    places: l.places.map(([city, region]) => ({ city, region })),
    postal: (rng) => rng.pattern(postalPattern),
    phone: (rng) => {
      const n = rng.pattern(phonePattern);
      return { national: n.replace(/\D/g, ''), display: '+' + l.callingCode + ' ' + n };
    },
    docs: [{ id: 'documento', label: l.id_doc.label, make: (rng) => l.id_doc.make(rng) }],
  };
}

export const countries = [es, us, gb, ...[mx, ar, co, cl, fr, de, br, sa, ae, eg, ma].map(basic)];

export const countryById = (id) => countries.find((c) => c.id === id);
