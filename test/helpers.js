// Validadores que solo usan los tests.
export { isValidNhs } from '../src/core/checksums.js';
import { isValidLuhn } from '../src/core/checksums.js';
export const isLuhnish = (s) => isValidLuhn(s);
export const isValidImei = (s) => /^\d{15}$/.test(s) && isValidLuhn(s);
