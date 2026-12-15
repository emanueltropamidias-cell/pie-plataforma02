-- Sugestões de quem usa o ManuFlow (aba Conta → Sugestões).
--
-- Pedido de 15/12/2026. Quem tem conta manda ideia, problema ou dado errado e
-- acompanha a situação; o administrador vê todas, muda a situação e responde.
--
-- Segurança, pensada junto com a revisão do mesmo dia:
--   · cada um lê só as próprias; admin lê todas
--   · cada um só cria em nome de si mesmo, e não escolhe situação nem resposta
--   · só admin muda situação e responde; ninguém apaga pela API
--   · teto de 10 por dia por conta, para ninguém lotar a caixa com script

create table if not exists public.sugestoes (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  tipo text not null check (tipo in ('ideia', 'problema', 'dado')),
  texto text not null check (char_length(btrim(texto)) between 5 and 2000),
  tela text check (tela is null or char_length(tela) <= 200),
  situacao text not null default 'recebida'
    check (situacao in ('recebida', 'analise', 'feita', 'recusada')),
  resposta text check (resposta is null or char_length(resposta) <= 2000),
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now()
);

create index if not exists sugestoes_user_idx on public.sugestoes (user_id, criada_em desc);
create index if not exists sugestoes_situacao_idx on public.sugestoes (situacao, criada_em desc);

alter table public.sugestoes enable row level security;
revoke all on public.sugestoes from anon;
grant select, insert, update on public.sugestoes to authenticated;
grant usage on sequence public.sugestoes_id_seq to authenticated;

drop policy if exists "sugestoes ler" on public.sugestoes;
create policy "sugestoes ler" on public.sugestoes
  for select to authenticated
  using (user_id = auth.uid() or public.perfil_admin());

drop policy if exists "sugestoes criar" on public.sugestoes;
create policy "sugestoes criar" on public.sugestoes
  for insert to authenticated
  with check (user_id = auth.uid() and situacao = 'recebida' and resposta is null);

drop policy if exists "sugestoes admin responde" on public.sugestoes;
create policy "sugestoes admin responde" on public.sugestoes
  for update to authenticated
  using (public.perfil_admin()) with check (public.perfil_admin());

-- Teto diário e carimbo de atualização. SECURITY DEFINER para contar as
-- sugestões do dia sem depender do que o RLS deixa ver.
create or replace function public.sugestoes_guarda()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
begin
  if tg_op = 'INSERT' then
    if (select count(*) from public.sugestoes
         where user_id = new.user_id
           and criada_em >= date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo') >= 10 then
      raise exception 'Você já mandou 10 sugestões hoje. Obrigado! Volte amanhã.' using errcode = 'P0001';
    end if;
    new.criada_em := now();
  else
    -- quem responde não reescreve o que a pessoa mandou
    new.user_id := old.user_id;
    new.tipo := old.tipo;
    new.texto := old.texto;
    new.tela := old.tela;
    new.criada_em := old.criada_em;
  end if;
  new.atualizada_em := now();
  return new;
end;
$function$;

revoke all on function public.sugestoes_guarda() from public, anon, authenticated;

drop trigger if exists sugestoes_guarda on public.sugestoes;
create trigger sugestoes_guarda before insert or update on public.sugestoes
  for each row execute function public.sugestoes_guarda();

-- Conferência
select
  (select relrowsecurity from pg_class where oid = 'public.sugestoes'::regclass) as rls_ligado,
  has_table_privilege('anon', 'public.sugestoes', 'select') as anon_le,
  has_table_privilege('authenticated', 'public.sugestoes', 'delete') as logado_apaga,
  (select count(*) from pg_policies where tablename = 'sugestoes') as policies;
