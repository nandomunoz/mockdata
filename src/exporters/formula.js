// Inyección de fórmulas (CSV/TSV): Excel y LibreOffice ejecutan las celdas que empiezan por = + - @ o tabulador.
// Se les antepone «'» para que se lean como texto. Los números con signo (-12,5, +34 600 11 22 33) se dejan igual.
const FORMULA = /^[=+\-@\t\r]/;
const NUMERIC = /^[+-]?[\d\s.,()-]*$/;

export const neutralize = (s) => (FORMULA.test(s) && !NUMERIC.test(s) ? "'" + s : s);
