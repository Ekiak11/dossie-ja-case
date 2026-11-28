const test = require('node:test');
const assert = require('node:assert');
const { dvValido, extrairCnpj, formatarCnpj } = require('../src/cnpj');

test('valida CNPJ numérico conhecido', () => {
  assert.ok(dvValido('11222333000181'));
  assert.ok(!dvValido('11222333000182'));
});

test('rejeita sequência repetida', () => {
  assert.ok(!dvValido('11111111111111'));
});

test('valida CNPJ alfanumérico (exemplo da Receita Federal)', () => {
  assert.ok(dvValido('12ABC34501DE35'));
});

test('extrai CNPJ formatado do meio de uma frase', () => {
  const r = extrairCnpj('oi, quero ver a empresa 11.222.333/0001-81 por favor');
  assert.strictEqual(r.cnpj, '11222333000181');
});

test('marca como inválido quando o DV não bate', () => {
  const r = extrairCnpj('11.222.333/0001-82');
  assert.strictEqual(r.cnpj, null);
  assert.ok(r.invalido);
});

test('formata para exibição', () => {
  assert.strictEqual(formatarCnpj('11222333000181'), '11.222.333/0001-81');
});
