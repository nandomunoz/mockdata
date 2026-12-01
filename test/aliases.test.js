import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aliasText } from '../src/ui/aliases.js';

test('los documentos de identidad se encuentran con el nombre de cualquier país', () => {
  for (const id of ['persona.documento', 'documentos.dni', 'documentos.ssn', 'documentos.nino']) {
    for (const q of ['id', 'dni', 'cni', 'cedula', 'curp', 'rut', 'cpf', 'ssn', 'identidad']) assert.ok(aliasText(id).includes(q), id + ' ← ' + q);
  }
});

test('sinónimos de otros campos y campos sin alias', () => {
  assert.ok(aliasText('persona.telefono').includes('celular'));
  assert.ok(aliasText('direccion.codigo_postal').includes('zip'));
  assert.equal(aliasText('no.existe'), '');
});
