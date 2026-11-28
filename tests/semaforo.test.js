const test = require('node:test');
const assert = require('node:assert');
const { avaliarSemaforo } = require('../src/semaforo');

const HOJE = new Date('2026-11-28T12:00:00Z');
const ok = { status: 'ok', itens: [] };

const empresaLimpa = () => ({
  cadastro: { situacao: 'ATIVA', abertura: '2015-03-10', porte: 'DEMAIS', capital_social: 200000 },
  processos: { status: 'ok', lista: [] },
  sancoes: { ...ok },
  divida_ativa: { ...ok },
});

test('verde: ativa há mais de 1 ano, sem alertas', () => {
  assert.strictEqual(avaliarSemaforo(empresaLimpa(), HOJE).cor, 'verde');
});

test('vermelho: CNPJ inapto', () => {
  const d = empresaLimpa();
  d.cadastro.situacao = 'INAPTA';
  assert.strictEqual(avaliarSemaforo(d, HOJE).cor, 'vermelho');
});

test('vermelho: sanção ativa', () => {
  const d = empresaLimpa();
  d.sancoes.itens = [{ fonte: 'CEIS', fim: '2027-06-01' }];
  assert.strictEqual(avaliarSemaforo(d, HOJE).cor, 'vermelho');
});

test('sanção vencida não pesa', () => {
  const d = empresaLimpa();
  d.sancoes.itens = [{ fonte: 'CEIS', fim: '2024-01-01' }];
  assert.strictEqual(avaliarSemaforo(d, HOJE).cor, 'verde');
});

test('vermelho: execução fiscal recente como ré', () => {
  const d = empresaLimpa();
  d.processos.lista = [{ polo_empresa: 'PASSIVE', classe: 'Execução Fiscal', distribuicao: '2026-05-02' }];
  assert.strictEqual(avaliarSemaforo(d, HOJE).cor, 'vermelho');
});

test('execução fiscal com mais de 12 meses não acende o vermelho', () => {
  const d = empresaLimpa();
  d.processos.lista = [{ polo_empresa: 'PASSIVE', classe: 'Execução Fiscal', distribuicao: '2019-05-02' }];
  assert.strictEqual(avaliarSemaforo(d, HOJE).cor, 'verde');
});

test('amarelo: empresa com menos de 1 ano', () => {
  const d = empresaLimpa();
  d.cadastro.abertura = '2026-06-01';
  assert.strictEqual(avaliarSemaforo(d, HOJE).cor, 'amarelo');
});

test('amarelo: capital social baixo para EPP', () => {
  const d = empresaLimpa();
  d.cadastro.porte = 'EMPRESA DE PEQUENO PORTE';
  d.cadastro.capital_social = 5000;
  assert.strictEqual(avaliarSemaforo(d, HOJE).cor, 'amarelo');
});

test('amarelo: dívida ativa da União', () => {
  const d = empresaLimpa();
  d.divida_ativa = { status: 'ok', consta: true, qtd_inscricoes: 2 };
  assert.strictEqual(avaliarSemaforo(d, HOJE).cor, 'amarelo');
});

test('amarelo: processo cível como ré', () => {
  const d = empresaLimpa();
  d.processos.lista = [{ polo_empresa: 'PASSIVE', area: 'Cível', classe: 'Procedimento Comum', distribuicao: '2022-01-01' }];
  assert.strictEqual(avaliarSemaforo(d, HOJE).cor, 'amarelo');
});

test('fonte fora do ar nunca resulta em verde', () => {
  const d = empresaLimpa();
  d.sancoes = { status: 'indisponivel', itens: [] };
  const r = avaliarSemaforo(d, HOJE);
  assert.strictEqual(r.cor, 'amarelo');
  assert.match(r.motivos[0], /Não foi possível consultar sanções/);
});

test('vermelho lista também os motivos amarelos', () => {
  const d = empresaLimpa();
  d.cadastro.situacao = 'BAIXADA';
  d.cadastro.abertura = '2026-06-01';
  const r = avaliarSemaforo(d, HOJE);
  assert.strictEqual(r.cor, 'vermelho');
  assert.strictEqual(r.motivos.length, 2);
});
