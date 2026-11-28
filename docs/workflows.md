# Workflows (n8n)

Onze workflows numerados por etapa do funil. Todos apontam para o mesmo workflow de erro (09), que avisa o dono no WhatsApp.

| # | Workflow | Gatilho | O que faz |
|---|---|---|---|
| 00 | Entrada do WhatsApp | Mensagem recebida | Normaliza a mensagem, grava a conversa, decide o próximo passo pela máquina de estados e roteia (termos, prévia, pedido, crédito, atendimento humano, comandos do atendente). |
| 01 | Prévia grátis | Sub-workflow | Valida o CNPJ, consulta dados abertos da Receita e devolve a mensagem da prévia (situação, abertura, sócios). |
| 02 | Pagamento Pix | Sub-workflow + webhook | Cria a cobrança Pix, recebe a confirmação do gateway, credita o pacote, dispara o dossiê sem esperar, emite NFS-e e trata estornos. |
| 03 | Dossiê PDF | Sub-workflow | Busca os dados (04), calcula o semáforo, monta o HTML, gera o PDF, salva no Storage, envia no WhatsApp e marca entregue. Retenta em 2, 10 e 30 min; na falha final chama o 05. |
| 04 | Consulta de dados | Sub-workflow | Devolve um objeto normalizado com cadastro, processos, sanções (CEIS/CNEP e listas internacionais) e dívida ativa. Cada fonte informa se respondeu. |
| 05 | Estorno Pix | Sub-workflow + cron 15 min | Estorna o Pix ou devolve o crédito quando o dossiê não sai. |
| 07 | Conversões Google | Webhook | Registra o clique do site e serve o CSV de vendas que o Google Ads importa todo dia. |
| 08 | Vendas para a Meta | Evento de venda | Envia a compra pela Conversions API quando a conversa veio de anúncio de clique para WhatsApp. |
| 09 | Alertas de erro | Error workflow | Avisa o dono no WhatsApp (texto livre dentro da janela de 24 h; template aprovado fora dela). |
| 10 | Monitor de operação | Cron 15 min | Procura pedido pago sem entrega, estorno parado e pedido com falha; avisa só quando o problema é novo. |
| 11 | Espelho do gateway | Cron 3 h | Copia cobranças e saldo para o banco (somente leitura), base da conciliação financeira. |

## Máquina de estados da conversa (workflow 00)

```mermaid
stateDiagram-v2
    [*] --> aguardando_termos: primeira mensagem
    aguardando_termos --> aguardando_cnpj: "OK"
    aguardando_cnpj --> previa_enviada: CNPJ válido
    previa_enviada --> previa_enviada: outro CNPJ
    previa_enviada --> aguardando_pagamento: "1" ou "3"
    previa_enviada --> processando: "1" com crédito
    aguardando_pagamento --> processando: Pix confirmado
    aguardando_pagamento --> previa_enviada: "cancelar"
    processando --> concluido: PDF entregue
    concluido --> previa_enviada: novo CNPJ
    state "humano" as humano
    aguardando_cnpj --> humano: "atendente"
    previa_enviada --> humano: "atendente"
    aguardando_pagamento --> humano: "atendente"
    humano --> aguardando_cnpj: "#fim" do atendente
```

Em cada estado o bot entende um conjunto pequeno de intenções (preço, como funciona, prazo, paguei, link, cancelar, obrigado) e sempre aceita um CNPJ novo. Mensagens fora do roteiro recebem uma resposta curta que leva de volta ao próximo passo do funil.

## Atendimento humano sem painel

O dono atende pelo próprio WhatsApp, sem ferramenta extra:

- Cliente escreve "atendente": o estado vira `humano`, o bot para de responder e o dono recebe um alerta com nome e mensagem.
- `#<número> <texto>` responde o cliente pelo número do bot.
- `#fim <número>` devolve o cliente ao bot.
- Como a WhatsApp Cloud API só permite texto livre dentro de 24 h, o alerta usa um template aprovado quando a janela com o dono está fechada.
