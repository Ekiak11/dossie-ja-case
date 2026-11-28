# Dossiê Já · estudo de caso

**Dossiê de CNPJ vendido inteiramente pelo WhatsApp.** O cliente manda o CNPJ de uma empresa, recebe uma prévia grátis na hora e, se quiser, paga por Pix e recebe em minutos um PDF com processos judiciais, sanções, dívida ativa da União, dados cadastrais e um semáforo de risco em linguagem simples.

Projeto pessoal concebido, construído e operado por mim, de ponta a ponta: produto, preço, funil, automação, cobrança, nota fiscal, mídia paga e atribuição de vendas. Site: [dossieja.com.br](https://dossieja.com.br).

> Este repositório é a versão pública do projeto, para portfólio. O código de produção, as credenciais e os dados de clientes ficam em ambiente privado.

---

## O problema

Antes de fechar com um fornecedor, um cliente novo ou um parceiro, pequenas empresas querem saber se a outra parte "tem problema". A informação existe e é pública, mas está espalhada em Receita Federal, Portal da Transparência, PGFN e dezenas de tribunais, cada um com sua interface. Os produtos que juntam isso são vendidos por assinatura, com cadastro e painel, para quem consulta muito.

Quem consulta uma ou duas empresas por mês não tem uma opção simples.

## A solução

| | |
|---|---|
| **Canal** | WhatsApp. Sem app, sem cadastro, sem senha. |
| **Oferta** | Prévia grátis → dossiê completo por **R$ 29,90**, ou **3 por R$ 59,90** (créditos válidos por 7 dias). |
| **Pagamento** | Pix, com link gerado na conversa. NFS-e emitida automaticamente. |
| **Entrega** | PDF no próprio WhatsApp em poucos minutos. |
| **Garantia** | Não entregou, devolve. O estorno é automático. |
| **Diferencial** | Semáforo verde / amarelo / vermelho com regras fixas e públicas, que explica em uma frase por que a cor saiu daquele jeito. |

## Funil

```mermaid
flowchart LR
    A[Anúncio<br/>Meta ou Google] --> B[Conversa no<br/>WhatsApp]
    B --> C[Aceite<br/>dos termos]
    C --> D[Prévia grátis<br/>custo zero]
    D --> E{Escolha}
    E -->|1| F[Pix R$ 29,90]
    E -->|3| G[Pix R$ 59,90<br/>+2 créditos]
    F --> H[Dossiê em PDF]
    G --> H
    H --> I[Conversão devolvida<br/>a Meta e Google]
```

Cada etapa é registrada no banco, o que permite medir a conversão em cada passo (conversa → termos → prévia → pedido → pago → entregue) e atribuir a venda ao anúncio de origem.

## Unit economics

| | Avulso | Pacote (3) |
|---|---|---|
| Preço | R$ 29,90 | R$ 59,90 (R$ 19,97 cada) |
| Custo variável (dados + PDF + nota fiscal) | ~R$ 4 | ~R$ 11 |
| Margem bruta | **~87%** | **~82%** |

- Sem custo fixo com o fornecedor de dados (paga por consulta).
- A prévia usa só dados abertos, então o topo do funil não consome orçamento.
- **Breakeven operacional estimado em 26 vendas/mês.** Meta de curto prazo: 100 vendas em cerca de 2 meses.
- O pacote reduz o preço unitário para quem consulta mais e antecipa caixa, com margem ainda acima de 80%.

## Como foi construído

Sem servidor próprio, só serviços gerenciados:

- **n8n Cloud**: 11 workflows de orquestração (entrada, prévia, pagamento, dossiê, consulta, estorno, conversões, alertas, monitoramento)
- **Supabase**: Postgres com RLS e Storage privado para os PDFs
- **WhatsApp Cloud API**: interface com o cliente e com o atendente
- **Gateway Pix brasileiro**: cobrança, webhook de confirmação, estorno e NFS-e
- **Fontes de dados**: API de processos judiciais, Portal da Transparência (CEIS/CNEP), PGFN (dados abertos) e listas internacionais de sanções
- **Meta Conversions API e importação offline do Google Ads**: atribuição de vendas que acontecem fora do site

Detalhes em [`docs/arquitetura.md`](docs/arquitetura.md) e [`docs/workflows.md`](docs/workflows.md).

### Destaques

- **Máquina de estados no banco.** O bot interpreta cada mensagem pelo estado da conversa, então o cliente pode sumir e voltar, perguntar o preço no meio do pagamento ou mandar outro CNPJ a qualquer momento.
- **Garantia cumprida por sistema.** Retentativa em 2, 10 e 30 minutos; se ainda falhar, estorno automático do Pix ou devolução do crédito. Um monitor a cada 15 minutos pega qualquer pedido pago que tenha ficado para trás.
- **Atribuição fechada.** O identificador do clique (Meta ou Google) é guardado na conversa e devolvido às plataformas quando o Pix confirma, para a campanha otimizar por venda, não por clique.
- **Atendimento humano pelo próprio WhatsApp**, com comandos simples (`#número mensagem`, `#fim número`), sem painel extra.
- **Operação com agentes de IA.** Quatro agentes agendados cuidam de integrações, financeiro, tráfego e gestão de produto, com autonomia total exceto em qualquer coisa que envolva dinheiro. Ver [`docs/operacao-com-agentes.md`](docs/operacao-com-agentes.md).

## O que tem neste repositório

```
src/semaforo.js          regras do semáforo de risco (função pura)
src/cnpj.js              extração e validação de CNPJ, incluindo o formato alfanumérico de 2026
tests/                   testes das regras (node --test)
database/schema.sql      schema do banco, sem dados
docs/arquitetura.md      diagrama, decisões técnicas, segurança e LGPD
docs/workflows.md        os 11 workflows e a máquina de estados da conversa
docs/operacao-com-agentes.md
```

Para rodar os testes (Node 20+):

```bash
npm test
```

## O semáforo

| Cor | Quando |
|---|---|
| 🔴 **Vermelho** | CNPJ inapto, suspenso ou baixado; sanção ativa (CEIS, CNEP ou listas internacionais); execução fiscal ou trabalhista distribuída nos últimos 12 meses em que a empresa é ré. |
| 🟡 **Amarelo** | Empresa com menos de 1 ano; capital social baixo para o porte; inscrição em dívida ativa da União; processo cível como ré; **alguma fonte fora do ar**. |
| 🟢 **Verde** | Ativa há mais de 1 ano e nenhum alerta acima. |

Uma fonte indisponível nunca resulta em verde: afirmar "sem alertas" sem ter consultado tudo seria o pior erro possível do produto.

## Status e resultados

- **Nov/2026:** produto construído e testado de ponta a ponta com dados simulados; gateway Pix e NFS-e em produção; site, termos de uso, rastreamento e campanhas prontos.
- **Dez/2026:** lançamento e primeiro teste de tráfego pago.

Os resultados do lançamento (custo por venda, conversão em cada etapa do funil, ticket médio e participação do pacote) serão publicados aqui.

---

**Kaike Souza da Cunha** · Rio de Janeiro · vendas B2B e Revenue Operations
