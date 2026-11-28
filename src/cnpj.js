// Extração e validação de CNPJ em mensagens livres do WhatsApp.
//
// Aceita o CNPJ alfanumérico (Receita Federal, a partir de 2026): 12 posições
// de letras ou números + 2 dígitos verificadores numéricos. O cálculo do DV usa
// o valor ASCII - 48 de cada caractere, o que mantém compatibilidade com o CNPJ
// só numérico.

const PESOS_12 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
const PESOS_13 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

function dvValido(cnpj) {
  if (!/^[0-9A-Z]{12}[0-9]{2}$/.test(cnpj)) return false;
  if (/^(.)\1{13}$/.test(cnpj)) return false;
  const v = [...cnpj].map((ch) => ch.charCodeAt(0) - 48);
  const calc = (pesos) => {
    const r = pesos.reduce((s, p, i) => s + p * v[i], 0) % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(PESOS_12) === v[12] && calc(PESOS_13) === v[13];
}

const ehCandidato = (s) => s.length === 14 && /[0-9]{2}$/.test(s) && (s.match(/[0-9]/g) || []).length >= 8;

// Procura um CNPJ válido no texto. Retorna { cnpj, invalido, candidatos }.
function extrairCnpj(texto) {
  const up = String(texto || '').toUpperCase();
  const candidatos = [];
  const inteiro = up.replace(/[^0-9A-Z]/g, '');
  if (ehCandidato(inteiro)) candidatos.push(inteiro);
  for (const t of up.match(/\b[0-9A-Z]{2}\.?[0-9A-Z]{3}\.?[0-9A-Z]{3}\/?[0-9A-Z]{4}-?[0-9]{2}\b/g) || []) {
    const c = t.replace(/[^0-9A-Z]/g, '');
    if (ehCandidato(c) && !candidatos.includes(c)) candidatos.push(c);
  }
  const cnpj = candidatos.find(dvValido) || null;
  return { cnpj, invalido: !cnpj && candidatos.length > 0, candidatos };
}

function formatarCnpj(c) {
  return c && c.length === 14 ? `${c.slice(0, 2)}.${c.slice(2, 5)}.${c.slice(5, 8)}/${c.slice(8, 12)}-${c.slice(12)}` : c || '';
}

module.exports = { dvValido, extrairCnpj, formatarCnpj };
