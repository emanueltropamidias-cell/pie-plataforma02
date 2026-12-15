-- Limite diário de perguntas à IA (aba Estratégia → /api/eleicao/pergunta).
--
-- Revisão de segurança de 15/12/2026, antes dos anúncios. A rota exige login,
-- mas qualquer conta podia disparar perguntas sem fim — e cada uma é cobrada
-- na chave da Anthropic. Com o cadastro aberto, um script com uma conta só
-- vira conta de cartão.
--
-- A contagem mora no banco porque a rota roda em servidor sem memória (cada
-- chamada pode cair numa máquina diferente). Admin não tem teto.
--
-- Quem chama é a rota, com a sessão do próprio usuário: auth.uid() é ele, e
-- ninguém consegue contar no nome de outro.

create table if not exists public.uso_ia (
  user_id uuid not null references auth.users(id) on delete cascade,
  dia date not null default (now() at time zone 'America/Sao_Paulo')::date,
  perguntas integer not null default 0,
  primary key (user_id, dia)
);

alter table public.uso_ia enable row level security;
-- Sem policy: ninguém lê nem escreve direto. Só a função abaixo mexe aqui.
revoke all on public.uso_ia from anon, authenticated;

-- Conta uma pergunta e diz se ainda cabe. Devolve quantas restam hoje
-- (-1 quando estourou; null para admin, que não tem teto).
create or replace function public.registrar_pergunta_ia()
 returns integer
 language plpgsql
 volatile security definer
 set search_path to 'public'
as $function$
declare
  limite constant integer := 30;  -- fixo aqui: parâmetro deixaria o usuário escolher o teto
  eu uuid := auth.uid();
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  usadas integer;
begin
  if eu is null then
    raise exception 'sem login' using errcode = '42501';
  end if;
  if exists (select 1 from public.profiles where id = eu and role = 'admin' and status = 'ativo') then
    return null;
  end if;

  insert into public.uso_ia as u (user_id, dia, perguntas)
  values (eu, hoje, 1)
  on conflict (user_id, dia) do update
    set perguntas = u.perguntas + 1
    where u.perguntas < limite
  returning perguntas into usadas;

  if usadas is null then
    return -1;  -- já estava no teto: não conta de novo
  end if;
  return limite - usadas;
end;
$function$;

revoke all on function public.registrar_pergunta_ia() from public, anon;
grant execute on function public.registrar_pergunta_ia() to authenticated;

-- Conferência: tabela trancada e função só para quem tem login.
select
  (select relrowsecurity from pg_class where oid = 'public.uso_ia'::regclass) as rls_ligado,
  has_function_privilege('anon', 'public.registrar_pergunta_ia()', 'execute') as anon_executa,
  has_function_privilege('authenticated', 'public.registrar_pergunta_ia()', 'execute') as logado_executa;
