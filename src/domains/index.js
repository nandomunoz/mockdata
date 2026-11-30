import persona from './persona.js';
import direccion from './direccion.js';
import documentos from './documentos.js';
import empresa from './empresa.js';
import finanzas from './finanzas.js';
import internet from './internet.js';
import comercio from './comercio.js';
import fechas from './fechas.js';
import salud from './salud.js';
import telecom from './telecom.js';
import empleo from './empleo.js';

export const categories = [persona, direccion, documentos, empresa, empleo, finanzas, comercio, salud, telecom, fechas, internet];

const byId = new Map();
for (const cat of categories) for (const field of cat.fields) byId.set(cat.id + '.' + field.key, field);

// Campo por su identificador "categoria.campo".
export const findField = (id) => byId.get(id);
export const isAvailable = (field, country) => !field.available || field.available(country);
