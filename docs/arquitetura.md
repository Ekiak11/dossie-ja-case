# Arquitetura

Tudo roda em serviços gerenciados, sem servidor próprio: **n8n Cloud** orquestra, **Supabase** guarda estado e PDFs, a **WhatsApp Cloud API** é a interface, e um gateway brasileiro cobra por **Pix** e emite a NFS-e.

```mermaid
flowchart LR
    subgraph Aquisição
        A1[Anúncio Meta<br/>clique para WhatsApp]
        A2[Google Ads<br/>landing page]
    end
    A2 -->|código curto + gclid| S[(cliques_site)]
    A1 --> WA
    A2 --> WA[WhatsApp<br/>Cloud API]

    WA --> W00[00 Entrada<br/>máquina de estados]
    W00 -->|CNPJ válido| W01[01 Prévia grátis<br/>dados abertos]
    W00 -->|escolheu 1 ou 3| W02[02 Pagamento Pix]
    W02 -->|webhook: pago| W03[03 Dossiê PDF]
    W00 -->|usou crédito| W03
    W03 --> W04[04 Consulta de dados]
    W04 --> F1[API de processos<br/>judiciais]
    W04 --> F2[Portal da Transparência<br/>CEIS / CNEP]
    W04 --> F3[PGFN<br/>dívida ativa]
    W03 -->|semáforo + HTML| PDF[Geração de PDF]
    PDF --> B[(Storage<br/>bucket privado)]
    PDF --> WA
    W03 -->|falha após 4 tentativas| W05[05 Estorno Pix]

    W02 --> W07[07 Conversões Google<br/>CSV offline]
    W02 --> W08[08 Conversions API<br/>Meta]

    W09[09 Alertas de erro] -.->|WhatsApp do dono| WA
    W10[10 Monitor de operação] -.-> W09
```

## Decisões técnicas

| Decisão | Por quê |
|---|---|
| **WhatsApp como interface única** | O público (PMEs, autônomos, compradores) já negocia por WhatsApp. Sem app, sem cadastro, sem senha. |
| **Máquina de estados explícita no banco** (`conversas.estado`) | Mensagem de WhatsApp chega fora de ordem e o cliente some e volta. Com o estado no banco, qualquer mensagem é interpretada no contexto certo. |
| **Intenção por regex, não LLM** | Vocabulário do funil é pequeno (preço, prazo, paguei, cancelar, atendente). Regex é determinístico, custa zero e não alucina preço. |
| **Prévia grátis com dados abertos** | Mostra valor antes de pedir dinheiro, com custo zero por consulta. Só o dossiê pago consome APIs pagas. |
| **Semáforo com regras fixas e públicas** | O cliente entende por que a cor saiu daquele jeito, e a mesma regra vale para toda empresa. Evita parecer "nota de crédito". |
| **Fonte fora do ar nunca resulta em verde** | Falso "sem alertas" é o pior erro possível do produto. Na dúvida, amarelo e diz qual fonte falhou. |
| **Retentativa 2 → 10 → 30 min e estorno automático** | Garantia "devolvemos se não entregar" precisa ser cumprida sem depender de alguém olhando. Um cron a cada 15 min estorna pedido pago há mais de 2 h sem entrega. |
| **Webhook idempotente** | O gateway reenvia eventos. Toda atualização de pedido filtra pelo status anterior (`where status = 'pago' and entregue_em is null`). |
| **Conversões offline para Meta e Google** | Venda acontece no WhatsApp, fora do alcance do pixel. O `ctwa_clid` e o `gclid` são guardados na conversa e devolvidos às plataformas quando o Pix confirma, para otimizar campanha por venda e não por clique. |
| **PGFN em lotes no Storage** | A base de dívida ativa é um dump trimestral grande. Foi particionada em 1.000 arquivos pelos 3 primeiros dígitos do CNPJ; cada consulta lê um arquivo pequeno. |
| **CNPJ alfanumérico desde o início** | A Receita passa a emitir CNPJ com letras em 2026. Validação, regex e `check` do banco já aceitam o formato novo. |

## Segurança e LGPD

- RLS ligado em todas as tabelas; só o backend escreve.
- PDFs em bucket privado.
- Aceite de termos registrado (`termos_aceitos_em`) antes da primeira consulta.
- Nomes de pessoas físicas que são partes em processos não aparecem no dossiê.
- Credenciais ficam no cofre do n8n; nada de chave em código.
