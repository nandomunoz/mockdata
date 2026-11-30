import { zipStore } from '../core/zip.js';

// Hoja de cálculo Office Open XML mínima: una hoja "datos", cabecera en negrita y fija,
// cadenas en línea (sin sharedStrings). Números y booleanos conservan su tipo.
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG = 'http://schemas.openxmlformats.org/package/2006/relationships';
const HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const MAX_CELL = 32767; // límite de Excel por celda

const esc = (s) =>
  String(s)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

export function columnName(i) {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

function cell(ref, v, style) {
  if (v === null || v === undefined) return '';
  const s = style ? ' s="' + style + '"' : '';
  if (typeof v === 'number' && Number.isFinite(v)) return '<c r="' + ref + '"' + s + '><v>' + v + '</v></c>';
  if (typeof v === 'boolean') return '<c r="' + ref + '"' + s + ' t="b"><v>' + (v ? 1 : 0) + '</v></c>';
  return '<c r="' + ref + '"' + s + ' t="inlineStr"><is><t xml:space="preserve">' + esc(String(v).slice(0, MAX_CELL)) + '</t></is></c>';
}

function sheet(rows, columns) {
  const cols = columns.map((_, i) => columnName(i));
  const out = ['<row r="1">' + columns.map((c, i) => cell(cols[i] + '1', c, 1)).join('') + '</row>'];
  rows.forEach((r, j) => {
    const n = j + 2;
    out.push('<row r="' + n + '">' + columns.map((c, i) => cell(cols[i] + n, r[c])).join('') + '</row>');
  });
  return (
    HEAD +
    '<worksheet xmlns="' + MAIN + '"><sheetViews><sheetView workbookViewId="0">' +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
    '<sheetData>' + out.join('') + '</sheetData></worksheet>'
  );
}

const STYLES =
  HEAD +
  '<styleSheet xmlns="' + MAIN + '">' +
  '<fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>' +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills>' +
  '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
  '<cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs>' +
  '</styleSheet>';

// Nombre de hoja válido para Excel: sin []:*?/\ y como mucho 31 caracteres.
const sheetName = (s) => String(s).replace(/[[\]:*?/\\]/g, '_').slice(0, 31) || 'datos';

function workbook(sheets) {
  const n = sheets.length;
  const ids = sheets.map((_, i) => i + 1);
  return zipStore([
    {
      name: '[Content_Types].xml',
      data:
        HEAD +
        '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
        '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
        '<Default Extension="xml" ContentType="application/xml"/>' +
        '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
        ids.map((i) => '<Override PartName="/xl/worksheets/sheet' + i + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('') +
        '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
        '</Types>',
    },
    {
      name: '_rels/.rels',
      data: HEAD + '<Relationships xmlns="' + PKG + '"><Relationship Id="rId1" Type="' + REL + '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      data:
        HEAD + '<workbook xmlns="' + MAIN + '" xmlns:r="' + REL + '"><sheets>' +
        sheets.map((s, i) => '<sheet name="' + esc(sheetName(s.name)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>').join('') +
        '</sheets></workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      data:
        HEAD + '<Relationships xmlns="' + PKG + '">' +
        ids.map((i) => '<Relationship Id="rId' + i + '" Type="' + REL + '/worksheet" Target="worksheets/sheet' + i + '.xml"/>').join('') +
        '<Relationship Id="rId' + (n + 1) + '" Type="' + REL + '/styles" Target="styles.xml"/>' +
        '</Relationships>',
    },
    { name: 'xl/styles.xml', data: STYLES },
    ...sheets.map((s, i) => ({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: sheet(s.rows, s.columns) })),
  ]);
}

export default {
  id: 'xlsx',
  label: 'Excel (XLSX)',
  ext: 'xlsx',
  mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  binary: true,
  serialize: (rows, { columns }) => workbook([{ name: 'datos', columns, rows }]),
  // Una hoja por tabla.
  dataset: (tables) => workbook(tables),
};
