// Semilla única por defecto: país + fecha + hora + un número aleatorio.
// Así dos personas que abren la página no obtienen los mismos datos, y la semilla sigue siendo
// legible y reproducible (se guarda y se comparte como cualquier otra).
// Ejemplo: "es-20261201-070652-k3f9x2".
const pad = (n, w = 2) => String(n).padStart(w, '0');

export function uniqueSeed(countryCode = 'xx', date = new Date(), random = randomPart()) {
  const day = date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate());
  const time = pad(date.getHours()) + pad(date.getMinutes()) + pad(date.getSeconds());
  return String(countryCode).toLowerCase() + '-' + day + '-' + time + '-' + random;
}

// 6 caracteres en base 36 de un número aleatorio criptográfico (unos 2 000 millones de combinaciones).
export function randomPart() {
  const a = new Uint32Array(1);
  globalThis.crypto.getRandomValues(a);
  return (a[0] % 36 ** 6).toString(36).padStart(6, '0');
}
