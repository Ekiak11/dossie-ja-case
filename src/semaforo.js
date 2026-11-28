// Semáforo de risco do Dossiê Já.
//
// Regras fixas, iguais para toda empresa, publicadas no site do produto.
// Extraído do nó "Montar dossiê" do workflow 03 (n8n) para uma função pura e testável.
//
// Entrada: objeto normalizado pela etapa de consulta de dados
//   { cadastro, processos, sancoes, divida_ativa }
// Saída: { cor: 'verde' | 'amarelo' | 'vermelho', motivos: string[] }

const MESES_RECENTE = 12; // "execução recente" = distribuída nos últimos 12 meses
const CAPITAL_MINIMO = { ME: 1000, EPP: 10000, DEMAIS: 50000 }; // capital baixo para o porte

function mesesDesde(data, hoje) {
  if (!data) return null;
  const x = new Date(data);
  if (isNaN(x)) return null;
  return (hoje.getFullYear() - x.getFullYear()) * 12 + (hoje.getMonth() - x.getMonth());
}

const plural = (n, s, p) => `${n} ${n === 1 ? s : p}`;

// Classificadores de processo (os tribunais não padronizam campos, por isso regex tolerante)
const ehReu = (p) => /pass|r[ée]u|reclamad|execut/i.test(String(p.polo_empresa || ''));
const arquivado = (p) => /arquiv|baixad|extint|finaliz/i.test(`${p.fase || ''} ${p.status || ''}`);
const trabalhista = (p) =>
  /^TRT|TST/i.test(String(p.tribunal || '')) || /trabalh/i.test(`${p.area || ''} ${p.classe || ''}`);
const fiscal = (p) => p.execucao_fiscal === true || /execu[cç][aã]o fiscal/i.test(String(p.classe || ''));
const civel = (p) =>
  !trabalhista(p) && !fiscal(p) && !/criminal|penal/i.test(`${p.area || ''} ${p.classe || ''}`);

function avaliarSemaforo(dados, hoje = new Date()) {
  const cad = dados.cadastro || {};
  const proc = dados.processos || { status: 'indisponivel', lista: [] };
  const sanc = dados.sancoes || { status: 'indisponivel', itens: [] };
  const div = dados.divida_ativa || { status: 'indisponivel', itens: [] };

  const lista = Array.isArray(proc.lista) ? proc.lista : [];
  const recente = (p) => {
    const m = mesesDesde(p.distribuicao, hoje);
    return m !== null && m <= MESES_RECENTE;
  };

  const vermelho = [];
  const amarelo = [];

  // ---------- Vermelho: pare e reveja ----------
  const situacao = String(cad.situacao || '').toUpperCase();
  if (cad.ativa === false || /INAPTA|SUSPENSA|BAIXADA|NULA/.test(situacao)) {
    vermelho.push(`CNPJ com situação ${situacao || 'irregular'} na Receita Federal.`);
  }

  const sancoesAtivas = (sanc.itens || []).filter((s) => !s.fim || new Date(s.fim) >= hoje);
  if (sancoesAtivas.length) {
    const fontes = [...new Set(sancoesAtivas.map((s) => s.fonte))].join(', ');
    vermelho.push(`${plural(sancoesAtivas.length, 'sanção ativa', 'sanções ativas')} (${fontes}).`);
  }

  const execRecentesReu = lista.filter(
    (p) => ehReu(p) && !arquivado(p) && recente(p) && (fiscal(p) || trabalhista(p))
  );
  if (execRecentesReu.length) {
    vermelho.push(
      `${plural(execRecentesReu.length, 'execução fiscal ou trabalhista recente', 'execuções fiscais ou trabalhistas recentes')} em que a empresa é ré.`
    );
  }

  // ---------- Amarelo: atenção ----------
  const idade = mesesDesde(cad.abertura, hoje);
  if (idade !== null && idade < 12) amarelo.push('Empresa aberta há menos de 1 ano.');

  const porte = /MICRO|\bME\b/i.test(cad.porte || '') ? 'ME' : /PEQUENO|EPP/i.test(cad.porte || '') ? 'EPP' : 'DEMAIS';
  const capital = Number(cad.capital_social);
  if (cad.capital_social != null && !isNaN(capital) && capital < CAPITAL_MINIMO[porte]) {
    amarelo.push('Capital social baixo para o porte.');
  }

  const nInsc = Number(div.qtd_inscricoes ?? (div.itens || []).length) || 0;
  if (div.status === 'ok' && (div.consta || nInsc)) {
    amarelo.push(`${plural(nInsc || 1, 'inscrição', 'inscrições')} em dívida ativa da União.`);
  }

  const civeisReu = lista.filter((p) => ehReu(p) && civel(p));
  if (civeisReu.length) {
    amarelo.push(`${plural(civeisReu.length, 'processo cível', 'processos cíveis')} em que a empresa é ré.`);
  }

  // Fonte fora do ar: não dá para afirmar "sem alertas", então nunca fica verde.
  const indisponiveis = [
    sanc.status === 'indisponivel' ? 'sanções' : null,
    div.status !== 'ok' ? 'dívida ativa da União' : null,
    proc.status === 'indisponivel' ? 'processos' : null,
  ].filter(Boolean);
  if (!vermelho.length && !amarelo.length && indisponiveis.length) {
    amarelo.push(`Não foi possível consultar ${indisponiveis.join(' e ')} agora.`);
  }

  const cor = vermelho.length ? 'vermelho' : amarelo.length ? 'amarelo' : 'verde';
  const motivos =
    cor === 'vermelho'
      ? vermelho.concat(amarelo)
      : cor === 'amarelo'
        ? amarelo
        : ['Ativa há mais de 1 ano, sem sanções, sem dívida ativa e sem processos relevantes como ré.'];

  return { cor, motivos };
}

module.exports = { avaliarSemaforo, CAPITAL_MINIMO, MESES_RECENTE };
