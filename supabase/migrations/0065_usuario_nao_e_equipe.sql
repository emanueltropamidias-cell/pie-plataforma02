-- Conta comum ("usuario") deixa de valer como equipe.
--
-- Revisão de segurança de 15/12/2026, antes dos anúncios. Medido com a conta
-- comum de teste (teste-visual, role 'usuario'), pela API, só contagem:
--   profiles 2 · conversas 54 · mensagens 291 · numeros 19 — tudo visível.
--
-- Como chegou aqui: estas funções são da plataforma de campanha, onde
-- 'usuario' era gente do gabinete, aprovada por um admin. Em 10/12 (0062) o
-- ManuFlow abriu o cadastro e toda conta nova passou a nascer 'usuario' e
-- 'ativo' — e com isso qualquer pessoa da internet virou "equipe",
-- "supervisão" e "atendimento" para o RLS. Com os anúncios, seria qualquer um
-- lendo as conversas de WhatsApp com telefone e texto de pessoas reais, e o
-- e-mail de todos os usuários.
--
-- No ManuFlow, 'usuario' é o visitante com conta. Equipe é 'admin' (e os
-- papéis internos 'supervisor'/'atendente', se um dia alguém receber). O papel
-- nulo deixa de contar como equipe: não há nenhum hoje.

create or replace function public.perfil_equipe()
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.status = 'ativo'
      and p.role = 'admin'
  );
$function$;

create or replace function public.perfil_supervisao()
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.status = 'ativo'
      and p.role in ('admin', 'supervisor')
  );
$function$;

create or replace function public.perfil_atendimento()
 returns boolean
 language sql
 stable security definer
 set search_path to 'public'
as $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.status = 'ativo'
      and p.role in ('admin', 'supervisor', 'atendente')
  );
$function$;

-- Perfis: cada um lê o seu; o admin lê todos. Antes, qualquer conta ativa lia
-- nome e e-mail de todo mundo ("profiles leitura" com perfil_ativo()).
drop policy if exists "profiles leitura" on public.profiles;
create policy "profiles leitura" on public.profiles
  for select to authenticated
  using (id = auth.uid() or public.perfil_admin());

-- Demandas e registros de disparo eram de "qualquer conta ativa": passam a ser
-- da equipe.
drop policy if exists "demandas equipe ativa" on public.demandas;
create policy "demandas equipe ativa" on public.demandas
  for all to authenticated
  using (public.perfil_equipe()) with check (public.perfil_equipe());

drop policy if exists "registros_disparo equipe ativa" on public.registros_disparo;
create policy "registros_disparo equipe ativa" on public.registros_disparo
  for all to authenticated
  using (public.perfil_equipe()) with check (public.perfil_equipe());

-- ── Tráfego pago e atendimento: da equipe, não de qualquer conta ───────────
--
-- Medido no mesmo dia: qualquer conta logada lia 260 campanhas, 701 conjuntos,
-- 704 criativos, 266 métricas e as 7 contas de anúncio (saldo e gasto), e
-- podia gravar em trafego_sync e criar linhas próprias nas tabelas de tráfego.
-- Não há senha nem token nessas tabelas — mas saldo e gasto de anúncio são da
-- campanha, não do público.

alter policy "camp_traf ler" on public.campanhas_trafego using (public.perfil_equipe());
alter policy "camp_traf criar" on public.campanhas_trafego with check (public.perfil_equipe() and auth.uid() = criado_por);
alter policy "camp_traf editar" on public.campanhas_trafego using (public.is_admin() or (public.perfil_equipe() and criado_por = auth.uid()));

alter policy "conj ler" on public.conjuntos_trafego using (public.perfil_equipe());
alter policy "conj criar" on public.conjuntos_trafego with check (public.perfil_equipe() and auth.uid() = criado_por);
alter policy "conj editar" on public.conjuntos_trafego using (public.is_admin() or (public.perfil_equipe() and criado_por = auth.uid()));

alter policy "criativos ler" on public.criativos_trafego using (public.perfil_equipe());
alter policy "criativos criar" on public.criativos_trafego with check (public.perfil_equipe() and auth.uid() = criado_por);
alter policy "criativos editar" on public.criativos_trafego using (public.is_admin() or (public.perfil_equipe() and criado_por = auth.uid()));

alter policy "metas_camp ler" on public.metas_campanha using (public.perfil_equipe());
alter policy "metas_camp criar" on public.metas_campanha with check (public.perfil_equipe() and auth.uid() = criado_por);
alter policy "metas_camp editar" on public.metas_campanha using (public.is_admin() or (public.perfil_equipe() and criado_por = auth.uid()));

alter policy "trafego ler" on public.metricas_trafego using (public.perfil_equipe());
alter policy "trafego criar" on public.metricas_trafego with check (public.perfil_equipe() and auth.uid() = criado_por);
alter policy "trafego editar" on public.metricas_trafego using (public.is_admin() or (public.perfil_equipe() and criado_por = auth.uid()));

alter policy "trafego_sync ler" on public.trafego_sync using (public.perfil_equipe());
alter policy "trafego_sync escrever" on public.trafego_sync using (public.perfil_equipe()) with check (public.perfil_equipe());

alter policy "trafego_contas ler" on public.trafego_contas using (public.perfil_equipe());

alter policy "atendimentos equipe ativa" on public.atendimentos using (public.perfil_equipe()) with check (public.perfil_equipe());

alter policy "conv criar" on public.registros_disparo with check (public.perfil_equipe() and criado_por = auth.uid());
alter policy "conv editar" on public.registros_disparo using (public.is_admin() or (public.perfil_equipe() and criado_por = auth.uid() and data = current_date));

-- ── Conferência ─────────────────────────────────────────────────────────────
-- Nenhuma política pode ficar aberta para "qualquer conta ativa" (perfil_ativo)
-- ou "qualquer logado" (auth.uid() IS NOT NULL) fora das tabelas de dado
-- público. Tem que voltar zero linhas.
select tablename, policyname, qual
from pg_policies
where schemaname = 'public'
  and (qual ~ 'perfil_ativo\(\)' or qual ~ '^\(auth\.uid\(\) IS NOT NULL\)$')
  and tablename not in ('redes_perfis');
