-- Dossiê Já · schema do banco (Supabase / Postgres)
-- Reconstruído a partir do banco de produção, sem dados.
-- RLS ligado em todas as tabelas: só o backend (n8n, com service role) lê e escreve.

-- Uma linha por cliente do WhatsApp. O "estado" é a máquina de estados do bot.
create table public.conversas (
  wa_id              text primary key,
  nome               text,
  estado             text not null default 'inicio' check (estado in (
                       'inicio', 'aguardando_termos', 'aguardando_cnpj', 'previa_enviada',
                       'aguardando_pagamento', 'processando', 'concluido', 'humano')),
  termos_aceitos_em  timestamptz,
  cnpj_atual         text check (cnpj_atual ~ '^[0-9A-Z]{12}[0-9]{2}$'),  -- aceita CNPJ alfanumérico
  ultima_msg_em      timestamptz default now(),
  -- atribuição de mídia (clique para WhatsApp na Meta e clique no site via Google Ads)
  ctwa_clid          text,
  ctwa_em            timestamptz,
  anuncio_meta_id    text,
  ref_site           text,
  gclid              text,
  gbraid             text,
  wbraid             text,
  gclid_em           timestamptz,
  criado_em          timestamptz not null default now(),
  atualizado_em      timestamptz not null default now()
);

-- Créditos do pacote de 3 dossiês (validade de 7 dias).
create table public.creditos (
  wa_id          text primary key references public.conversas (wa_id),
  saldo          integer not null default 0 check (saldo >= 0),
  validade_ate   timestamptz,
  atualizado_em  timestamptz not null default now()
);

-- Pedido = uma cobrança Pix (ou uso de crédito) e o ciclo de entrega/estorno.
create table public.pedidos (
  id                        uuid primary key default gen_random_uuid(),
  wa_id                     text not null references public.conversas (wa_id),
  cnpj                      text not null check (cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'),
  produto                   text not null check (produto in ('avulso', 'pacote3', 'credito')),
  valor_centavos            integer not null check (valor_centavos >= 0),
  status                    text not null default 'criado' check (status in (
                              'criado', 'aguardando_pagamento', 'pago', 'entregue', 'falhou', 'cancelado',
                              'estornando', 'estornado', 'estorno_pendente', 'credito_devolvido')),
  -- gateway de pagamento
  asaas_cobranca_id         text unique,
  asaas_payment_id          text,
  link_pagamento            text,
  pago_em                   timestamptz,
  -- entrega
  pdf_url                   text,
  entregue_em               timestamptz,
  tentativas                integer not null default 0,
  erro                      text,
  motivo_falha              text,
  -- estorno automático quando não entrega
  estorno_tentado_em        timestamptz,
  estornado_em              timestamptz,
  estorno_confirmado_em     timestamptz,
  valor_estornado_centavos  integer,
  pedido_origem_id          uuid references public.pedidos (id),  -- pedido de crédito aponta para o pacote
  -- conversões offline enviadas às plataformas de anúncio
  ctwa_clid                 text,
  gclid                     text,
  gbraid                    text,
  wbraid                    text,
  conv_meta_em              timestamptz,
  conv_meta_erro            text,
  conv_google_em            timestamptz,
  criado_em                 timestamptz not null default now()
);

-- Log de cada prévia e dossiê gerado (base para custo por consulta e taxa de conversão prévia → venda).
create table public.consultas (
  id         bigint generated always as identity primary key,
  wa_id      text not null,
  cnpj       text not null check (cnpj ~ '^[0-9A-Z]{12}[0-9]{2}$'),
  tipo       text not null check (tipo in ('previa', 'dossie')),
  fonte      text not null,
  pedido_id  uuid references public.pedidos (id),
  sucesso    boolean not null default true,
  criado_em  timestamptz not null default now()
);

-- Clique no site: o código curto vai na mensagem pré-preenchida do WhatsApp
-- e liga o gclid/fbclid do anúncio à conversa que começa no bot.
create table public.cliques_site (
  codigo        text primary key check (codigo ~ '^[A-Z0-9]{5}$'),
  gclid         text,
  gbraid        text,
  wbraid        text,
  fbclid        text,
  utm_source    text,
  utm_campaign  text,
  pagina        text,
  wa_id         text,
  criado_em     timestamptz not null default now(),
  usado_em      timestamptz
);

alter table public.conversas    enable row level security;
alter table public.creditos     enable row level security;
alter table public.pedidos      enable row level security;
alter table public.consultas    enable row level security;
alter table public.cliques_site enable row level security;

-- Há ainda um schema "ops" usado pelos agentes de operação (relatórios, backlog, metas,
-- alertas, criativos, métricas de anúncio e um espelho somente leitura do gateway),
-- com as views financeiro_diario, funil_diario e conciliacao. Ver docs/operacao-com-agentes.md.
