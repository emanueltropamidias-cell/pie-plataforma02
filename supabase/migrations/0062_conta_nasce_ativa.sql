-- Cadastro aberto: a conta nasce ATIVA (decisão do Emanuel, 10/12/2026).
--
-- Até aqui toda conta nova esperava um administrador aprovar ('pendente'). O
-- ManuFlow virou site público com login obrigatório: a pessoa cria a conta
-- (e-mail ou Google) e já entra. O controle fica em Configurações, onde o admin
-- vê todas as contas e pode inativar ou excluir.
--
-- O nome vem de `nome` (cadastro por e-mail) ou de `full_name`/`name` (Google).
--
-- `profiles_nasce_pendente` continua: ele só age em insert feito com sessão de
-- usuário comum (alguém tentando criar o próprio perfil já ativo ou admin pela
-- API). O cadastro passa por este gatilho sem sessão, então não é afetado.

create or replace function public.handle_new_user()
 returns trigger
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare primeiro boolean;
begin
  select count(*) = 0 into primeiro from public.profiles;
  insert into public.profiles (id, email, nome, role, status) values (
    new.id, new.email,
    coalesce(
      nullif(new.raw_user_meta_data->>'nome', ''),
      nullif(new.raw_user_meta_data->>'full_name', ''),
      nullif(new.raw_user_meta_data->>'name', ''),
      split_part(new.email, '@', 1)
    ),
    case when primeiro then 'admin' else 'usuario' end,
    'ativo'
  );
  return new;
end; $function$;
