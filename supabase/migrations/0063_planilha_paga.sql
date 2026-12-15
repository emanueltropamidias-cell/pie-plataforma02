-- Planilha paga pelo Asaas (decisão do Emanuel, 15/12/2026).
--
-- Consultar o ManuFlow é de graça; baixar os dados em planilha custa R$ 67,00,
-- pago por Pix no Asaas. Quem pagou baixa à vontade.
--
-- ── POR QUE NÃO É UMA COLUNA EM profiles ─────────────────────────────────────
-- O usuário pode atualizar a própria linha de profiles (policy "profiles
-- atualizacao"); o gatilho profiles_trava_privilegio só protege role e status.
-- Uma coluna "pagou" ali seria liberável pelo próprio usuário com uma chamada à
-- API. Por isso o acesso mora numa tabela que NINGUÉM escreve com sessão de
-- usuário: só a rota do webhook, com a chave de serviço, que passa por cima da
-- RLS. Sem policy de insert/update/delete = negado para anon e authenticated.
--
-- O CPF de quem compra vai direto para o Asaas e não é guardado aqui (LGPD:
-- não guardar o que não precisa). Guarda-se só o id do cliente no Asaas, para
-- não criar um cliente novo a cada tentativa.

create table if not exists public.acesso_planilha (
  user_id uuid primary key references auth.users (id) on delete cascade,
  liberado_em timestamptz not null default now(),
  pagamento_id text not null
);

create table if not exists public.pagamentos (
  id text primary key,                       -- id da cobrança no Asaas (pay_…)
  user_id uuid not null references auth.users (id) on delete cascade,
  tipo text not null check (tipo in ('planilha')),
  valor numeric(10, 2) not null,
  status text not null,                      -- status do Asaas (PENDING, RECEIVED…)
  cliente_asaas text not null,               -- cus_…
  criado_em timestamptz not null default now(),
  pago_em timestamptz
);
create index if not exists pagamentos_user_idx on public.pagamentos (user_id, criado_em desc);

-- O Asaas entrega cada aviso "pelo menos uma vez": o mesmo evento pode chegar
-- duas vezes. O id do evento entra aqui antes de qualquer efeito.
create table if not exists public.asaas_eventos (
  id text primary key,
  tipo text not null,
  recebido_em timestamptz not null default now()
);

alter table public.acesso_planilha enable row level security;
alter table public.pagamentos enable row level security;
alter table public.asaas_eventos enable row level security;

drop policy if exists "ver o proprio acesso" on public.acesso_planilha;
create policy "ver o proprio acesso" on public.acesso_planilha
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "ver os proprios pagamentos" on public.pagamentos;
create policy "ver os proprios pagamentos" on public.pagamentos
  for select to authenticated using (user_id = auth.uid());

-- asaas_eventos: sem policy nenhuma. Só a chave de serviço lê e escreve.

revoke all on public.acesso_planilha, public.pagamentos, public.asaas_eventos from anon;
revoke insert, update, delete, truncate on public.acesso_planilha, public.pagamentos, public.asaas_eventos from authenticated;
grant select on public.acesso_planilha, public.pagamentos to authenticated;

-- Conferência
select tablename, rowsecurity from pg_tables
 where schemaname = 'public' and tablename in ('acesso_planilha', 'pagamentos', 'asaas_eventos')
 order by tablename;
