# Operação com agentes de IA

O produto foi desenhado para ser operado por uma pessoa. A rotina recorrente (monitorar workflows, conciliar pagamentos, produzir criativos, consolidar métricas) fica com quatro agentes de IA agendados, que escrevem num schema `ops` compartilhado e reportam ao dono.

| Agente | Frequência | Entrega |
|---|---|---|
| Integrações | a cada 2 h | Corrige falhas de workflow e garante que tudo está publicado e ligado ao alerta de erro. |
| Financeiro | diário | Reporte financeiro e conciliação pedidos × gateway; projeção semanal. |
| Tráfego e criativos | 3× por semana | Novos criativos e roteiros, leitura de métricas de Meta e Google, recomendações de mídia. |
| Gerente de produto | diário | E-mail com resumo do dia; relatório semanal com metas e projeções. |

**Limite de autonomia:** nenhum agente cria, altera ou estorna cobrança, liga campanha, mexe em verba ou edita os workflows de pagamento e estorno. Dinheiro fica com o humano.

## Estrutura compartilhada (`ops`)

- `relatorios`, `backlog`, `metas`, `alertas`
- `criativos`, `anuncios_metricas`
- espelho somente leitura do gateway (cobranças e saldo)
- views `financeiro_diario`, `funil_diario` e `conciliacao`

A ideia é a mesma de um time de RevOps: uma base única de dados de funil e receita, com cada função lendo dela e registrando o que fez.
