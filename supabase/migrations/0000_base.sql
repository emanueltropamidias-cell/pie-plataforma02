-- ============================================================================
-- O PIE, DO ZERO
-- ============================================================================
--
-- GERADO por `scripts/gerar-base.mjs` a partir do banco em produção.
-- NÃO EDITE À MÃO: mudança daqui para frente é migração nova em
-- `supabase/migrations/`, e esta base é regerada quando a produção mudar.
--
-- ── POR QUE ESTE ARQUIVO EXISTE ─────────────────────────────────────────────
--
-- Os 75 arquivos que viraram `supabase/historico/` foram escritos
-- incrementalmente, sempre contra um banco que já existia. Ninguém nunca
-- instalou o PIE do zero, e a ordem certa só existia no histórico do git —
-- quatro deles definem `receber_mensagem`, quatro definem `so_digitos`, três
-- definem `atribuir_conversa`. Rodar na ordem errada instalava a versão VELHA
-- por cima da nova, sem erro nenhum.
--
-- Este arquivo é o banco que FUNCIONA, lido dele mesmo.
--
-- ── A ORDEM ─────────────────────────────────────────────────────────────────
--
-- extensões · tipos · funções · tabelas · restrições · views · gatilhos ·
-- índices · RLS · permissões
--
-- As funções vêm antes das tabelas porque `etiquetas_pendentes.digitos` é
-- coluna gerada por `so_digitos()`. As funções que leem tabelas sobrevivem a
-- isso por causa do `check_function_bodies` logo abaixo: o corpo é guardado
-- sem validar os nomes, e a validação acontece na primeira execução. É o mesmo
-- recurso que o `pg_dump` usa.
--
-- Gerado em 2026-12-10T08:29:33.788Z

set check_function_bodies = off;

-- ══════════════════════════════════════════════════════════════════════════
-- EXTENSÕES
-- ══════════════════════════════════════════════════════════════════════════
--
-- Vêm primeiro porque tudo o mais pode depender delas. `unaccent` e `pg_trgm`
-- sustentam a busca por nome e o cruzamento de município.

create extension if not exists "pg_cron" with schema pg_catalog;

create extension if not exists "pg_stat_statements" with schema extensions;

create extension if not exists "pg_trgm" with schema public;

create extension if not exists "pgcrypto" with schema extensions;

create extension if not exists "supabase_vault" with schema vault;

create extension if not exists "uuid-ossp" with schema extensions;


-- ══════════════════════════════════════════════════════════════════════════
-- FUNÇÕES QUE NÃO DEPENDEM DE TABELA
-- ══════════════════════════════════════════════════════════════════════════
--
-- Vêm antes das tabelas porque as tabelas precisam delas: `so_digitos()` é
-- chamada por uma coluna gerada, e `departamento_aberto()` por uma view. Os
-- corpos que leem tabela passam por causa do `check_function_bodies = off`.

CREATE OR REPLACE FUNCTION public.aplicar_pendentes()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_p record; v_tag bigint; v_conv bigint; v_n int := 0;
begin
  for v_p in select * from public.etiquetas_pendentes where aplicada_em is null order by chegou_em
  loop
    select public.tag_do_whatsapp(v_p.label) into v_tag;
    if v_tag is null then continue; end if;

    select c.id into v_conv
      from public.conversas c
      left join public.numeros n on n.id = c.numero_id
     where right(public.so_digitos(c.telefone), 11) = v_p.digitos
       and c.telefone not like 'lid.%'
       and (v_p.instancia is null or n.instancia = v_p.instancia)
     order by (c.encerrada_em is null) desc, c.ultima_msg_at desc nulls last
     limit 1;
    if v_conv is null then continue; end if;

    if v_p.remover then
      delete from public.conversa_tags where conversa_id = v_conv and tag_id = v_tag;
    else
      insert into public.conversa_tags (conversa_id, tag_id)
      values (v_conv, v_tag) on conflict do nothing;
      delete from public.conversa_tags ct
       using public.tags t, public.tags novo
       where ct.conversa_id = v_conv and ct.tag_id = t.id
         and novo.id = v_tag and novo.eixo = 'status'
         and t.eixo = 'status' and t.id <> v_tag;
    end if;

    update public.etiquetas_pendentes set aplicada_em = now() where id = v_p.id;
    v_n := v_n + 1;
  end loop;
  return jsonb_build_object('aplicadas', v_n);
end $function$
;

CREATE OR REPLACE FUNCTION public.assumir_conversa(p_conversa bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_eu        uuid := auth.uid();
  v_dono      uuid;
  v_telefone  text;
  v_nome_dono text;
begin
  if v_eu is null or not public.perfil_atendimento() then
    raise exception 'sem permissao para assumir';
  end if;

  if not exists (select 1 from public.atendentes a where a.id = v_eu) then
    return jsonb_build_object('ok', false, 'motivo', 'nao_e_atendente');
  end if;

  select c.atendente_id, c.telefone into v_dono, v_telefone
    from public.conversas c
   where c.id = p_conversa
   for update;

  if v_telefone is null then
    return jsonb_build_object('ok', false, 'motivo', 'nao_existe');
  end if;

  if v_dono is not null then
    if v_dono = v_eu then
      return jsonb_build_object('ok', true, 'motivo', 'ja_era_sua');
    end if;
    select a.nome into v_nome_dono from public.atendentes a where a.id = v_dono;
    return jsonb_build_object(
      'ok', false, 'motivo', 'ja_tem_dono',
      'dono', coalesce(v_nome_dono, 'outra pessoa')
    );
  end if;

  update public.conversas
     set atendente_id = v_eu, atribuido_em = now(), atualizado_em = now()
   where id = p_conversa;

  insert into public.atribuicoes (
    conversa_id, telefone, de_atendente, para_atendente, motivo, regra, feita_por
  ) values (
    p_conversa, v_telefone, null, v_eu, 'manual', 'puxou-da-fila', v_eu
  );

  return jsonb_build_object('ok', true, 'motivo', 'assumida');
end $function$
;

CREATE OR REPLACE FUNCTION public.atribuir_conversa(p_conversa bigint, p_atendente uuid, p_regra text, p_motivo text DEFAULT 'automatica'::text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tel text;
  v_antes uuid;
begin
  select telefone, atendente_id into v_tel, v_antes
  from public.conversas where id = p_conversa;
  if v_tel is null then return false; end if;

  update public.conversas
     set atendente_id = p_atendente, atribuido_em = now()
   where id = p_conversa;

  insert into public.atribuicoes (conversa_id, telefone, de_atendente, para_atendente, motivo, regra)
  values (p_conversa, v_tel, v_antes, p_atendente, p_motivo, p_regra);

  return true;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.atualizar_base_cache()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$ select public.atualizar_base_cache(true); $function$
;

CREATE OR REPLACE FUNCTION public.atualizar_base_cache(p_forcar boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  t0 timestamptz := clock_timestamp();
  v_versao bigint;
begin
  -- Dois cálculos ao mesmo tempo só gastariam o dobro.
  if not pg_try_advisory_xact_lock(hashtext('atualizar_base_cache')) then
    return false;
  end if;

  select last_value into v_versao from public.base_mudancas;

  if not p_forcar
     and v_versao = (select versao from public.base_cache where id = 1)
     and (select atualizado_em from public.base_cache where id = 1) > now() - interval '10 minutes' then
    return false;
  end if;

  refresh materialized view concurrently public.base_pessoas_mv;
  refresh materialized view concurrently public.conversas_por_telefone_mv;
  update public.base_cache
     set atualizado_em = t0,
         versao = v_versao,
         segundos = round(extract(epoch from clock_timestamp() - t0)::numeric, 1)
   where id = 1;
  return true;
end $function$
;

CREATE OR REPLACE FUNCTION public.atualizar_eleicao_cobertura()
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  refresh materialized view concurrently public.eleicao_cobertura_mv;
$function$
;

CREATE OR REPLACE FUNCTION public.audio_usado(p_audio bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  update public.materiais
     set vezes = vezes + 1, ultimo_uso = now()
   where id = p_audio;
end $function$
;

CREATE OR REPLACE FUNCTION public.base_exportar(p_tipo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with todas as (
    select b.tel, b.nome, b.municipio, b.bairro,
           case when b.local = 'bahia' and b.nome is not null then 'completos'
                when b.local = 'outro_estado' then 'outro_estado'
                else 'sem_municipio' end as tipo,
           (b.local = 'a_corrigir') as municipio_a_corrigir,
           b.origem, f.ultima, b.created_at as cadastro
      from base_pessoas_mv b left join conversas_por_telefone_mv f on f.tel = b.tel
    union all
    select f.tel, f.nome_wa, null, null, 'so_numero', false, 'conversa', f.ultima, null
      from conversas_por_telefone_mv f
     where not exists (select 1 from base_pessoas_mv b where b.tel = f.tel)
    union all
    select null, nullif(btrim(nome), ''), nullif(btrim(municipio), ''), nullif(btrim(bairro), ''),
           'sem_telefone', false, nullif(btrim(created_via), ''), null, created_at
      from liderancas
     where coalesce(telefone_digitos, '') = ''
  )
  select case when public.perfil_equipe() then
    coalesce((
      select jsonb_agg(jsonb_build_object(
               'telefone', tel, 'nome', nome, 'municipio', municipio, 'bairro', bairro,
               'tipo', tipo, 'municipio_a_corrigir', municipio_a_corrigir,
               'origem', origem, 'ultima_conversa', ultima, 'cadastro', cadastro)
             order by tipo, municipio nulls last, nome nulls last)
        from todas
       where (p_tipo is null and tipo <> 'sem_telefone') or tipo = p_tipo
    ), '[]'::jsonb)
  else null end
$function$
;

CREATE OR REPLACE FUNCTION public.base_externa_adicionar(p_base uuid, p_linhas jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.perfil_admin() then
    raise exception 'Só a coordenação sobe base.' using errcode = '42501';
  end if;
  if not exists (select 1 from bases_externas where id = p_base and situacao = 'subindo') then
    raise exception 'Essa base não está recebendo linhas (já foi concluída ou não existe).';
  end if;
  return public.base_externa_gravar(p_base, p_linhas);
end $function$
;

CREATE OR REPLACE FUNCTION public.base_externa_apagar(p_base uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.perfil_admin() then
    raise exception 'Só a coordenação apaga base.' using errcode = '42501';
  end if;
  delete from bases_externas where id = p_base;
end $function$
;

CREATE OR REPLACE FUNCTION public.base_externa_concluir(p_base uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not public.perfil_admin() then
    raise exception 'Só a coordenação sobe base.' using errcode = '42501';
  end if;
  update bases_externas set situacao = 'pronta', concluida_em = now()
   where id = p_base and situacao = 'subindo';
end $function$
;

CREATE OR REPLACE FUNCTION public.base_externa_contar(p_base uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'pessoas',       count(*) filter (where telefone is not null),
    'completos',     count(*) filter (where telefone is not null and nome is not null and local = 'bahia'),
    'sem_municipio', count(*) filter (where telefone is not null and nome is not null and local in ('vazio', 'a_corrigir')),
    'a_corrigir',    count(*) filter (where telefone is not null and nome is not null and local = 'a_corrigir'),
    'so_numero',     count(*) filter (where telefone is not null and nome is null),
    'outro_estado',  count(*) filter (where telefone is not null and nome is not null and local = 'outro_estado'),
    'sem_telefone',  count(*) filter (where telefone is null),
    -- ── O DDD, que vale quando a cidade não existe ──────────────────────────
    --
    -- `telefone` aqui está sempre sem o 55 (é o que `base_externa_gravar`
    -- aceita: 10 ou 11 dígitos), então os dois primeiros dígitos SÃO o DDD.
    -- Nenhum `substring` esperto é preciso, e nenhum deve ser usado: no dia em
    -- que um telefone entrar com o 55 na frente, o certo é a gravação recusar,
    -- não esta conta adivinhar.
    'ddd_bahia',     count(*) filter (where telefone is not null
                                        and left(telefone, 2) in ('71','73','74','75','77')),
    'ddd_fora',      count(*) filter (where telefone is not null
                                        and left(telefone, 2) not in ('71','73','74','75','77'))
  )
  from bases_externas_pessoas where base_id = p_base
$function$
;

CREATE OR REPLACE FUNCTION public.base_externa_criar(p_nome text, p_categoria text, p_descricao text, p_arquivo text, p_linhas integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_id uuid;
begin
  if not public.perfil_admin() then
    raise exception 'Só a coordenação sobe base.' using errcode = '42501';
  end if;
  if nullif(btrim(p_nome), '') is null then
    raise exception 'A base precisa de um nome.';
  end if;
  if exists (select 1 from bases_externas where lower(btrim(nome)) = lower(btrim(p_nome))) then
    raise exception 'Já existe uma base chamada "%". Escolha outro nome ou apague a antiga.', btrim(p_nome);
  end if;

  insert into bases_externas (nome, categoria, descricao, arquivo, linhas_arquivo, criada_por, criada_por_email)
  values (btrim(p_nome), coalesce(p_categoria, 'outra'), nullif(btrim(p_descricao), ''), p_arquivo,
          coalesce(p_linhas, 0), auth.uid(), (select email from auth.users where id = auth.uid()))
  returning id into v_id;
  return v_id;
end $function$
;

CREATE OR REPLACE FUNCTION public.base_externa_cruzar(p_telefones text[])
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with pedido as materialized (
    select distinct public.fone_canonico(t) as f
      from unnest(coalesce(p_telefones, '{}')) t
     where public.fone_canonico(t) <> ''
  ),
  campanha as materialized (
    select public.fone_canonico(telefone) as f
      from liderancas where telefone is not null
    union
    select public.fone_canonico(telefone)
      from conversas where telefone is not null and telefone not like 'lid.%'
  ),
  bases as materialized (
    select distinct public.fone_canonico(telefone) as f
      from bases_externas_pessoas where telefone is not null
  )
  select case when not public.perfil_admin() then null else jsonb_build_object(
    -- Só os telefones que VIERAM na pergunta e já são conhecidos. A lista de
    -- quem a campanha tem não sai daqui.
    'campanha', coalesce((select jsonb_agg(p.f) from pedido p
                           where exists (select 1 from campanha c where c.f = p.f)), '[]'::jsonb),
    'bases',    coalesce((select jsonb_agg(p.f) from pedido p
                           where exists (select 1 from bases b where b.f = p.f)
                             and not exists (select 1 from campanha c where c.f = p.f)), '[]'::jsonb)
  ) end
$function$
;

CREATE OR REPLACE FUNCTION public.base_externa_exportar(p_base uuid, p_tipo text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when not public.perfil_equipe() then null else coalesce((
    select jsonb_agg(jsonb_build_object(
             'telefone', telefone, 'nome', nome, 'municipio', coalesce(municipio_oficial, municipio),
             'municipio_a_corrigir', local = 'a_corrigir', 'bairro', bairro, 'extras', extras,
             'tipo', case
               when telefone is null then 'sem_telefone'
               when nome is null then 'so_numero'
               when local = 'bahia' then 'completos'
               when local = 'outro_estado' then 'outro_estado'
               else 'sem_municipio' end
           ) order by linha)
      from bases_externas_pessoas
     where base_id = p_base
       and case coalesce(p_tipo, '')
             when ''              then telefone is not null
             when 'completos'     then telefone is not null and nome is not null and local = 'bahia'
             when 'sem_municipio' then telefone is not null and nome is not null and local in ('vazio', 'a_corrigir')
             when 'so_numero'     then telefone is not null and nome is null
             when 'outro_estado'  then telefone is not null and nome is not null and local = 'outro_estado'
             when 'sem_telefone'  then telefone is null
             -- ── OS DOIS NOVOS, POR DDD ─────────────────────────────────────
             -- `telefone` aqui está sempre sem o 55 (é o que base_externa_gravar
             -- aceita: 10 ou 11 dígitos), então os dois primeiros dígitos SÃO o
             -- DDD. Nenhum recorte esperto é necessário, e nenhum deve ser
             -- usado: no dia em que um telefone entrar com o 55 na frente, o
             -- certo é a gravação recusar, não esta conta adivinhar.
             when 'ddd_bahia'     then telefone is not null
                                        and left(telefone, 2) in ('71','73','74','75','77')
             when 'ddd_fora'      then telefone is not null
                                        and left(telefone, 2) not in ('71','73','74','75','77')
             else false end
  ), '[]'::jsonb) end
$function$
;

CREATE OR REPLACE FUNCTION public.base_externa_gravar(p_base uuid, p_linhas jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_antes integer;
  v_depois integer;
begin
  select count(*) into v_antes from bases_externas_pessoas where base_id = p_base;

  with bruto as (
    select (x->>'linha')::int as linha,
           nullif(btrim(x->>'nome'), '')      as nome,
           -- Só tira o 55 do país; nunca corta pela direita, que num fixo
           -- 55 71 3333-4444 comeria o DDD.
           regexp_replace(regexp_replace(coalesce(x->>'telefone', ''), '\D', '', 'g'), '^55(?=[0-9]{10,11}$)', '') as tel,
           nullif(btrim(x->>'municipio'), '') as municipio,
           nullif(btrim(x->>'bairro'), '')    as bairro,
           coalesce(x->'extras', '{}'::jsonb) as extras
      from jsonb_array_elements(p_linhas) x
  ),
  limpo as (
    select linha, nome, municipio, bairro, extras,
           case when tel ~ '^[0-9]{10,11}$' then tel end as telefone
      from bruto
     where nome is not null or tel is not null or municipio is not null
  ),
  cidades as (
    select m.municipio, public.local_do_municipio(m.municipio) as local, mb.nome as oficial
      from (select distinct municipio from limpo where municipio is not null) m
      left join municipios_ba mb on mb.chave = public.chave_municipio(m.municipio)
  ),
  unico as (
    select distinct on (coalesce(l.telefone, 'linha:' || l.linha))
           l.*, coalesce(c.local, 'vazio') as local, c.oficial
      from limpo l left join cidades c on c.municipio = l.municipio
     order by coalesce(l.telefone, 'linha:' || l.linha),
              (c.local = 'bahia') desc nulls last, (l.nome is not null) desc, l.linha
  )
  insert into bases_externas_pessoas as p
         (base_id, linha, nome, telefone, municipio, municipio_oficial, local, bairro, extras)
  select p_base, linha, nome, telefone, municipio, oficial, local, bairro, extras from unico
  on conflict (base_id, telefone) where telefone is not null do update set
    nome              = coalesce(p.nome, excluded.nome),
    municipio         = case when p.local = 'bahia' or excluded.local = 'vazio' then p.municipio else excluded.municipio end,
    municipio_oficial = case when p.local = 'bahia' or excluded.local = 'vazio' then p.municipio_oficial else excluded.municipio_oficial end,
    local             = case when p.local = 'bahia' or excluded.local = 'vazio' then p.local else excluded.local end,
    bairro            = coalesce(p.bairro, excluded.bairro),
    extras            = excluded.extras || p.extras;

  select count(*) into v_depois from bases_externas_pessoas where base_id = p_base;
  return jsonb_build_object('recebidas', jsonb_array_length(p_linhas), 'novas', v_depois - v_antes);
end $function$
;

CREATE OR REPLACE FUNCTION public.base_externa_reabrir(p_base uuid, p_arquivo text, p_linhas integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_nome text;
begin
  if not public.perfil_admin() then
    raise exception 'Só a coordenação sobe base.' using errcode = '42501';
  end if;

  update bases_externas
     set situacao       = 'subindo',
         arquivo        = case when coalesce(btrim(p_arquivo), '') = '' then arquivo
                               when arquivo is null or arquivo = p_arquivo then p_arquivo
                               else arquivo || ' + ' || p_arquivo end,
         linhas_arquivo = linhas_arquivo + coalesce(p_linhas, 0)
   where id = p_base
  returning nome into v_nome;

  if v_nome is null then
    raise exception 'Essa base não existe.';
  end if;
  return jsonb_build_object('ok', true, 'nome', v_nome);
end $function$
;

CREATE OR REPLACE FUNCTION public.base_externa_resumo(p_base uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when not public.perfil_equipe() then null else (
    select jsonb_build_object(
             'id', b.id, 'nome', b.nome, 'categoria', b.categoria, 'descricao', b.descricao,
             'arquivo', b.arquivo, 'situacao', b.situacao, 'linhas_arquivo', b.linhas_arquivo,
             'criada_em', b.criada_em, 'criada_por', b.criada_por_email,
             'extras', coalesce((select jsonb_agg(distinct k order by k)
                                   from bases_externas_pessoas p, jsonb_object_keys(p.extras) k
                                  where p.base_id = b.id), '[]'::jsonb),
             'municipios', coalesce((
               select jsonb_agg(jsonb_build_object('nome', municipio_oficial, 'qtd', qtd) order by qtd desc, municipio_oficial)
                 from (select municipio_oficial, count(*) as qtd from bases_externas_pessoas
                        where base_id = b.id and local = 'bahia' and telefone is not null
                        group by municipio_oficial) t), '[]'::jsonb),
             'a_corrigir_lista', coalesce((
               select jsonb_agg(jsonb_build_object('nome', municipio, 'qtd', qtd) order by qtd desc, municipio)
                 from (select municipio, count(*) as qtd from bases_externas_pessoas
                        where base_id = b.id and local = 'a_corrigir' and telefone is not null
                        group by municipio order by 2 desc limit 30) t), '[]'::jsonb)
           ) || public.base_externa_contar(b.id)
      from bases_externas b where b.id = p_base
  ) end
$function$
;

CREATE OR REPLACE FUNCTION public.base_externa_servico_abrir(p_nome text, p_categoria text, p_descricao text, p_arquivo text, p_linhas integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_id uuid;
begin
  if nullif(btrim(p_nome), '') is null then
    raise exception 'A base precisa de um nome.';
  end if;

  select id into v_id from bases_externas where lower(btrim(nome)) = lower(btrim(p_nome));

  if v_id is null then
    insert into bases_externas (nome, categoria, descricao, arquivo, linhas_arquivo, situacao)
    values (btrim(p_nome), coalesce(p_categoria, 'outra'), nullif(btrim(p_descricao), ''),
            p_arquivo, coalesce(p_linhas, 0), 'subindo')
    returning id into v_id;
  else
    update bases_externas
       set situacao       = 'subindo',
           arquivo        = case when arquivo is null or arquivo = p_arquivo then p_arquivo
                                 else arquivo || ' + ' || p_arquivo end,
           linhas_arquivo = linhas_arquivo + coalesce(p_linhas, 0)
     where id = v_id;
  end if;

  return v_id;
end $function$
;

CREATE OR REPLACE FUNCTION public.base_externa_servico_concluir(p_base uuid)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  update bases_externas set situacao = 'pronta', concluida_em = now() where id = p_base;
$function$
;

CREATE OR REPLACE FUNCTION public.base_externa_zeros()
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select '{"pessoas":0,"completos":0,"sem_municipio":0,"a_corrigir":0,"so_numero":0,"outro_estado":0,"sem_telefone":0}'::jsonb
$function$
;

CREATE OR REPLACE FUNCTION public.base_geo()
 RETURNS TABLE(local text, bairro text, escrito text, municipio text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select b.local, b.bairro, b.municipio, mb.nome
    from base_pessoas_mv b
    left join municipios_ba mb on mb.chave = chave_municipio(b.municipio)
   where b.nome is not null
     and (select public.perfil_equipe())
$function$
;

CREATE OR REPLACE FUNCTION public.base_marcar_mudanca()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  perform nextval('public.base_mudancas');
  return null;
end $function$
;

CREATE OR REPLACE FUNCTION public.base_resumo()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when public.perfil_equipe() then jsonb_build_object(
    'completos',     (select count(*) from base_pessoas_mv where local = 'bahia' and nome is not null),
    'outro_estado',  (select count(*) from base_pessoas_mv where local = 'outro_estado'),
    'sem_municipio', (select count(*) from base_pessoas_mv where local in ('vazio', 'a_corrigir')
                        or (local = 'bahia' and nome is null)),
    'a_corrigir',    (select count(*) from base_pessoas_mv where local = 'a_corrigir'),
    'so_numero',     (select count(*) from conversas_por_telefone_mv f
                       where not exists (select 1 from base_pessoas_mv b where b.tel = f.tel)),
    'sem_telefone',  (select count(*) from liderancas where coalesce(telefone_digitos, '') = ''),
    'repetidas',     (select count(*) - count(distinct right(telefone_digitos, 11))
                        from liderancas where coalesce(telefone_digitos, '') <> ''),
    'fichas',        (select count(*) from liderancas),
    'atualizado_em', (select atualizado_em from base_cache where id = 1)
  ) else null end
$function$
;

CREATE OR REPLACE FUNCTION public.base_tudo_exportar()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
 SET statement_timeout TO '55s'
AS $function$
  select case when not public.perfil_equipe() then null else coalesce((
    select jsonb_agg(jsonb_build_object(
             'telefone',  fone,
             'nome',      nome,
             'municipio', coalesce(mun_bahia, mun_qualquer),
             'bairro',    bairro,
             'local',     local,
             'bases',     bases
           ) order by (local = 'bahia') desc, coalesce(mun_bahia, mun_qualquer) nulls last, nome nulls last)
      from (
        select t.fone,
               min(t.nome) filter (where t.nome is not null)              as nome,
               min(t.municipio) filter (where t.local = 'bahia')          as mun_bahia,
               min(t.municipio) filter (where t.municipio is not null)    as mun_qualquer,
               min(t.bairro) filter (where t.bairro is not null)          as bairro,
               -- Está na Bahia em QUALQUER origem => é da Bahia. A gaveta que
               -- não sabia a cidade não desmente a que sabia.
               case when bool_or(t.local = 'bahia') then 'bahia'
                    when bool_or(t.local = 'outro_estado') then 'outro_estado'
                    when bool_or(t.local = 'a_corrigir') then 'a_corrigir'
                    else 'vazio' end                                      as local,
               string_agg(distinct t.base, ' + ' order by t.base)         as bases
          from (
            -- 1. as gavetas externas, exatamente como a função antiga as lê
            select p.fone,
                   p.nome,
                   coalesce(p.municipio_oficial, p.municipio) as municipio,
                   p.bairro,
                   p.local,
                   b.nome as base
              from bases_externas_pessoas p
              join bases_externas b on b.id = p.base_id
             where p.fone <> ''

            union all

            -- 2. a REDE: quem tem ficha
            select public.fone_canonico(l.telefone),
                   nullif(btrim(l.nome), ''),
                   mb.nome,
                   nullif(btrim(l.bairro), ''),
                   case when mb.nome is not null then 'bahia' else 'vazio' end,
                   'Base da campanha'
              from liderancas l
              left join municipios_ba mb on mb.chave = public.chave_municipio(l.municipio)
             where l.telefone is not null

            union all

            -- 3. QUEM CONVERSOU, mesmo sem ficha. É a parte que mais faltava:
            --    gente que escreveu para a campanha e nunca foi cadastrada.
            select public.fone_canonico(c.telefone),
                   coalesce(nullif(btrim(c.nome), ''), nullif(btrim(c.nome_sugerido), '')),
                   mb.nome,
                   nullif(btrim(c.bairro), ''),
                   case when mb.nome is not null then 'bahia' else 'vazio' end,
                   'Base da campanha'
              from conversas c
              left join municipios_ba mb
                     on mb.chave = public.chave_municipio(coalesce(c.municipio, c.municipio_sugerido))
             where c.telefone is not null
          ) t
         -- LID e lixo ficam de fora: 10 ou 11 dígitos é telefone brasileiro, o
         -- resto é o identificador opaco do WhatsApp, que não disca.
         where length(t.fone) in (10, 11)
         group by t.fone
      ) z
  ), '[]'::jsonb) end
$function$
;

CREATE OR REPLACE FUNCTION public.bases_externas_exportar_tudo()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when not public.perfil_equipe() then null else coalesce((
    select jsonb_agg(jsonb_build_object(
             'telefone',  fone,
             'nome',      nome,
             'municipio', coalesce(mun_bahia, mun_qualquer),
             'bairro',    bairro,
             'local',     local,
             'bases',     bases
           ) order by (local = 'bahia') desc, coalesce(mun_bahia, mun_qualquer) nulls last, nome nulls last)
      from (
        select p.fone,
               min(p.nome) filter (where p.nome is not null)                as nome,
               min(coalesce(p.municipio_oficial, p.municipio))
                 filter (where p.local = 'bahia')                            as mun_bahia,
               min(p.municipio) filter (where p.municipio is not null)       as mun_qualquer,
               min(p.bairro)    filter (where p.bairro is not null)          as bairro,
               -- Se a pessoa está na Bahia em QUALQUER base, ela é da Bahia: a
               -- gaveta que não sabia a cidade não desmente a que sabia.
               case when bool_or(p.local = 'bahia') then 'bahia'
                    when bool_or(p.local = 'outro_estado') then 'outro_estado'
                    when bool_or(p.local = 'a_corrigir') then 'a_corrigir'
                    else 'vazio' end                                         as local,
               string_agg(distinct b.nome, ' + ' order by b.nome)            as bases
          from bases_externas_pessoas p
          join bases_externas b on b.id = p.base_id
         where p.fone <> ''
         group by p.fone
      ) z
  ), '[]'::jsonb) end
$function$
;

CREATE OR REPLACE FUNCTION public.bases_externas_lista()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when not public.perfil_equipe() then null else coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', b.id, 'nome', b.nome, 'categoria', b.categoria, 'descricao', b.descricao,
             'arquivo', b.arquivo, 'situacao', b.situacao, 'linhas_arquivo', b.linhas_arquivo,
             'criada_em', b.criada_em, 'criada_por', b.criada_por_email
           ) || coalesce(c.contagem, public.base_externa_zeros())
           order by b.criada_em desc)
      from bases_externas b
      left join lateral (select public.base_externa_contar(b.id) as contagem) c on true
  ), '[]'::jsonb) end
$function$
;

CREATE OR REPLACE FUNCTION public.bases_somatoria()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with campanha as materialized (
    select tel from base_pessoas_mv where tel is not null
    union
    select tel from conversas_por_telefone_mv where tel is not null
  ),
  externas as materialized (
    select base_id, telefone as tel from bases_externas_pessoas where telefone is not null
  ),
  -- ── A PERGUNTA CARA, RESPONDIDA UMA VEZ POR PESSOA ───────────────────────
  --
  -- "esta pessoa já é da campanha?" era um `not exists` dentro de um `filter`
  -- de agregação, e isso o planejador não converte em anti-join: ele avalia por
  -- linha. Eram 29 mil linhas varrendo 20 mil, 587 milhões de comparações.
  --
  -- Como `left join`, vira hash: uma passada, e a resposta fica guardada numa
  -- coluna que o `filter` lê de graça.
  --
  -- `campanha` sai de um `union`, então `tel` é único ali dentro e este join
  -- NÃO multiplica linha — se multiplicasse, `pessoas` passaria a contar mais
  -- gente do que existe.
  externas_marcadas as materialized (
    select e.base_id, e.tel, (c.tel is null) as nova
      from externas e
      left join campanha c on c.tel = e.tel
  ),
  todas as (
    select 'campanha'::text as base, tel from campanha
    union all
    select base_id::text, tel from externas
  ),
  por_tel as materialized (
    select tel, count(distinct base) as bases from todas group by tel
  ),
  -- Mesmo conserto do de cima: era `not exists` por linha de `por_tel`.
  por_tel_fora as (
    select p.tel from por_tel p
    left join campanha c on c.tel = p.tel
    where c.tel is null
  ),
  por_base as (
    select b.id, b.nome, b.situacao,
           count(e.tel) as pessoas,
           count(e.tel) filter (where e.nova) as novas
      from bases_externas b
      left join externas_marcadas e on e.base_id = b.id
     group by b.id, b.nome, b.situacao
  )
  select case when not public.perfil_equipe() then null else jsonb_build_object(
    'campanha',        (select count(*) from campanha),
    'externas',        coalesce((select jsonb_agg(jsonb_build_object(
                                   'id', id, 'nome', nome, 'situacao', situacao,
                                   'pessoas', pessoas, 'novas', novas) order by pessoas desc)
                                   from por_base), '[]'::jsonb),
    'soma',            (select count(*) from todas),
    'unicas',          (select count(*) from por_tel),
    'em_mais_de_uma',  (select count(*) from por_tel where bases > 1),
    'fora_da_campanha',(select count(*) from por_tel_fora)
  ) end
$function$
;

CREATE OR REPLACE FUNCTION public.bases_venn()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with campanha as (
    select tel from base_pessoas_mv where tel is not null
    union
    select tel from conversas_por_telefone_mv where tel is not null
  ),
  todas as (
    select 'campanha'::text as base, tel from campanha
    union all
    select base_id::text, telefone from bases_externas_pessoas where telefone is not null
  ),
  -- Uma linha por pessoa, com a lista ORDENADA das bases em que ela está.
  -- Ordenar é o que faz {a,b} e {b,a} caírem na mesma região.
  por_pessoa as (
    select tel, array_agg(distinct base order by base) as bases
      from todas group by tel
  )
  select case when not public.perfil_equipe() then null else jsonb_build_object(
    -- O catálogo, para a tela saber o que desenhar e com que nome.
    'bases', jsonb_build_array(
      jsonb_build_object('id', 'campanha', 'nome', 'Base da campanha',
                         'nota', 'Cadastros e quem conversou')
    ) || coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id::text, 'nome', b.nome,
                                          'nota', b.categoria)
                       order by b.criada_em)
        from bases_externas b), '[]'::jsonb),
    -- As regiões. `pessoas` nunca se sobrepõe entre linhas: cada pessoa está
    -- em exatamente uma região, que é a definição.
    'regioes', coalesce((
      select jsonb_agg(jsonb_build_object('bases', bases, 'pessoas', n)
                       order by n desc)
        from (select bases, count(*) as n from por_pessoa group by bases) r
    ), '[]'::jsonb)
  ) end
$function$
;

CREATE OR REPLACE FUNCTION public.cadastrar_lead_publico(p_code text, p_nome text, p_telefone text, p_municipio text, p_bairro text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_parent uuid; v_code text;
begin
  select id into v_parent from public.liderancas where link_code = p_code limit 1;
  if v_parent is null then return 'link-invalido'; end if;
  if coalesce(btrim(p_nome),'') = '' then return 'sem-nome'; end if;
  v_code := lower(substr(md5(random()::text || clock_timestamp()::text), 1, 6));
  insert into public.liderancas (nome, telefone, municipio, bairro, parent_id, tipo, created_via, link_code)
  values (btrim(p_nome), nullif(btrim(p_telefone),''), nullif(btrim(p_municipio),''), nullif(btrim(p_bairro),''), v_parent, 'lead', 'afiliado', v_code);
  return 'ok';
end; $function$
;

CREATE OR REPLACE FUNCTION public.cadastrar_manual(p_nome text, p_telefone text, p_municipio text DEFAULT NULL::text, p_bairro text DEFAULT NULL::text, p_tipo text DEFAULT 'lead'::text, p_tags bigint[] DEFAULT '{}'::bigint[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_dig      text := nullif(right(public.so_digitos(p_telefone), 11), '');
  -- UUID, e não bigint. liderancas.id é uuid; conversas.id e tags.id são
  -- bigint. A mistura nesta base é real, e supor um tipo só quebrou aqui.
  v_id       uuid;
  v_ja       uuid;
  v_quem     uuid := auth.uid();
  v_tipo     text := case when p_tipo = 'lideranca' then 'lideranca' else 'lead' end;
  v_numero   bigint;
  v_conversa bigint;
  v_tag      bigint;
begin
  if not public.perfil_atendimento() then
    return jsonb_build_object('ok', false, 'erro', 'Sem permissão para cadastrar.');
  end if;
  if coalesce(trim(p_nome), '') = '' then
    return jsonb_build_object('ok', false, 'erro', 'O nome é obrigatório.');
  end if;
  if v_dig is null or length(v_dig) < 10 then
    return jsonb_build_object('ok', false, 'erro', 'Telefone incompleto — precisa de DDD e número.');
  end if;

  select id into v_ja from public.liderancas where telefone_digitos = v_dig limit 1;

  if v_ja is not null then
    update public.liderancas set
      nome           = coalesce(nullif(trim(p_nome), ''), nome),
      municipio      = coalesce(municipio, nullif(trim(p_municipio), '')),
      bairro         = coalesce(bairro, nullif(trim(p_bairro), '')),
      cadastrado_por = coalesce(cadastrado_por, v_quem)
    where id = v_ja;
    v_id := v_ja;
  else
    insert into public.liderancas (
      nome, telefone, municipio, bairro, tipo, created_via, cadastrado_por
    ) values (
      trim(p_nome), p_telefone, nullif(trim(p_municipio), ''),
      nullif(trim(p_bairro), ''), v_tipo, 'manual', v_quem
    ) returning id into v_id;
  end if;

  select n.id into v_numero
    from public.numeros n
   where n.atendente_id = v_quem and n.ativo
   order by n.ordem limit 1;

  select c.id into v_conversa
    from public.conversas c
   where right(public.so_digitos(c.telefone), 11) = v_dig
     and c.telefone not like 'lid.%'
     and (v_numero is null or c.numero_id = v_numero or c.numero_id is null)
   order by (c.encerrada_em is null) desc, c.ultima_msg_at desc nulls last
   limit 1;

  if v_conversa is null then
    insert into public.conversas (
      telefone, nome, numero_id, atendente_id, atribuido_em,
      municipio, bairro, tipo, origem,
      primeira_msg_at, primeira_resp_at,
      ultima_msg, ultima_msg_at, ultima_direcao, total_mensagens,
      lideranca_id, cadastrado_em, cadastrado_por
    ) values (
      p_telefone, trim(p_nome), v_numero, v_quem, now(),
      nullif(trim(p_municipio), ''), nullif(trim(p_bairro), ''), 'lead', 'manual',
      now(), now(),
      'Atendida por telefone e cadastrada', now(), 'outbound', 0,
      v_id, now(), v_quem
    ) returning id into v_conversa;
  else
    update public.conversas set
      nome             = coalesce(nome, trim(p_nome)),
      municipio        = coalesce(municipio, nullif(trim(p_municipio), '')),
      bairro           = coalesce(bairro, nullif(trim(p_bairro), '')),
      lideranca_id     = coalesce(lideranca_id, v_id),
      cadastrado_em    = coalesce(cadastrado_em, now()),
      cadastrado_por   = coalesce(cadastrado_por, v_quem),
      atendente_id     = coalesce(atendente_id, v_quem),
      primeira_resp_at = coalesce(primeira_resp_at, now()),
      atualizado_em    = now()
    where id = v_conversa;
  end if;

  if p_tags is not null then
    foreach v_tag in array p_tags loop
      insert into public.conversa_tags (conversa_id, tag_id)
      values (v_conversa, v_tag)
      on conflict do nothing;
    end loop;
  end if;

  return jsonb_build_object(
    'ok', true, 'id', v_id, 'conversa', v_conversa, 'ja_existia', v_ja is not null
  );
end $function$
;

CREATE OR REPLACE FUNCTION public.cadastros_de_hoje()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_dia timestamptz := date_trunc('day', now() at time zone 'America/Bahia')
                       at time zone 'America/Bahia';
begin
  if not public.perfil_atendimento() then
    return jsonb_build_object('ok', false);
  end if;

  return jsonb_build_object(
    'ok', true,
    'meus', (select count(*) from public.liderancas
              where created_via = 'manual'
                and cadastrado_por = auth.uid()
                and created_at >= v_dia),
    'equipe', case when public.perfil_supervisao() then (
                select coalesce(jsonb_agg(x order by x->>'nome'), '[]'::jsonb) from (
                  select jsonb_build_object('nome', coalesce(p.nome, 'sem nome'),
                                            'quantos', count(*)) as x
                    from public.liderancas l
                    left join public.profiles p on p.id = l.cadastrado_por
                   where l.created_via = 'manual' and l.created_at >= v_dia
                   group by p.nome
                ) t
              ) else null end
  );
end $function$
;

CREATE OR REPLACE FUNCTION public.cadastros_por_cidade()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(jsonb_object_agg(chave, n), '{}'::jsonb)
    from (
      select lower(public.unaccent_simples(btrim(municipio))) as chave,
             count(*) as n
        from public.liderancas
       where coalesce(tipo, 'lideranca') <> 'contato'
         and municipio is not null
         and btrim(municipio) <> ''
       group by 1
    ) x;
$function$
;

CREATE OR REPLACE FUNCTION public.chave_etiqueta(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select regexp_replace(
           regexp_replace(
             lower(trim(coalesce(public.unaccent_simples(t), ''))),
             '(es|s)$', ''
           ),
           '[^a-z0-9]+', '', 'g'
         );
$function$
;

CREATE OR REPLACE FUNCTION public.chave_municipio(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select btrim(regexp_replace(lower(public.unaccent_simples(coalesce(t, ''))), '[^a-z0-9]+', ' ', 'g'))
$function$
;

CREATE OR REPLACE FUNCTION public.classificacoes_no_periodo(p_dias integer DEFAULT 1, p_atendente uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with lim as (
    -- p_dias = 1 é "hoje": da meia-noite da Bahia até agora. É o mesmo recorte
    -- que a tela chama de Hoje, para os dois números serem comparáveis.
    select case
             when p_dias <= 1
               then date_trunc('day', now() at time zone 'America/Bahia')
                      at time zone 'America/Bahia'
             else now() - make_interval(days => p_dias)
           end as desde
  ),
  marcas as (
    select t.valor                as status,
           ct.marcada_por         as quem,
           ct.conversa_id
      from public.conversa_tags ct
      join public.tags t on t.id = ct.tag_id
      cross join lim
     where t.eixo in ('status', 'perfil')
       and ct.marcada_em >= lim.desde
       and (p_atendente is null or ct.marcada_por = p_atendente)
  )
  select jsonb_build_object(
    'total',  (select count(*) from marcas),
    'pessoas',(select count(distinct conversa_id) from marcas),
    'status', coalesce((
       select jsonb_object_agg(status, n)
         from (select status, count(*) as n from marcas group by 1) x
    ), '{}'::jsonb),
    'por_atendente', coalesce((
       select jsonb_agg(jsonb_build_object('nome', nome, 'marcou', n) order by n desc)
         from (
           select coalesce(p.nome, '(sem conta)') as nome, count(*) as n
             from marcas m left join public.profiles p on p.id = m.quem
            group by 1
         ) y
    ), '[]'::jsonb)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.conferir_telefone(p_telefone text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_dig text := nullif(right(public.so_digitos(p_telefone), 11), '');
  v_l   record;
begin
  if not public.perfil_atendimento() then
    return jsonb_build_object('ok', false, 'motivo', 'sem permissao');
  end if;

  -- Telefone curto ainda está sendo digitado. Responder "não existe" faria a
  -- tela piscar "pode cadastrar" a cada tecla.
  if v_dig is null or length(v_dig) < 10 then
    return jsonb_build_object('ok', true, 'curto', true);
  end if;

  select l.nome, l.municipio, l.bairro, l.created_at, p.nome as quem
    into v_l
    from public.liderancas l
    left join public.profiles p on p.id = l.cadastrado_por
   where l.telefone_digitos = v_dig
   limit 1;

  if v_l.nome is null then
    return jsonb_build_object('ok', true, 'existe', false);
  end if;

  -- SÓ O SUFICIENTE. Nome, cidade e quem cadastrou respondem "não duplique" e
  -- "fale com fulana". A ficha inteira seria a base vazando por uma consulta
  -- que qualquer atendente repete variando o telefone.
  return jsonb_build_object(
    'ok', true, 'existe', true,
    'nome', v_l.nome, 'municipio', v_l.municipio, 'bairro', v_l.bairro,
    'quem', v_l.quem, 'quando', v_l.created_at
  );
end $function$
;

CREATE OR REPLACE FUNCTION public.confirmar_cadastro(p_conversa bigint, p_nome text, p_municipio text, p_bairro text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_tel     text;
  v_dig     text;
  v_pai     uuid;
  v_id      uuid;
  v_ja      uuid;
  v_quem    uuid := auth.uid();
begin
  select telefone, lideranca_id into v_tel, v_pai
    from public.conversas where id = p_conversa;
  if v_tel is null then
    return jsonb_build_object('ok', false, 'erro', 'conversa não encontrada');
  end if;

  v_dig := right(public.so_digitos(v_tel), 11);

  select id into v_ja from public.liderancas where telefone_digitos = v_dig limit 1;

  if v_ja is not null then
    -- JÁ EXISTE: completa o que está vazio e NÃO reescreve o que já foi
    -- preenchido. Quem cadastrou primeiro pode ter conferido na mão.
    update public.liderancas set
      nome           = coalesce(nullif(trim(p_nome), ''), nome),
      municipio      = coalesce(municipio, nullif(trim(p_municipio), '')),
      bairro         = coalesce(bairro, nullif(trim(p_bairro), '')),
      cadastrado_por = coalesce(cadastrado_por, v_quem)
    where id = v_ja;
    v_id := v_ja;
  else
    insert into public.liderancas (
      nome, telefone, municipio, bairro, parent_id, tipo, created_via, cadastrado_por
    )
    values (
      nullif(trim(p_nome), ''), v_tel, nullif(trim(p_municipio), ''),
      nullif(trim(p_bairro), ''), v_pai, 'lead', 'whatsapp', v_quem
    )
    returning id into v_id;
  end if;

  update public.conversas set
    nome           = coalesce(nullif(trim(p_nome), ''), nome),
    municipio      = nullif(trim(p_municipio), ''),
    bairro         = nullif(trim(p_bairro), ''),
    lideranca_id   = v_id,
    cadastrado_em  = now(),
    cadastrado_por = v_quem
  where id = p_conversa;

  -- ── AS OUTRAS CONVERSAS DA MESMA PESSOA JÁ NASCEM CADASTRADAS ───────────
  --
  -- É o que fecha o ciclo com vários números: cadastrou pelo número 1, a
  -- conversa do número 3 para de pedir cadastro sozinha. Sem isto, a segunda
  -- menina continuaria vendo o formulário e perguntando tudo de novo.
  update public.conversas set
    nome          = coalesce(nome, nullif(trim(p_nome), '')),
    municipio     = coalesce(municipio, nullif(trim(p_municipio), '')),
    bairro        = coalesce(bairro, nullif(trim(p_bairro), '')),
    lideranca_id  = v_id,
    cadastrado_em = now(),
    cadastrado_por = v_quem
  where telefone = v_tel
    and id <> p_conversa
    and cadastrado_em is null;

  return jsonb_build_object(
    'ok', true, 'lideranca_id', v_id, 'ja_existia', v_ja is not null
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.conta_de_lideranca()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.liderancas where auth_uid = auth.uid()
  );
$function$
;

CREATE OR REPLACE FUNCTION public.contar_perfil(p_perfil text, p_desde timestamp with time zone)
 RETURNS bigint
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select count(*) from public.conversas
   where p_perfil = any(perfis)
     and coalesce(primeira_msg_at, criado_em) >= p_desde;
$function$
;

CREATE OR REPLACE FUNCTION public.conversa_cai_no_padrao()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.departamento_id is null then
    select d.id into new.departamento_id
      from public.departamentos d
     where d.padrao and d.ativo
     limit 1;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.conversa_do_telefone(p_telefone text, p_nome text DEFAULT NULL::text, p_instancia text DEFAULT NULL::text, p_foto text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_id bigint;
begin
  insert into public.conversas (telefone, nome, instancia, foto_url)
  values (p_telefone, p_nome, p_instancia, p_foto)
  on conflict (telefone) do update set
    -- O nome só é preenchido, nunca sobrescrito: quem cadastrou na mão sabia
    -- mais do que o apelido que a pessoa pôs no WhatsApp.
    nome          = coalesce(conversas.nome, excluded.nome),
    foto_url      = coalesce(excluded.foto_url, conversas.foto_url),
    atualizado_em = now()
  returning id into v_id;
  return v_id;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.conversa_marca_entrada()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.direcao = 'inbound' then
    update public.conversas
       set ultima_entrada_at = greatest(
             coalesce(ultima_entrada_at, new.momento),
             new.momento
           )
     where id = new.conversa_id;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.conversa_municipio_na_grafia_oficial()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  v_nome text;
begin
  if new.municipio is not null then
    new.municipio := btrim(new.municipio);
    select nome into v_nome from public.municipios_ba
     where chave = public.chave_municipio(new.municipio);
    if v_nome is not null then new.municipio := v_nome; end if;
  end if;

  if new.municipio_sugerido is not null then
    new.municipio_sugerido := btrim(new.municipio_sugerido);
    select nome into v_nome from public.municipios_ba
     where chave = public.chave_municipio(new.municipio_sugerido);
    if v_nome is not null then new.municipio_sugerido := v_nome; end if;
  end if;

  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.conversa_nasce_com_dona()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_dona uuid;
begin
  -- Já tem dono (transferência, cadastro manual): não mexe.
  if new.atendente_id is not null or new.numero_id is null then
    return new;
  end if;

  select n.atendente_id into v_dona
    from public.numeros n
   where n.id = new.numero_id and n.ativo;

  if v_dona is not null then
    new.atendente_id := v_dona;
    new.atribuido_em := now();
  end if;

  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.conversa_nasce_conhecida()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_dig  text;
  v_lid  record;
begin
  -- Só quando a conversa NASCE, e só se ainda não veio preenchida.
  if new.cadastrado_em is not null then
    return new;
  end if;

  v_dig := right(public.so_digitos(new.telefone), 11);
  if v_dig is null or length(v_dig) < 10 then
    return new;
  end if;

  select l.id, l.nome, l.municipio, l.bairro, l.cadastrado_por
    into v_lid
    from public.liderancas l
   where l.telefone_digitos = v_dig
   limit 1;

  if v_lid.id is null then
    return new;
  end if;

  -- `coalesce` em tudo: o que já veio na conversa manda. O nome do perfil do
  -- WhatsApp pode estar mais atual que o da base de dois anos atrás.
  new.lideranca_id   := v_lid.id;
  new.nome           := coalesce(new.nome, v_lid.nome);
  new.municipio      := coalesce(new.municipio, v_lid.municipio);
  new.bairro         := coalesce(new.bairro, v_lid.bairro);
  new.cadastrado_em  := now();
  new.cadastrado_por := v_lid.cadastrado_por;

  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.creditar_resposta_do_celular()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_dono uuid;
begin
  select n.atendente_id into v_dono
    from public.conversas c
    join public.numeros   n on n.id = c.numero_id
   where c.id = new.conversa_id;

  -- Número sem dono cadastrado fica nulo mesmo. Chutar uma atendente aqui
  -- seria pior que não creditar: métrica de trabalho errada é o que decide
  -- escala de gente.
  if v_dono is null then
    return null;
  end if;

  update public.mensagens
     set enviada_por = v_dono
   where id = new.id and enviada_por is null;

  return null;
end $function$
;

CREATE OR REPLACE FUNCTION public.ddd_valido(v text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select v in ('11','12','13','14','15','16','17','18','19','21','22','24','27',
               '28','31','32','33','34','35','37','38','41','42','43','44','45',
               '46','47','48','49','51','53','54','55','61','62','63','64','65',
               '66','67','68','69','71','73','74','75','77','79','81','82','83',
               '84','85','86','87','88','89','91','92','93','94','95','96','97',
               '98','99');
$function$
;

CREATE OR REPLACE FUNCTION public.demandas_touch()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  new.updated_at := now();
  if new.status = 'resolvida' and (old.status is distinct from 'resolvida') then
    new.resolvida_em := now();
  elsif new.status <> 'resolvida' then
    new.resolvida_em := null;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.departamento_aberto(p_departamento bigint, p_momento timestamp with time zone DEFAULT now())
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_fuso  text;
  v_local timestamp;
begin
  select coalesce(d.fuso, 'America/Bahia') into v_fuso
    from public.departamentos d where d.id = p_departamento;

  -- Setor que não existe não fecha nada.
  if v_fuso is null then
    return true;
  end if;

  if not exists (
    select 1 from public.departamento_turnos t
     where t.departamento_id = p_departamento
  ) then
    return true;
  end if;

  v_local := p_momento at time zone v_fuso;

  return exists (
    select 1
      from public.departamento_turnos t
     where t.departamento_id = p_departamento
       and t.dia = extract(dow from v_local)::smallint
       and v_local::time >= t.abre
       and v_local::time <  t.fecha
  );
end $function$
;

CREATE OR REPLACE FUNCTION public.departamento_um_padrao()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.padrao then
    -- Não recursa: o update abaixo grava `false`, e aí o `if` é falso.
    update public.departamentos
       set padrao = false
     where id is distinct from new.id and padrao;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.editar_cadastro(p_conversa bigint, p_nome text, p_municipio text, p_bairro text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_lideranca uuid;
  v_dono      uuid;
  v_cadastro  timestamptz;
begin
  select lideranca_id, atendente_id, cadastrado_em
    into v_lideranca, v_dono, v_cadastro
    from public.conversas where id = p_conversa;

  if not found then
    return jsonb_build_object('ok', false, 'erro', 'Conversa não encontrada.');
  end if;

  if not (
    public.perfil_supervisao()
    or (public.perfil_atendimento()
        and (v_dono = auth.uid() or v_dono is null))
  ) then
    return jsonb_build_object('ok', false, 'erro', 'Esta conversa não é sua.');
  end if;

  if v_cadastro is null then
    return jsonb_build_object('ok', false, 'erro', 'Esta pessoa ainda não foi cadastrada. Use Cadastrar.');
  end if;

  if coalesce(trim(p_nome), '') = '' or coalesce(trim(p_municipio), '') = '' then
    return jsonb_build_object('ok', false, 'erro', 'Nome e município são obrigatórios.');
  end if;

  update public.conversas set
    nome          = trim(p_nome),
    municipio     = trim(p_municipio),
    bairro        = nullif(trim(p_bairro), ''),
    atualizado_em = now()
  where id = p_conversa;

  if v_lideranca is not null then
    update public.liderancas set
      nome      = trim(p_nome),
      municipio = trim(p_municipio),
      bairro    = nullif(trim(p_bairro), '')
    where id = v_lideranca;
  end if;

  return jsonb_build_object('ok', true, 'lideranca_id', v_lideranca);
end $function$
;

CREATE OR REPLACE FUNCTION public.eleicao_cobertura()
 RETURNS TABLE(ano integer, uf text, candidaturas bigint, municipios bigint)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select ano, uf, candidaturas, municipios
    from public.eleicao_cobertura_mv
   order by 1, 2;
$function$
;

CREATE OR REPLACE FUNCTION public.eleicao_destaque(p_ano integer, p_uf text, p_cargo text DEFAULT NULL::text)
 RETURNS bigint
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select c.id
    from public.eleicao_candidatos c
    join public.eleicao_votos_municipio v on v.candidato_id = c.id
   where c.ano = p_ano and c.uf = p_uf and c.turno = 1
     and (p_cargo is null or c.cargo = p_cargo)
   group by c.id
   order by sum(v.votos) desc
   limit 1;
$function$
;

CREATE OR REPLACE FUNCTION public.etiqueta_do_whatsapp(p_telefone text, p_instancia text, p_label text, p_remover boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_tag bigint;
  v_conversa bigint;
  v_dig text := right(public.so_digitos(p_telefone), 11);
begin
  select public.tag_do_whatsapp(p_label) into v_tag;

  if v_dig is null or length(v_dig) < 10 then
    return jsonb_build_object('ok', false, 'motivo', 'sem telefone utilizavel');
  end if;

  select c.id into v_conversa
    from public.conversas c
    left join public.numeros n on n.id = c.numero_id
   where right(public.so_digitos(c.telefone), 11) = v_dig
     and c.telefone not like 'lid.%'
     and (p_instancia is null or n.instancia = p_instancia)
   order by (c.encerrada_em is null) desc, c.ultima_msg_at desc nulls last
   limit 1;

  if v_conversa is null or v_tag is null then
    insert into public.etiquetas_pendentes (telefone, instancia, label, remover)
    values (p_telefone, p_instancia, p_label, p_remover);
    return jsonb_build_object('ok', true, 'esperando', true, 'label', p_label);
  end if;

  if p_remover then
    delete from public.conversa_tags where conversa_id = v_conversa and tag_id = v_tag;
  else
    insert into public.conversa_tags (conversa_id, tag_id)
    values (v_conversa, v_tag) on conflict do nothing;
    delete from public.conversa_tags ct
     using public.tags t, public.tags novo
     where ct.conversa_id = v_conversa and ct.tag_id = t.id
       and novo.id = v_tag and novo.eixo = 'status'
       and t.eixo = 'status' and t.id <> v_tag;
  end if;

  return jsonb_build_object('ok', true, 'conversa', v_conversa, 'tag', v_tag);
end $function$
;

CREATE OR REPLACE FUNCTION public.fluxo_cala_quando_gente_fala()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  if new.direcao = 'outbound' and new.enviada_por is not null then
    update public.conversas
       set fluxo_passo = -1
     where id = new.conversa_id
       and fluxo_passo <> -1;
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.fluxo_escolher_saida(p_passo bigint, p_texto text)
 RETURNS bigint
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_norm text := public.fluxo_normaliza(p_texto);
  -- Só os dígitos, para o menu numerado. Muita gente responde "1" e muita
  -- gente responde "opção 1" ou "1️⃣" — o que sobra dos dois é o mesmo dígito.
  v_num  text := regexp_replace(coalesce(p_texto, ''), '[^0-9]', '', 'g');
  v_s    record;
  v_termo text;
begin
  for v_s in
    select * from public.fluxo_saidas
     where passo_id = p_passo and quando->>'tipo' <> 'senao'
     order by ordem
  loop
    if v_s.quando->>'tipo' = 'sempre' then
      return v_s.id;

    elsif v_s.quando->>'tipo' = 'numero' then
      -- Casa com o dígito sozinho ou com o dígito no começo ("1 - quero
      -- apoiar" colado da mensagem anterior conta como 1).
      if v_num = (v_s.quando->>'valor') or left(v_num, 1) = (v_s.quando->>'valor') then
        return v_s.id;
      end if;

    elsif v_s.quando->>'tipo' = 'palavra' then
      for v_termo in select jsonb_array_elements_text(v_s.quando->'termos') loop
        if v_norm like '%' || public.fluxo_normaliza(v_termo) || '%' then
          return v_s.id;
        end if;
      end loop;
    end if;
  end loop;

  -- Nada casou: a rede, se existir.
  select id into v_s from public.fluxo_saidas
   where passo_id = p_passo and quando->>'tipo' = 'senao'
   order by ordem limit 1;

  return v_s.id;
end $function$
;

CREATE OR REPLACE FUNCTION public.fluxo_executar_acoes(p_conversa bigint, p_acoes jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_tag        bigint;
  v_dep        bigint;
  v_conv       record;
  v_lid        uuid;
  v_code       text;
  v_feitas     text[] := '{}';
begin
  if p_acoes is null or p_acoes = '{}'::jsonb then
    return jsonb_build_object('feitas', v_feitas);
  end if;

  select id, telefone, nome, nome_sugerido, municipio, municipio_sugerido,
         bairro, bairro_sugerido, lideranca_id
    into v_conv
    from public.conversas where id = p_conversa;

  -- ── etiqueta ──────────────────────────────────────────────────────────────
  --
  -- `marcada_por` nulo é a assinatura do robô, igual à mensagem: é assim que a
  -- supervisão consegue separar o que a máquina marcou do que a menina marcou.
  if p_acoes ? 'etiqueta' then
    select id into v_tag from public.tags
     where public.fluxo_normaliza(nome) = public.fluxo_normaliza(p_acoes->>'etiqueta')
       and ativa
     limit 1;
    if v_tag is not null then
      insert into public.conversa_tags (conversa_id, tag_id, marcada_por)
      values (p_conversa, v_tag, null)
      on conflict do nothing;
      v_feitas := v_feitas || ('etiqueta:' || (p_acoes->>'etiqueta'));
    else
      v_feitas := v_feitas || ('ETIQUETA NAO EXISTE:' || (p_acoes->>'etiqueta'));
    end if;
  end if;

  -- ── status do lead ────────────────────────────────────────────────────────
  if p_acoes ? 'status' then
    update public.conversas
       set status_lead = p_acoes->>'status', atualizado_em = now()
     where id = p_conversa;
    v_feitas := v_feitas || ('status:' || (p_acoes->>'status'));
  end if;

  -- ── departamento ──────────────────────────────────────────────────────────
  if p_acoes ? 'departamento' then
    select id into v_dep from public.departamentos
     where public.fluxo_normaliza(nome) = public.fluxo_normaliza(p_acoes->>'departamento')
       and ativo
     limit 1;
    if v_dep is not null then
      update public.conversas
         set departamento_id = v_dep, atualizado_em = now()
       where id = p_conversa;
      v_feitas := v_feitas || ('departamento:' || (p_acoes->>'departamento'));
    else
      v_feitas := v_feitas || ('DEPARTAMENTO NAO EXISTE:' || (p_acoes->>'departamento'));
    end if;
  end if;

  -- ── vira liderança, com link próprio ──────────────────────────────────────
  --
  -- É a ação que gera crescimento: sem ela, "declarou apoio" morre como
  -- etiqueta. Com ela, a pessoa sai da conversa com um link que credita a ela
  -- quem chegar.
  --
  -- Achada pelo TELEFONE em dígitos, e não criada sempre: quem já é liderança
  -- (as 208 de hoje, ou quem escreveu semana passada) reaproveita o código que
  -- já tem. Código novo a cada mensagem espalharia o crédito da mesma pessoa
  -- por dez links diferentes, e o placar dela nunca fecharia.
  --
  -- O CÓDIGO DO LINK NÃO É GERADO AQUI, e isso é de propósito. O gerador do
  -- PIE mora em `src/lib/link-code.ts`: alfabeto sem vogal e sem 0/1/l/o,
  -- porque o código é ditado por telefone e escrito à mão em ficha de papel.
  -- Uma segunda versão em SQL seria uma terceira cópia da mesma regra — e a
  -- que já existe no banco (`cadastrar_lead_publico`) usa 6 caracteres de md5,
  -- que colide e credita o lead à liderança errada.
  --
  -- Então: o banco cria a liderança sem código, devolve o id, e a rota gera e
  -- grava. Um gerador só, no lugar onde ele já está certo.
  if coalesce((p_acoes->>'vira_lideranca')::boolean, false) then
    if v_conv.lideranca_id is not null then
      select id, link_code into v_lid, v_code
        from public.liderancas where id = v_conv.lideranca_id;
      v_feitas := v_feitas || 'lideranca:ja tinha'::text;
    else
      -- Achada pelo TELEFONE, e não criada sempre: quem já é liderança (as 208
      -- de hoje, ou quem escreveu semana passada) reaproveita o código que já
      -- tem. Código novo a cada mensagem espalharia o crédito da mesma pessoa
      -- por dez links diferentes, e o placar dela nunca fecharia.
      select id, link_code into v_lid, v_code
        from public.liderancas
       where telefone_digitos = public.so_digitos(v_conv.telefone)
       limit 1;

      if v_lid is null then
        insert into public.liderancas
          (nome, telefone, telefone_digitos, municipio, bairro, tipo, created_via)
        values (
          coalesce(nullif(trim(coalesce(v_conv.nome, v_conv.nome_sugerido, '')), ''), 'Sem nome'),
          v_conv.telefone,
          public.so_digitos(v_conv.telefone),
          coalesce(v_conv.municipio, v_conv.municipio_sugerido),
          coalesce(v_conv.bairro, v_conv.bairro_sugerido),
          'apoiador',
          'fluxo'
        )
        returning id, link_code into v_lid, v_code;
        v_feitas := v_feitas || 'lideranca:criada'::text;
      else
        v_feitas := v_feitas || 'lideranca:achada pelo telefone'::text;
      end if;

      update public.conversas set lideranca_id = v_lid, atualizado_em = now()
       where id = p_conversa;
    end if;

    return jsonb_build_object(
      'feitas',       v_feitas,
      'lideranca_id', v_lid,
      'link_code',    v_code   -- nulo quando acabou de ser criada; a rota preenche
    );
  end if;

  return jsonb_build_object('feitas', v_feitas);
end $function$
;

CREATE OR REPLACE FUNCTION public.fluxo_normaliza(p_texto text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
  select lower(trim(translate(
    coalesce(p_texto, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ',
    'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC'
  )));
$function$
;

CREATE OR REPLACE FUNCTION public.fluxo_responder(p_conversa bigint, p_texto text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_f          record;
  v_conv       record;
  v_passo      record;
  v_saida      bigint;
  v_proximo    bigint;
  v_msgs       jsonb := '[]'::jsonb;
  v_msg        text;
  v_link_code  text;
  v_lideranca  uuid;
  v_acao       jsonb;
  v_feitas     text[] := '{}';
  v_seguidas   int := 0;
  v_hora       int;
  v_encerrou   boolean := false;
begin
  -- ── trava 6: parar tudo ────────────────────────────────────────────────
  select id, modo, telefones_teste, teto_execucoes, teto_seguidas,
         hora_inicio, hora_fim
    into v_f
    from public.fluxos where ativo limit 1;

  if v_f.id is null then
    return jsonb_build_object('enviar', false, 'motivo', 'sem fluxo ativo');
  end if;

  -- ── a janela de horário ────────────────────────────────────────────────
  if v_f.hora_inicio is not null and v_f.hora_fim is not null then
    v_hora := extract(hour from (now() at time zone 'America/Bahia'))::int;
    if v_hora < v_f.hora_inicio or v_hora >= v_f.hora_fim then
      return jsonb_build_object('enviar', false, 'motivo',
        format('fora da janela (%s-%sh, agora %sh)', v_f.hora_inicio, v_f.hora_fim, v_hora));
    end if;
  end if;

  -- `for update` segura a linha: é o que faz duas mensagens da mesma pessoa no
  -- mesmo instante virarem uma resposta só, e não duas.
  select c.id, c.telefone, c.fluxo_passo, c.fluxo_passo_id, c.fluxo_execucoes,
         c.fluxo_tentativas, c.nome, c.nome_sugerido, c.municipio,
         c.municipio_sugerido, c.cadastrado_em, c.lideranca_id
    into v_conv
    from public.conversas c
   where c.id = p_conversa
     for update;

  if v_conv.id is null then
    return jsonb_build_object('enviar', false, 'motivo', 'conversa nao existe');
  end if;

  -- ── trava 1: gente já falou aqui ───────────────────────────────────────
  if v_conv.fluxo_passo = -1 then
    return jsonb_build_object('enviar', false, 'motivo', 'gente assumiu');
  end if;

  -- ── trava 5: modo rascunho ─────────────────────────────────────────────
  if v_f.modo = 'rascunho'
     and not (right(public.so_digitos(v_conv.telefone), 11) = any (
       select right(public.so_digitos(t), 11) from unnest(v_f.telefones_teste) as t
     )) then
    return jsonb_build_object('enviar', false, 'motivo', 'rascunho: fora da lista de teste');
  end if;

  -- ── trava 3, refeita: teto de execuções ────────────────────────────────
  if v_conv.fluxo_execucoes >= v_f.teto_execucoes then
    return jsonb_build_object('enviar', false, 'motivo', 'teto de execucoes atingido');
  end if;

  -- ─────────────────────────────────────────────────────────────────────────
  -- ONDE ESTAMOS: começo do mapa, ou saída do passo em que paramos
  -- ─────────────────────────────────────────────────────────────────────────
  if v_conv.fluxo_passo_id is null then
    -- ── NULO É DOIS ESTADOS DIFERENTES ──────────────────────────────────
    --
    -- "ainda não entrou no roteiro" e "o roteiro já acabou" são os dois nulo
    -- aqui. Sem separar os dois, a pessoa que terminou o roteiro e escreve de
    -- novo amanhã é CUMPRIMENTADA DE NOVO — e de novo, e de novo, cada vez que
    -- falar com a campanha.
    --
    -- O contador de execuções separa: zero é quem nunca foi atendido pelo robô.
    if v_conv.fluxo_execucoes > 0 then
      return jsonb_build_object('enviar', false, 'motivo', 'roteiro ja terminou nesta conversa');
    end if;

    -- Primeira mensagem desta pessoa: entra pelo passo de menor ordem.
    select * into v_passo from public.fluxo_passos
     where fluxo_id = v_f.id order by ordem limit 1;

    if v_passo.id is null then
      return jsonb_build_object('enviar', false, 'motivo', 'roteiro sem passos');
    end if;
    v_proximo := v_passo.id;
  else
    -- Já estávamos esperando resposta. Guardar o que ela disse, e ver por onde
    -- essa resposta sai.
    select * into v_passo from public.fluxo_passos where id = v_conv.fluxo_passo_id;

    -- ── guardar o que a pessoa respondeu ──────────────────────────────────
    --
    -- Vai para os campos _sugerido, nunca para os definitivos: quem confirma é
    -- a atendente, com o clique que já existe na ficha. Robô escrevendo direto
    -- no cadastro enche a base de "oi" no lugar do nome.
    if v_passo.guarda_em is not null
       and v_conv.cadastrado_em is null
       and length(trim(coalesce(p_texto, ''))) between 2 and 120 then
      if v_passo.guarda_em = 'nome' then
        update public.conversas set nome_sugerido = coalesce(nome_sugerido, trim(p_texto))
         where id = p_conversa;
      elsif v_passo.guarda_em = 'municipio' then
        update public.conversas set municipio_sugerido = coalesce(municipio_sugerido, trim(p_texto))
         where id = p_conversa;
      elsif v_passo.guarda_em = 'bairro' then
        update public.conversas set bairro_sugerido = coalesce(bairro_sugerido, trim(p_texto))
         where id = p_conversa;
      end if;
    end if;

    v_saida := public.fluxo_escolher_saida(v_passo.id, p_texto);

    if v_saida is null then
      -- ── NÃO ENTENDI ────────────────────────────────────────────────────
      --
      -- Repete uma vez e desiste. Na terceira a pessoa acha que está falando
      -- com parede, e parede não ganha voto.
      if v_conv.fluxo_tentativas < v_passo.tentativas_max then
        update public.conversas
           set fluxo_tentativas = fluxo_tentativas + 1,
               fluxo_execucoes  = fluxo_execucoes + 1,
               fluxo_em = now()
         where id = p_conversa and fluxo_tentativas = v_conv.fluxo_tentativas;

        if not found then
          return jsonb_build_object('enviar', false, 'motivo', 'outra mensagem chegou antes');
        end if;

        v_msg := coalesce(v_passo.nao_entendi, v_passo.mensagem);
        return jsonb_build_object(
          'enviar', true,
          'mensagens', jsonb_build_array(v_msg),
          'motivo', 'nao entendi: repetindo',
          'passo', v_passo.id
        );
      end if;

      -- Acabaram as tentativas: cala e deixa para gente.
      update public.conversas
         set fluxo_passo_id = null, fluxo_tentativas = 0, fluxo_em = now()
       where id = p_conversa;
      return jsonb_build_object('enviar', false, 'motivo', 'nao entendi: entregue para gente');
    end if;

    select proximo_id into v_proximo from public.fluxo_saidas where id = v_saida;

    if v_proximo is null then
      -- Saída de fim explícito: o caminho acabou aqui.
      update public.conversas
         set fluxo_passo_id = null, fluxo_tentativas = 0, fluxo_em = now()
       where id = p_conversa;
      return jsonb_build_object('enviar', false, 'motivo', 'fim do caminho');
    end if;
  end if;

  -- ─────────────────────────────────────────────────────────────────────────
  -- EXECUTAR, EMENDANDO ATÉ ALGUÉM PEDIR PARA OUVIR
  -- ─────────────────────────────────────────────────────────────────────────
  --
  -- trava 4: o `update` condicional embaixo é o que autoriza falar. Se ele não
  -- acertar linha nenhuma, outra mensagem chegou primeiro e já avançou — e aí
  -- esta desiste calada.
  update public.conversas
     set fluxo_passo_id   = v_proximo,
         fluxo_tentativas = 0,
         fluxo_execucoes  = fluxo_execucoes + 1,
         fluxo_em         = now()
   where id = p_conversa
     and coalesce(fluxo_passo_id, -1) = coalesce(v_conv.fluxo_passo_id, -1)
     and fluxo_execucoes = v_conv.fluxo_execucoes;

  if not found then
    return jsonb_build_object('enviar', false, 'motivo', 'outra mensagem chegou antes');
  end if;

  loop
    select * into v_passo from public.fluxo_passos where id = v_proximo;
    exit when v_passo.id is null;

    -- ── o que este passo FAZ ────────────────────────────────────────────
    if v_passo.acoes is not null and v_passo.acoes <> '{}'::jsonb then
      v_acao := public.fluxo_executar_acoes(p_conversa, v_passo.acoes);
      v_feitas := v_feitas || coalesce(
        array(select jsonb_array_elements_text(v_acao->'feitas')), '{}'::text[]);
      if v_acao ? 'link_code' then
        v_link_code := v_acao->>'link_code';
      end if;
      if v_acao ? 'lideranca_id' then
        v_lideranca := (v_acao->>'lideranca_id')::uuid;
      end if;
      if coalesce((v_passo.acoes->>'encerra')::boolean, false) then
        v_encerrou := true;
      end if;
    end if;

    -- ── o que este passo FALA ───────────────────────────────────────────
    if coalesce(trim(v_passo.mensagem), '') <> '' then
      -- Relê a conversa: a ação de guardar nome pode ter acabado de mudar o
      -- que o {{nome}} deve mostrar.
      select nome, nome_sugerido, municipio, municipio_sugerido
        into v_conv.nome, v_conv.nome_sugerido, v_conv.municipio, v_conv.municipio_sugerido
        from public.conversas where id = p_conversa;

      v_msg := v_passo.mensagem;
      v_msg := replace(v_msg, '{{nome}}',
        coalesce(nullif(split_part(coalesce(v_conv.nome, v_conv.nome_sugerido, ''), ' ', 1), ''), 'tudo bem'));
      v_msg := replace(v_msg, '{{municipio}}',
        coalesce(v_conv.municipio, v_conv.municipio_sugerido, 'sua cidade'));
      -- {{link}} NÃO é resolvido aqui. Fica no texto do jeito que está, e quem
      -- troca é a rota — que sabe o domínio (`candidato.ts`, o que muda de uma
      -- instalação para outra) e sabe gerar o código quando a liderança acabou
      -- de nascer. Banco que soubesse o domínio mandaria o eleitor do Manassés
      -- para o site da Talita, e isso não falharia em teste nenhum.

      v_msgs := v_msgs || to_jsonb(v_msg);
      v_seguidas := v_seguidas + 1;
    end if;

    update public.conversas
       set fluxo_estagio = v_passo.estagio, atualizado_em = now()
     where id = p_conversa;

    -- ── parar de emendar ────────────────────────────────────────────────
    exit when v_passo.espera_resposta;      -- é pergunta: cala e espera
    exit when v_encerrou;                   -- o passo mandou encerrar
    exit when v_seguidas >= v_f.teto_seguidas;

    -- Passo que não espera resposta segue pela saída 'sempre'. Sem ela, o
    -- caminho acabou.
    select proximo_id into v_proximo
      from public.fluxo_saidas
     where passo_id = v_passo.id and quando->>'tipo' = 'sempre'
     order by ordem limit 1;

    exit when v_proximo is null;

    update public.conversas
       set fluxo_passo_id  = v_proximo,
           fluxo_execucoes = fluxo_execucoes + 1
     where id = p_conversa;

    -- Teto de execuções conferido a cada volta, e não só na entrada: é aqui
    -- que um mapa com ciclo tentaria rodar sozinho.
    select fluxo_execucoes into v_conv.fluxo_execucoes
      from public.conversas where id = p_conversa;
    exit when v_conv.fluxo_execucoes >= v_f.teto_execucoes;
  end loop;

  -- Encerrou ou parou num passo que não espera: o robô não volta a falar
  -- sozinho nesta conversa.
  if v_encerrou or not coalesce(v_passo.espera_resposta, false) then
    update public.conversas set fluxo_passo_id = null where id = p_conversa;
  end if;

  if jsonb_array_length(v_msgs) = 0 then
    return jsonb_build_object('enviar', false, 'motivo', 'passos sem mensagem',
                              'acoes', to_jsonb(v_feitas));
  end if;

  return jsonb_build_object(
    'enviar',       true,
    'mensagens',    v_msgs,
    'link_code',    v_link_code,
    'lideranca_id', v_lideranca,
    'acoes',        to_jsonb(v_feitas),
    'passo',        v_passo.id,
    'titulo',       v_passo.titulo
  );
end $function$
;

CREATE OR REPLACE FUNCTION public.folga_do_banco()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'teto',        (select setting::int from pg_settings where name = 'max_connections'),
    'em_uso',      (select count(*) from pg_stat_activity),
    'ativas',      (select count(*) from pg_stat_activity where state = 'active'),
    'ociosas',     (select count(*) from pg_stat_activity where state = 'idle'),
    -- Transação aberta e parada é o que realmente vaza conexão: ela segura a
    -- vaga e a trava, e não está fazendo nada. Acima de um minuto é sintoma.
    'presas',      (select count(*) from pg_stat_activity
                     where state = 'idle in transaction'
                       and state_change < now() - interval '1 minute'),
    'folga',       (select (select setting::int from pg_settings where name='max_connections')
                           - count(*) from pg_stat_activity),
    -- Quanto tempo o banco está de pé. Depois de um restart ele fica frio e
    -- lento por alguns minutos — sem este número, a lentidão do banco frio
    -- parece defeito novo.
    'ligado_ha_min', (select round(extract(epoch from (now() - pg_postmaster_start_time()))/60)::int),
    'cache_pct',   (select round(100.0*sum(heap_blks_hit)/nullif(sum(heap_blks_hit)+sum(heap_blks_read),0),1)
                      from pg_statio_user_tables)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.fone_canonico(bruto text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  with d as (select regexp_replace(coalesce(bruto,''), '\D', '', 'g') as n),
  sem55 as (
    select case when length(n) in (12,13) and left(n,2) = '55' then substring(n from 3) else n end as n
      from d
  )
  select case
           when length(n) = 11 and substring(n,3,1) = '9' then n
           -- 10 dígitos com 6,7,8,9 no início do número local: celular antigo,
           -- ganha o 9 que a Anatel acrescentou. 2 a 5 é fixo e fica como está.
           when length(n) = 10 and substring(n,3,1) in ('6','7','8','9')
             then substring(n,1,2) || '9' || substring(n,3)
           else n
         end
    from sem55;
$function$
;

CREATE OR REPLACE FUNCTION public.fundir_lid(p_lid text, p_telefone text, p_instancia text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_numero    bigint;
  v_endereco  text := 'lid.' || regexp_replace(coalesce(p_lid, ''), '\D', '', 'g');
  v_velha     bigint;
  v_nova      bigint;
  v_conv      public.conversas%rowtype;
begin
  if v_endereco = 'lid.' or coalesce(p_telefone, '') = '' then
    return jsonb_build_object('ok', false, 'motivo', 'faltou lid ou telefone');
  end if;

  select id into v_numero from public.numeros
   where instancia = coalesce(nullif(p_instancia, ''), '__historico__');
  if v_numero is null then
    return jsonb_build_object('ok', false, 'motivo', 'numero desconhecido');
  end if;

  select id into v_velha from public.conversas
   where telefone = v_endereco and numero_id = v_numero;
  if v_velha is null then
    return jsonb_build_object('ok', true, 'nada', true);
  end if;

  select id into v_nova from public.conversas
   where telefone = p_telefone and numero_id = v_numero;

  -- ── CASO SIMPLES: a conversa apenas ganha endereço ───────────────────────
  if v_nova is null then
    update public.conversas
       set telefone = p_telefone, atualizado_em = now()
     where id = v_velha;
    -- As mensagens guardam o telefone que valia na hora; alinhar evita que a
    -- exportação mostre `lid.` no meio da conversa da mesma pessoa.
    update public.mensagens set telefone = p_telefone where conversa_id = v_velha;
    return jsonb_build_object('ok', true, 'promovida', v_velha);
  end if;

  -- ── CASO DUPLO: esvazia a do identificador dentro da do telefone ─────────
  select * into v_conv from public.conversas where id = v_velha;

  update public.mensagens
     set conversa_id = v_nova, telefone = p_telefone
   where conversa_id = v_velha;

  insert into public.conversa_tags (conversa_id, tag_id)
  select v_nova, tag_id from public.conversa_tags where conversa_id = v_velha
  on conflict do nothing;
  delete from public.conversa_tags where conversa_id = v_velha;

  -- O que sobrevive é sempre o MAIS ANTIGO dos começos e o MAIS NOVO dos fins.
  -- Trocar isso vira SLA calculado sobre a hora errada.
  update public.conversas c set
    nome            = coalesce(c.nome, v_conv.nome),
    atendente_id    = coalesce(c.atendente_id, v_conv.atendente_id),
    lideranca_id    = coalesce(c.lideranca_id, v_conv.lideranca_id),
    total_mensagens = c.total_mensagens + coalesce(v_conv.total_mensagens, 0),
    primeira_msg_at = least(c.primeira_msg_at, v_conv.primeira_msg_at),
    primeira_resp_at= least(c.primeira_resp_at, v_conv.primeira_resp_at),
    ultima_msg_at   = greatest(c.ultima_msg_at, v_conv.ultima_msg_at),
    nome_sugerido      = coalesce(c.nome_sugerido, v_conv.nome_sugerido),
    municipio_sugerido = coalesce(c.municipio_sugerido, v_conv.municipio_sugerido),
    bairro_sugerido    = coalesce(c.bairro_sugerido, v_conv.bairro_sugerido),
    indicado_por       = coalesce(c.indicado_por, v_conv.indicado_por),
    atualizado_em   = now()
  where c.id = v_nova;

  delete from public.conversas where id = v_velha;

  return jsonb_build_object('ok', true, 'fundida', v_velha, 'em', v_nova);
end $function$
;

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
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
end; $function$
;

CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists(select 1 from public.profiles where id = auth.uid() and role = 'admin');
$function$
;

CREATE OR REPLACE FUNCTION public.kit_usado(p_kit bigint)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  update public.kits
     set vezes = vezes + 1, ultimo_uso = now()
   where id = p_kit;
  -- Cada material do kit conta também: um santinho pode estar em três kits, e
  -- é a soma que diz se ele vale a pena.
  update public.materiais m
     set vezes = m.vezes + 1, ultimo_uso = now()
    from public.kit_itens i
   where i.kit_id = p_kit and i.material_id = m.id;
end $function$
;

CREATE OR REPLACE FUNCTION public.leads_por_dia(p_dias integer DEFAULT 30, p_atendente uuid DEFAULT NULL::uuid, p_municipio text DEFAULT NULL::text, p_origem text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with limites as materialized (
    select public.metricas_desde(greatest(p_dias, 1), null) as desde
  ),
  regua as (
    select generate_series(
             (date_trunc('day', now() at time zone 'America/Bahia')
               - make_interval(days => greatest(p_dias, 1) - 1))::date,
             (now() at time zone 'America/Bahia')::date,
             interval '1 day'
           )::date as dia
  ),
  contados as (
    select ((coalesce(c.primeira_msg_at, c.criado_em) at time zone 'America/Bahia')::date) as dia,
           count(*) as n
      from public.conversas c
     where c.tipo = 'lead'
       and coalesce(c.primeira_msg_at, c.criado_em) >= (select desde from limites)
       -- O mesmo crédito da tela: quem trabalhou, e não quem recebeu a fila.
       -- Regra diferente aqui faria o gráfico discordar dos números acima.
       and (p_atendente is null
            or exists (select 1 from public.trabalho_conversa t
                        where t.conversa_id = c.id and t.quem = p_atendente))
       and (p_municipio is null or c.municipio = p_municipio)
       and (p_origem    is null or c.origem    = p_origem)
     group by 1
  )
  select coalesce(
           jsonb_agg(
             jsonb_build_object('dia', r.dia, 'leads', coalesce(c.n, 0))
             order by r.dia
           ),
           '[]'::jsonb
         )
    from regua r
    left join contados c on c.dia = r.dia;
$function$
;

CREATE OR REPLACE FUNCTION public.lider_por_code(p_code text)
 RETURNS TABLE(nome text, municipio text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select nome, municipio from public.liderancas where link_code = p_code limit 1;
$function$
;

CREATE OR REPLACE FUNCTION public.lideranca_por_code(p_code text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
           'nome', l.nome,
           'mensagem', l.mensagem_qr
         )
    from public.liderancas l
   where l.link_code = p_code
   limit 1;
$function$
;

CREATE OR REPLACE FUNCTION public.liderancas_normaliza_telefone()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  -- Endereço de lid não é telefone: entra como ausente, que é a verdade. O
  -- cadastro continua valendo — nome, município e bairro estão certos. O número
  -- preenche sozinho quando a pessoa mandar a próxima mensagem e `fundir_lid`
  -- costurar a conversa.
  if coalesce(new.telefone, '') like 'lid.%' then
    new.telefone := null;
  end if;

  new.telefone_digitos := nullif(right(public.so_digitos(new.telefone), 11), '');
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.lixo_do_banco()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'tabelas', (
      select coalesce(jsonb_agg(t order by t->>'mortas' desc), '[]'::jsonb)
        from (
          select jsonb_build_object(
                   'tabela',  relname,
                   'vivas',   n_live_tup,
                   'mortas',  n_dead_tup,
                   'pct',     round(100.0*n_dead_tup/nullif(n_live_tup+n_dead_tup,0),1),
                   'limpeza', greatest(last_vacuum, last_autovacuum)
                 ) as t
            from pg_stat_user_tables
           where schemaname = 'public' and n_dead_tup > 0
           order by n_dead_tup desc
           limit 10
        ) s
    ),
    -- As últimas passagens do agendador. `status` vem 'succeeded' ou 'failed' —
    -- foi a falha calada dentro desta tabela que a versão anterior teria
    -- produzido para sempre.
    'ultimas_faxinas', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'tarefa',  j.jobname,
               'quando',  d.start_time,
               'status',  d.status,
               'levou_s', round(extract(epoch from (d.end_time - d.start_time))::numeric, 1)
             ) order by d.start_time desc), '[]'::jsonb)
        from (select * from cron.job_run_details order by start_time desc limit 10) d
        join cron.job j on j.jobid = d.jobid
    ),
    -- ── DUAS FALHAS DIFERENTES, E CONFUNDI-LAS DÁ ALARME FALSO ──────────────
    --
    -- Medido em 12/09: das duas primeiras passagens, uma saiu
    -- `succeeded / VACUUM / 0,62s` e a outra `failed / job startup timeout`,
    -- em 10,67s — que é o teto de 10 segundos que o pg_cron dá para a tarefa
    -- conseguir CONEXÃO antes de desistir.
    --
    -- A segunda não é faxina quebrada: é a máquina Nano com o pool apertado, a
    -- tarefa não achou vaga e nem chegou a começar. Some sozinha na hora
    -- seguinte, e a camada do autovacuum cobre o buraco — ela roda por
    -- trabalhador interno do Postgres e não disputa o pool com ninguém.
    --
    -- `vacuum` que COMEÇOU e falhou é outra história, e essa sim é defeito.
    'nao_largou_24h', (
      select count(*) from cron.job_run_details
       where status <> 'succeeded'
         and return_message like '%startup timeout%'
         and start_time > now() - interval '24 hours'
    ),
    'falhas_24h', (
      select count(*) from cron.job_run_details
       where status <> 'succeeded'
         and coalesce(return_message,'') not like '%startup timeout%'
         and start_time > now() - interval '24 hours'
    )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.local_do_municipio(p_texto text)
 RETURNS text
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select case
    when nullif(btrim(p_texto), '') is null then 'vazio'
    when exists (select 1 from municipios_ba where chave = chave_municipio(p_texto)) then 'bahia'
    when exists (select 1 from municipios_br where chave = chave_municipio(p_texto) and uf <> 'BA') then 'outro_estado'
    when exists (select 1 from estados_br
                  where uf <> 'BA'
                    and (chave = chave_municipio(p_texto) or lower(uf) = lower(btrim(p_texto)))) then 'outro_estado'
    else 'a_corrigir'
  end
$function$
;

CREATE OR REPLACE FUNCTION public.mapa_estimativa_ddd()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with confirmados as (
    select mb.nome as municipio, dm.ddd, count(*)::numeric as qtd
      from base_pessoas_mv b
      join municipios_ba mb on mb.chave = chave_municipio(b.municipio)
      join ddd_municipio dm on dm.chave = mb.chave
     where b.local = 'bahia' and b.nome is not null
     group by mb.nome, dm.ddd
  ),
  por_ddd as (
    select ddd, sum(qtd) as total from confirmados group by ddd
  ),
  sem_lugar as materialized (
    select tel from base_pessoas_mv
     where local in ('vazio', 'a_corrigir') or (local = 'bahia' and nome is null)
    union
    select c.tel from conversas_por_telefone_mv c
     where not exists (select 1 from base_pessoas_mv b where b.tel = c.tel)
  ),
  citada as materialized (
    select c.tel, mb.nome as municipio
      from conversas_por_telefone_mv c
      join municipios_ba mb on mb.chave = chave_municipio(c.cidade_citada)
  ),
  citaram as (
    select c.municipio, count(*)::numeric as qtd
      from sem_lugar s join citada c on c.tel = s.tel
     group by c.municipio
  ),
  sem_pista as (
    select s.tel, left(s.tel, 2) as ddd
      from sem_lugar s
     where length(s.tel) in (10, 11)
       and not exists (select 1 from citada c where c.tel = s.tel)
  ),
  com_ddd as (
    select ddd, count(*)::numeric as qtd from sem_pista group by ddd
  ),
  estimados as (
    select c.municipio, sum(s.qtd * c.qtd / p.total) as qtd
      from com_ddd s
      join por_ddd p on p.ddd = s.ddd
      join confirmados c on c.ddd = s.ddd
     group by c.municipio
  )
  select case when public.perfil_equipe() then jsonb_build_object(
    'citaram', coalesce((
      select jsonb_agg(jsonb_build_object('municipio', municipio, 'qtd', qtd::int) order by qtd desc)
        from citaram
    ), '[]'::jsonb),
    'pessoasCitaram', (select coalesce(sum(qtd), 0)::int from citaram),
    'estimados', coalesce((
      select jsonb_agg(jsonb_build_object('municipio', municipio, 'qtd', round(qtd, 1)) order by qtd desc)
        from estimados where qtd >= 0.05
    ), '[]'::jsonb),
    'distribuidas', (select coalesce(sum(qtd), 0)::int from com_ddd where ddd in (select ddd from por_ddd)),
    'porDdd', coalesce((
      select jsonb_agg(jsonb_build_object('ddd', s.ddd, 'pessoas', s.qtd::int) order by s.qtd desc)
        from com_ddd s where s.ddd in (select ddd from por_ddd)
    ), '[]'::jsonb),
    'foraDaBahia', (select coalesce(sum(qtd), 0)::int from com_ddd where ddd not in (select ddd from por_ddd)),
    'semLugar',    (select count(*)::int from sem_lugar),
    'atualizado_em', (select atualizado_em from base_cache where id = 1)
  ) else null end
$function$
;

CREATE OR REPLACE FUNCTION public.marcar_conexao(p_instancia text, p_estado text, p_motivo text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_antes text;
  v_novo  text := lower(coalesce(nullif(trim(p_estado), ''), 'desconhecido'));
  v_id    bigint;
begin
  if coalesce(p_instancia, '') = '' then
    return jsonb_build_object('ok', false, 'motivo', 'sem instancia');
  end if;

  -- Sessão de agenda de aparelho convidado. Ela existe por minutos, não tem
  -- dona, não atende ninguém e não pode aparecer na tela de Números.
  if p_instancia like 'agenda\_%' then
    return jsonb_build_object('ok', true, 'motivo', 'sessao de agenda, ignorada');
  end if;

  select id, conexao into v_id, v_antes
    from public.numeros where instancia = p_instancia;

  if v_id is null then
    insert into public.numeros (apelido, instancia, ordem, conexao, conexao_em)
    values (p_instancia, p_instancia, 500, v_novo, now())
    on conflict (instancia) do nothing;
    select id, conexao into v_id, v_antes
      from public.numeros where instancia = p_instancia;
  end if;

  update public.numeros set
    conexao    = v_novo,
    conexao_em = now(),
    motivo_queda = case when v_novo = 'open' then null
                        else coalesce(nullif(trim(p_motivo), ''), motivo_queda) end,
    caiu_em = case when v_novo = 'open' then null
                   when v_antes is distinct from v_novo then now()
                   else caiu_em end
  where id = v_id;

  if v_antes is distinct from v_novo then
    insert into public.conexao_eventos (numero_id, instancia, de, para, em)
    values (v_id, p_instancia, v_antes, v_novo, now());
  end if;

  return jsonb_build_object('ok', true, 'mudou', v_antes is distinct from v_novo);
end $function$
;

CREATE OR REPLACE FUNCTION public.material_pode_sair(p_numero bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_hora     int;
  v_dia      int;
  v_na_hora  int;
  v_no_dia   int;
  v_libera   timestamptz;
begin
  -- Nulo = sem teto. Número desconhecido não acha linha e fica nulo também.
  select materiais_por_hora, materiais_por_dia
    into v_hora, v_dia
    from public.numeros where id = p_numero;

  if v_hora is null and v_dia is null then
    return jsonb_build_object('pode', true, 'restam_hora', 100000, 'restam_dia', 100000);
  end if;

  -- `is not distinct from` e não `=`: conversa sem número cai no balde do nulo
  -- e continua sendo contada. Com `=` ela escaparia da conta em silêncio.
  select count(*) into v_na_hora
    from public.envios_material
   where numero_id is not distinct from p_numero
     and em >= now() - interval '1 hour';

  select count(*) into v_no_dia
    from public.envios_material
   where numero_id is not distinct from p_numero
     and em >= date_trunc('day', now() at time zone 'America/Bahia')
               at time zone 'America/Bahia';

  if v_hora is not null and v_na_hora >= v_hora then
    -- Quando libera: uma hora depois do envio mais antigo que ainda conta.
    select min(em) + interval '1 hour' into v_libera
      from (
        select em from public.envios_material
         where numero_id is not distinct from p_numero
           and em >= now() - interval '1 hour'
         order by em desc
         limit v_hora
      ) x;

    return jsonb_build_object(
      'pode', false,
      'motivo', 'hora',
      'teto', v_hora,
      'usados', v_na_hora,
      'minutos', greatest(1, ceil(extract(epoch from (v_libera - now())) / 60)::int)
    );
  end if;

  if v_dia is not null and v_no_dia >= v_dia then
    return jsonb_build_object(
      'pode', false,
      'motivo', 'dia',
      'teto', v_dia,
      'usados', v_no_dia
    );
  end if;

  return jsonb_build_object(
    'pode', true,
    'restam_hora', coalesce(v_hora - v_na_hora, 100000),
    'restam_dia',  coalesce(v_dia  - v_no_dia,  100000)
  );
end $function$
;

CREATE OR REPLACE FUNCTION public.material_saiu(p_numero bigint, p_conversa bigint, p_kit bigint, p_material bigint, p_atendente uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  insert into public.envios_material
    (numero_id, conversa_id, kit_id, material_id, atendente_id)
  values (p_numero, p_conversa, p_kit, p_material, p_atendente);
end $function$
;

CREATE OR REPLACE FUNCTION public.metricas_ateh(p_ate date)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case
           when p_ate is null then null
           else (p_ate + 1)::timestamp at time zone 'America/Bahia'
         end;
$function$
;

CREATE OR REPLACE FUNCTION public.metricas_atendimento(p_dias integer DEFAULT 30, p_atendente uuid DEFAULT NULL::uuid, p_municipio text DEFAULT NULL::text, p_origem text DEFAULT NULL::text, p_de date DEFAULT NULL::date, p_ate date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  -- ── AS DUAS PONTAS DA JANELA, CALCULADAS UMA VEZ ─────────────────────────
  --
  -- Isto estava escrito direto no `where`, quatro vezes. `metricas_desde` e
  -- `metricas_ateh` têm cláusula `SET`, e função SQL com `SET` o Postgres NÃO
  -- INLINA — cada aparição virava uma chamada de verdade, por linha: 68 mil
  -- chamadas, 486 ms numa varredura de 5 ms.
  --
  -- O valor é o mesmo para todas as linhas. Numa CTE de uma linha só ele vira
  -- InitPlan: calculado uma vez, antes da varredura começar.
  with limites as materialized (
    select public.metricas_desde(p_dias, p_de) as desde,
           public.metricas_ateh(p_ate)         as ateh
  ),
  -- A data do trabalho, numa passada só (ver 0014). Sem `materialized` de
  -- propósito: com atendente escolhida o planejador precisa poder empurrar
  -- `quem = p_atendente` para dentro da view e usar índice. Materializar aqui
  -- custou 5,2 s no recorte por atendente contra 114 ms sem.
  trabalho_dela as (
    select t.conversa_id, t.quando
      from public.trabalho_conversa t
     where p_atendente is not null and t.quem = p_atendente
  ),
  bruto as (
    select c.tipo, c.status_lead, c.demandas, c.perfis,
           -- SEM pessoa escolhida: quando o lead CHEGOU.
           -- COM pessoa: quando ELA trabalhou. Ver 0011.
           case when p_atendente is null
                then coalesce(c.primeira_msg_at, c.criado_em)
                else w.quando
           end as em
      from public.conversas c
      left join trabalho_dela w on w.conversa_id = c.id
     where (p_atendente is null or w.conversa_id is not null)
       and (p_municipio is null or c.municipio = p_municipio)
       and (p_origem    is null or c.origem    = p_origem)
  ),
  recorte as materialized (
    select tipo, status_lead, demandas, perfis
      from bruto
     where ((select desde from limites) is null
            or em >= (select desde from limites))
       and ((select ateh from limites) is null
            or em <  (select ateh from limites))
  ),
  -- O eixo zero: lead e disparo separados, numa varredura só.
  totais as (
    select
      count(*) filter (where tipo = 'lead')    as leads,
      count(*) filter (where tipo = 'disparo') as disparos
    from recorte
  ),
  -- O eixo 1: status (um por pessoa) MAIS perfil (lista). Ver 0037.
  eixo1 as (
    select coalesce(jsonb_object_agg(s, n), '{}'::jsonb) as status
      from (
        select status_lead as s, count(*) as n
          from recorte
         where status_lead is not null
         group by 1
        union all
        -- O perfil entra AQUI, na mesma contagem, porque a tela lê
        -- `status.multiplicador` desde sempre. Muda de onde vem o número, não
        -- o formato — conserto que apaga um número da tela não é conserto.
        --
        -- Consequência assumida: quem é apoiador E multiplicador conta nas
        -- duas fatias, e a soma passa de 100%. O comentário acima, que dizia
        -- "uma categoria por pessoa, e por isso a soma FECHA o total", deixou
        -- de valer no dia em que se pediu que a pessoa pudesse ser as duas.
        select pf.perfil as s, count(*) as n
          from recorte
          cross join lateral unnest(perfis) as pf(perfil)
         group by 1
      ) x
  ),
  -- O eixo 2 é independente: zero, uma ou várias demandas por pessoa. Por isso
  -- ele SAI de um unnest e nunca fecha 100% — somar os dois eixos é o erro
  -- clássico, e o formato separado na tela é o que impede a soma.
  eixo2 as (
    select coalesce(jsonb_object_agg(d, n), '{}'::jsonb) as demandas
      from (
        -- `lateral unnest` e não unnest na lista de seleção: função que
        -- devolve conjunto misturada com group by tem ordem de avaliação
        -- traiçoeira, e aqui o número tem que estar certo.
        select d, count(*) as n
          from recorte r, lateral unnest(r.demandas) as d
         group by 1
      ) y
  ),
  -- As etiquetas de status, lidas UMA vez. Era `join tags t ... where
  -- t.eixo = 'status'`, e o planejador transformava isso em varredura de
  -- `tags` por linha de `conversa_tags` — com as políticas de RLS de `tags`
  -- chamando `perfil_*()` a cada linha de cada varredura.
  tags_status as materialized (
    select t.id from public.tags t where t.eixo = 'status'
  ),
  -- ── O TRABALHO DA EQUIPE, QUE É OUTRA PERGUNTA ─────────────────────────
  --
  -- Os eixos acima medem O TRÁFEGO: dos leads que ENTRARAM no período, quantos
  -- são apoiadores. A soma fecha 100% e é isso que faz o painel bater.
  --
  -- Este mede o TRABALHO: quantas pessoas a equipe classificou no período,
  -- inclusive gente que chegou antes. A janela é `marcada_em` — quando o
  -- trabalho foi feito, e não quando a pessoa chegou. Somá-lo às barras faria
  -- o eixo passar de 100% dos leads, e painel que não fecha ninguém confia.
  --
  -- O crédito segue a regra do resto: quem marcou, e na falta dele (marcação
  -- antiga, de antes de `marcada_por` ser gravado) quem está com a conversa.
  trabalho as (
    select count(distinct c.id) as classificadas
      from public.conversa_tags ct
      join public.conversas c on c.id = ct.conversa_id
     where ct.tag_id in (select id from tags_status)
       and ((select desde from limites) is null
            or ct.marcada_em >= (select desde from limites))
       and ((select ateh from limites) is null
            or ct.marcada_em <  (select ateh from limites))
       and (p_atendente is null
            or coalesce(ct.marcada_por, c.atendente_id) = p_atendente)
       and (p_municipio is null or c.municipio = p_municipio)
       and (p_origem    is null or c.origem    = p_origem)
  )
  select jsonb_build_object(
    'leads',         (select leads    from totais),
    'disparos',      (select disparos from totais),
    'status',        (select status   from eixo1),
    'demandas',      (select demandas from eixo2),
    'classificadas', (select classificadas from trabalho)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.metricas_desde(p_dias integer, p_de date)
 RETURNS timestamp with time zone
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select case
           when p_de is not null
             then p_de::timestamp at time zone 'America/Bahia'
           when p_dias is null then null
           -- HOJE é desde a meia-noite da Bahia, não as últimas 24 horas.
           when p_dias = 0
             then date_trunc('day', now() at time zone 'America/Bahia')
                    at time zone 'America/Bahia'
           else now() - make_interval(days => p_dias)
         end;
$function$
;

CREATE OR REPLACE FUNCTION public.metricas_janelas(p_atendente uuid DEFAULT NULL::uuid, p_municipio text DEFAULT NULL::text, p_origem text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with hoje as (
    select (now() at time zone 'America/Bahia')::date as d
  ),
  base as (
    select c.tipo,
           -- O dia da BAHIA. Em UTC, tudo que entra depois das 21h cairia no
           -- dia seguinte — e a noite é o pico de quem responde anúncio.
           (coalesce(c.primeira_msg_at, c.criado_em) at time zone 'America/Bahia')::date as dia,
           coalesce(c.primeira_msg_at, c.criado_em) as em
      from public.conversas c
     where (p_atendente is null
            or exists (select 1 from public.trabalho_conversa t
                        where t.conversa_id = c.id and t.quem = p_atendente))
       and (p_municipio is null or c.municipio = p_municipio)
       and (p_origem    is null or c.origem    = p_origem)
  ),
  n as (
    select
      count(*) filter (where tipo = 'lead' and dia = (select d from hoje))     as l_hoje,
      count(*) filter (where tipo = 'lead' and dia = (select d from hoje) - 1) as l_ontem,
      count(*) filter (where tipo = 'lead' and em >= now() - interval  '7 day') as l_7,
      count(*) filter (where tipo = 'lead' and em >= now() - interval '15 day') as l_15,
      count(*) filter (where tipo = 'lead' and em >= now() - interval '30 day') as l_30,
      count(*) filter (where tipo = 'lead' and em >= now() - interval '90 day') as l_90,
      count(*) filter (where tipo = 'lead')                                     as l_tudo,
      count(*) filter (where tipo = 'disparo' and dia = (select d from hoje))     as d_hoje,
      count(*) filter (where tipo = 'disparo' and dia = (select d from hoje) - 1) as d_ontem,
      count(*) filter (where tipo = 'disparo' and em >= now() - interval  '7 day') as d_7,
      count(*) filter (where tipo = 'disparo' and em >= now() - interval '15 day') as d_15,
      count(*) filter (where tipo = 'disparo' and em >= now() - interval '30 day') as d_30,
      count(*) filter (where tipo = 'disparo' and em >= now() - interval '90 day') as d_90,
      count(*) filter (where tipo = 'disparo')                                     as d_tudo
    from base
  )
  -- A ordem é a da tela, e sai pronta do banco: montar a lista no servidor de
  -- aplicação obrigaria a repetir a ordem em dois lugares.
  select jsonb_build_array(
    jsonb_build_object('id','0',     'rotulo','Hoje',    'leads', l_hoje,  'disparos', d_hoje),
    jsonb_build_object('id','ontem', 'rotulo','Ontem',   'leads', l_ontem, 'disparos', d_ontem),
    jsonb_build_object('id','7',     'rotulo','7 dias',  'leads', l_7,     'disparos', d_7),
    jsonb_build_object('id','15',    'rotulo','15 dias', 'leads', l_15,    'disparos', d_15),
    jsonb_build_object('id','30',    'rotulo','30 dias', 'leads', l_30,    'disparos', d_30),
    jsonb_build_object('id','90',    'rotulo','90 dias', 'leads', l_90,    'disparos', d_90),
    jsonb_build_object('id','tudo',  'rotulo','Tudo',    'leads', l_tudo,  'disparos', d_tudo)
  ) from n;
$function$
;

CREATE OR REPLACE FUNCTION public.metricas_janelas_completo(p_atendente uuid DEFAULT NULL::uuid, p_municipio text DEFAULT NULL::text, p_origem text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with hoje as (
    select date_trunc('day', now() at time zone 'America/Bahia')
             at time zone 'America/Bahia' as d
  ),
  -- A régua das janelas. `fim` nulo = até agora; só "Ontem" tem fim, porque é
  -- dia FECHADO — sem o fim ele viraria "os últimos dois dias".
  janelas(ordem, id, rotulo, ini, fim) as (
    select 1, '0',     'Hoje',    (select d from hoje),                      null::timestamptz
    union all select 2, 'ontem', 'Ontem',   (select d from hoje) - interval '1 day', (select d from hoje)
    union all select 3, '7',     '7 dias',  now() - interval  '7 day',       null
    union all select 4, '15',    '15 dias', now() - interval '15 day',       null
    union all select 5, '30',    '30 dias', now() - interval '30 day',       null
    union all select 6, '90',    '90 dias', now() - interval '90 day',       null
    union all select 7, 'tudo',  'Tudo',    '-infinity'::timestamptz,        null
  ),
  -- Sem `materialized`: ver a nota em `metricas_atendimento`.
  trabalho_dela as (
    select t.conversa_id, t.quando
      from public.trabalho_conversa t
     where p_atendente is not null and t.quem = p_atendente
  ),
  -- `materialized` aqui é DE PROPÓSITO e é o ponto do arquivo: quatro CTEs
  -- abaixo leem esta. Sem a marca, o Postgres pode reexecutar a varredura de
  -- `conversas` em cada uma.
  base as materialized (
    select c.id, c.tipo, c.status_lead, c.demandas, c.perfis,
           case when p_atendente is null
                then coalesce(c.primeira_msg_at, c.criado_em)
                else w.quando
           end as em
      from public.conversas c
      left join trabalho_dela w on w.conversa_id = c.id
     where (p_atendente is null or w.conversa_id is not null)
       and (p_municipio is null or c.municipio = p_municipio)
       and (p_origem    is null or c.origem    = p_origem)
  ),
  tags_status as materialized (
    select t.id from public.tags t where t.eixo = 'status'
  ),
  marcacoes as materialized (
    select ct.conversa_id, ct.marcada_em
      from public.conversa_tags ct
      join public.conversas c on c.id = ct.conversa_id
     where ct.tag_id in (select id from tags_status)
       and (p_atendente is null
            or coalesce(ct.marcada_por, c.atendente_id) = p_atendente)
       and (p_municipio is null or c.municipio = p_municipio)
       and (p_origem    is null or c.origem    = p_origem)
  ),
  -- ── UMA PASSADA POR EIXO, E NÃO UMA POR JANELA ───────────────────────────
  --
  -- Antes cada janela abria a sua própria subconsulta para cada número: sete
  -- vezes quatro, 28 varreduras da base.
  --
  -- Agora a régua entra em `join`: cada conversa encontra de uma vez TODAS as
  -- janelas que a contêm, e o `group by` fecha os sete números juntos. O
  -- `left join` é o que garante janela vazia aparecendo como zero em vez de
  -- sumir da lista.
  totais as (
    select j.ordem,
           count(*) filter (where b.tipo = 'lead')    as leads,
           count(*) filter (where b.tipo = 'disparo') as disparos
      from janelas j
      left join base b
        on b.em >= j.ini and (j.fim is null or b.em < j.fim)
     group by j.ordem
  ),
  status_cont as (
    select j.ordem, b.status_lead as s, count(*) as n
      from janelas j
      join base b on b.em >= j.ini and (j.fim is null or b.em < j.fim)
     where b.status_lead is not null
     group by 1, 2
  
    union all
    -- ── O PERFIL ENTRA NA MESMA CONTAGEM DO STATUS ──────────────────────
    --
    -- De propósito: a tela lê `status.multiplicador` desde sempre, e conserto
    -- que apaga um número da tela não é conserto. O formato da resposta não
    -- muda; o que muda é DE ONDE o multiplicador vem.
    --
    -- Quem é apoiador E multiplicador aparece nas duas fatias, e a soma passa
    -- de 100%. É o preço de deixar a pessoa ser as duas coisas — que foi
    -- exatamente o que se pediu.
    select j.ordem, pf.perfil as s, count(*) as n
      from janelas j
      join base b on b.em >= j.ini and (j.fim is null or b.em < j.fim)
      cross join lateral unnest(b.perfis) as pf(perfil)
     group by 1, 2
  ),
  status_j as (
    select ordem, jsonb_object_agg(s, n) as status from status_cont group by 1
  ),
  dem_cont as (
    select j.ordem, dd as dem, count(*) as n
      from janelas j
      join base b on b.em >= j.ini and (j.fim is null or b.em < j.fim)
      cross join lateral unnest(b.demandas) as dd
     group by 1, 2
  ),
  dem_j as (
    select ordem, jsonb_object_agg(dem, n) as demandas from dem_cont group by 1
  ),
  class_j as (
    select j.ordem, count(distinct m.conversa_id) as n
      from janelas j
      left join marcacoes m
        on m.marcada_em >= j.ini and (j.fim is null or m.marcada_em < j.fim)
     group by j.ordem
  )
  select coalesce(jsonb_agg(
           jsonb_build_object(
             'id',            j.id,
             'rotulo',        j.rotulo,
             'leads',         coalesce(t.leads, 0),
             'disparos',      coalesce(t.disparos, 0),
             'status',        coalesce(sj.status, '{}'::jsonb),
             'demandas',      coalesce(dj.demandas, '{}'::jsonb),
             'classificadas', coalesce(cj.n, 0)
           ) order by j.ordem), '[]'::jsonb)
    from janelas j
    left join totais   t  on t.ordem  = j.ordem
    left join status_j sj on sj.ordem = j.ordem
    left join dem_j    dj on dj.ordem = j.ordem
    left join class_j  cj on cj.ordem = j.ordem;
$function$
;

CREATE OR REPLACE FUNCTION public.minha_subarvore()
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with recursive rede as (
    select id from public.liderancas where auth_uid = auth.uid()
    union
    select l.id from public.liderancas l join rede r on l.parent_id = r.id
  ) cycle id set girou using caminho
  select id from rede;
$function$
;

CREATE OR REPLACE FUNCTION public.municipio_da_votacao_existe()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
begin
  if not exists (
    select 1 from public.municipios_ba m
     where m.chave = public.chave_municipio(new.municipio)
  ) then
    raise exception
      'Município "%" não está na lista oficial dos 417 da Bahia.', new.municipio
      using hint = 'Confira a grafia. Voto do TSE é sempre por município — povoado e distrito não têm apuração própria.';
  end if;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.municipio_na_grafia_oficial()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
declare
  v_nome text;
begin
  if new.municipio is null then
    return new;
  end if;

  new.municipio := btrim(new.municipio);

  select nome into v_nome
    from public.municipios_ba
   where chave = public.chave_municipio(new.municipio);

  if v_nome is not null then
    new.municipio := v_nome;
  end if;

  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.municipio_normaliza()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.municipio := public.municipio_oficial(new.municipio);
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.municipio_normaliza_conversa()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
begin
  new.municipio          := public.municipio_oficial(new.municipio);
  new.municipio_sugerido := public.municipio_oficial(new.municipio_sugerido);
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.municipio_oficial(v text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_limpo text := btrim(coalesce(v, ''));
  v_sem_uf text;
  v_achado text;
begin
  -- Sem letra é lixo de digitação: '..', ',,', '!!', '++', '-'. E o 'X' era o
  -- marcador de "não informado" da planilha de atendimentos.
  if v_limpo = '' or v_limpo !~ '[[:alpha:]]' or upper(v_limpo) = 'X' then
    return null;
  end if;

  -- Tira o sufixo de estado só para PROCURAR — nas duas formas que aparecem na
  -- base: a sigla ("Camaçari/BA", "ARACAJU-SE") e o nome por extenso
  -- ("Brumado Bahia", "Aracatu Bahia").
  v_sem_uf := btrim(regexp_replace(v_limpo, '\s*[/-]\s*[A-Za-z]{2}\s*$', ''));
  v_sem_uf := btrim(regexp_replace(v_sem_uf, '\s+bahia\s*$', '', 'i'));

  select m.nome into v_achado
    from public.municipios_ba m
   where public.chave_municipio(m.nome) = public.chave_municipio(v_sem_uf)
   limit 1;

  if v_achado is not null then
    return v_achado;
  end if;

  -- ── NÃO RECONHECIDO: PADRONIZA A CAIXA ───────────────────────────────────
  --
  -- Não é da Bahia, ou está escrito de um jeito que ninguém reconhece. O texto
  -- fica — inventar aqui é pior que deixar aparecer.
  --
  -- Mas a CAIXA é padronizada, senão 'chapada diamantina', 'Chapada diamantina'
  -- e 'CHAPADA DIAMANTINA' viram TRÊS linhas no filtro para a mesma coisa.
  v_limpo := initcap(v_limpo);

  -- A sigla do estado volta para maiúscula: `initcap` faria 'Aracaju/Se'.
  --
  -- Feito com `left`/`right` e NÃO com backreferência dentro de
  -- `regexp_replace`: o Postgres não deixa passar `\1` por `upper()`, e a
  -- tentativa escreveu a string literal "\1\2" no lugar do estado em 37
  -- linhas. O jeito torto falhava GRAVANDO, não dando erro.
  -- O separador vira barra sempre: 'ARACAJU-SE' e 'Aracaju/SE' são a mesma
  -- cidade e viravam duas linhas no filtro.
  v_limpo := regexp_replace(v_limpo, '\s*-\s*([A-Za-z]{2})$', '/\1');

  if v_limpo ~ '[/-][A-Za-z]{2}$' then
    v_limpo := left(v_limpo, length(v_limpo) - 2) || upper(right(v_limpo, 2));
  end if;

  return v_limpo;
end $function$
;

CREATE OR REPLACE FUNCTION public.municipios_nao_reconhecidos()
 RETURNS TABLE(valor text, pessoas bigint)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select btrim(l.municipio) as valor, count(*) as pessoas
  from public.liderancas l
  where nullif(btrim(l.municipio), '') is not null
    and not exists (select 1 from public.municipios_ba m
                    where m.chave = public.chave_municipio(l.municipio))
  group by btrim(l.municipio)
  order by count(*) desc;
$function$
;

CREATE OR REPLACE FUNCTION public.nome_lideranca_por_code(p_code text)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select nome from public.liderancas where link_code = p_code limit 1;
$function$
;

CREATE OR REPLACE FUNCTION public.obter_detalhe_municipio(p_candidato_id bigint, p_municipio text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'zonas', coalesce((
      select jsonb_agg(jsonb_build_object('zona', zona, 'votos', votos) order by votos desc)
        from public.eleicao_votos_zona
       where candidato_id = p_candidato_id and municipio = p_municipio
    ), '[]'::jsonb),
    -- null = cidade sem detalhe importado. Diferente de lista vazia, que é
    -- "importado, e o candidato não teve voto em local nenhum".
    'locais', (
      select jsonb_agg(jsonb_build_object(
               'zona', zona, 'local', local_votacao, 'bairro', bairro, 'votos', votos)
             order by votos desc)
        from public.eleicao_votos_detalhe
       where candidato_id = p_candidato_id and municipio = p_municipio and votos > 0
    ),
    'tem_detalhe', exists (
      select 1 from public.eleicao_votos_detalhe d
        join public.eleicao_candidatos c on c.id = d.candidato_id
        join public.eleicao_candidatos e on e.id = p_candidato_id
       where d.municipio = p_municipio and c.ano = e.ano
       limit 1
    )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.obter_raio_x_candidato(p_candidato_id bigint)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with resumo as (
    select
      c.id,
      c.ano,
      c.turno,
      c.uf,
      c.sg_ue,
      c.nm_ue,
      c.cargo,
      c.numero,
      c.sq_candidato,
      c.nome_urna,
      c.nome_completo,
      c.partido_sigla,
      c.coligacao,
      c.situacao,
      c.foto_url,
      coalesce(sum(v.votos), 0)::bigint as total_votos,
      count(v.id) filter (where v.votos > 0)::integer as municipios_com_voto
    from public.eleicao_candidatos c
    left join public.eleicao_votos_municipio v on v.candidato_id = c.id
    where c.id = p_candidato_id
    group by c.id
  ),
  votos_mapa as (
    select jsonb_object_agg(v.municipio, v.votos) as mapa
    from public.eleicao_votos_municipio v
    where v.candidato_id = p_candidato_id
  ),
  top_cidades as (
    select jsonb_agg(jsonb_build_object(
      'municipio', v.municipio,
      'votos', v.votos,
      'codigo_tse', v.codigo_tse
    )) as ranking
    from (
      select v.municipio, v.votos, v.codigo_tse
      from public.eleicao_votos_municipio v
      where v.candidato_id = p_candidato_id and v.votos > 0
      order by v.votos desc
      limit 20
    ) v
  )
  select jsonb_build_object(
    'candidato', row_to_json(r),
    'votos_por_municipio', coalesce(m.mapa, '{}'::jsonb),
    'top_municipios', coalesce(t.ranking, '[]'::jsonb)
  )
  from resumo r
  cross join votos_mapa m
  cross join top_cidades t;
$function$
;

CREATE OR REPLACE FUNCTION public.opcoes_metricas()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'municipios', coalesce((
      select jsonb_agg(m order by m)
        from (select distinct municipio as m from public.conversas
               where municipio is not null and municipio <> '') a
    ), '[]'::jsonb),
    'origens', coalesce((
      select jsonb_agg(o order by o)
        from (select distinct origem as o from public.conversas
               where origem is not null and origem <> '') b
    ), '[]'::jsonb)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.painel_territorio()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with pessoas as (
    select
      nullif(btrim(l.municipio), '')   as municipio,
      nullif(btrim(l.bairro), '')      as bairro,
      nullif(btrim(l.created_via), '') as origem,
      coalesce(l.tipo, 'lead')         as tipo,
      l.telefone, l.parent_id, l.created_at,
      (mb.nome is not null) as vale
    from public.liderancas l
    left join public.municipios_ba mb
      on mb.chave = public.chave_municipio(nullif(btrim(l.municipio), ''))
    where l.tipo is distinct from 'contato'
  ),
  leads as (
    select * from pessoas where tipo in ('lead', 'lideranca')
  ),
  unicas as materialized (
    select * from public.base_geo()
  ),
  por_mun as (
    select municipio, count(*) as qtd from unicas where local = 'bahia' group by municipio
  ),
  por_bairro as (
    select municipio, bairro, count(*) as qtd
      from unicas where local = 'bahia' and bairro is not null
     group by municipio, bairro
  ),
  bairros_do as (
    select municipio,
           jsonb_agg(jsonb_build_object('nome', bairro, 'qtd', qtd) order by qtd desc, bairro) as lista
      from (
        select municipio, bairro, qtd,
               row_number() over (partition by municipio order by qtd desc, bairro) as pos
          from por_bairro
      ) x
     where pos <= 12
     group by municipio
  )
  select jsonb_build_object(
    'mapa', coalesce((
      select jsonb_agg(jsonb_build_object('municipio', m.municipio, 'qtd', m.qtd,
                                          'bairros', coalesce(b.lista, '[]'::jsonb))
                       order by m.qtd desc)
        from por_mun m left join bairros_do b on b.municipio = m.municipio
    ), '[]'::jsonb),
    'porMunicipio', coalesce((
      select jsonb_agg(jsonb_build_object('nome', t.municipio, 'qtd', t.qtd) order by t.qtd desc)
        from (select municipio, count(*) as qtd from leads
               where municipio is not null and vale group by municipio) t
    ), '[]'::jsonb),
    'porOrigem', coalesce((
      select jsonb_agg(jsonb_build_object('nome', t.origem, 'qtd', t.qtd) order by t.qtd desc)
        from (select origem, count(*) as qtd from leads where origem is not null group by origem) t
    ), '[]'::jsonb),
    'aRevisar', coalesce((
      select jsonb_agg(jsonb_build_object('nome', t.escrito, 'qtd', t.qtd) order by t.qtd desc, t.escrito)
        from (select escrito, count(*) as qtd from unicas where local = 'a_corrigir' group by escrito) t
    ), '[]'::jsonb),
    'outroEstado', coalesce((
      select jsonb_agg(jsonb_build_object('nome', t.escrito, 'qtd', t.qtd) order by t.qtd desc, t.escrito)
        from (select escrito, count(*) as qtd from unicas where local = 'outro_estado' group by escrito) t
    ), '[]'::jsonb),
    'municipiosAlcancados', (select count(*) from por_mun),
    'municipiosDaBahia',    (select count(*) from public.municipios_ba),
    'pessoasNoMapa',        (select coalesce(sum(qtd), 0) from por_mun),
    'pessoasARevisar',      (select count(*) from unicas where local = 'a_corrigir'),
    'pessoasOutroEstado',   (select count(*) from unicas where local = 'outro_estado'),
    'total',        (select count(*) from leads),
    'comTelefone',  (select count(*) from leads where telefone is not null),
    'vinculados',   (select count(*) from leads where parent_id is not null),
    'novosSemana',  (select count(*) from leads where created_at >= now() - interval '7 days'),
    'semMunicipio', (select count(*) from pessoas where municipio is null)
  )
$function$
;

CREATE OR REPLACE FUNCTION public.papel_arruma_o_resto()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  -- A ÚNICA MUDANÇA: 'admin' entra nas duas listas.
  --
  -- Nas duas, e não só numa: se entrasse só em "agora", promover atendente a
  -- admin seria lido como ENTRADA no atendimento e a pessoa seria jogada no
  -- setor padrão de novo, mesmo que a coordenação a tivesse tirado de lá.
  v_atende_antes boolean := coalesce(old.role, '') in ('atendente', 'supervisor', 'admin');
  v_atende_agora boolean := coalesce(new.role, '') in ('atendente', 'supervisor', 'admin');
  v_setor bigint;
begin
  if v_atende_antes = v_atende_agora then
    return new;
  end if;

  -- ── ENTROU NO ATENDIMENTO ────────────────────────────────────────────────
  if v_atende_agora then
    insert into public.atendentes (id, nome, disponivel)
    values (new.id, coalesce(new.nome, 'sem nome'), true)
    on conflict (id) do update set disponivel = true;

    select id into v_setor
      from public.departamentos
     where padrao and ativo
     limit 1;

    if v_setor is not null then
      insert into public.departamento_membros (departamento_id, atendente_id)
      values (v_setor, new.id)
      on conflict (departamento_id, atendente_id) do nothing;
    end if;

    return new;
  end if;

  -- ── SAIU DO ATENDIMENTO ──────────────────────────────────────────────────
  --
  -- A ORDEM IMPORTA. Soltar as conversas ANTES de apagar a linha de atendente:
  -- depois de apagada não há mais como saber quais eram dela.
  --
  -- Só as ABERTAS voltam para a fila. As encerradas guardam o nome de quem
  -- atendeu — é histórico, e é de lá que sai o crédito por atendente na
  -- métrica. Apagar isso seria reescrever o que a pessoa fez.
  update public.conversas
     set atendente_id = null, atribuido_em = null, atualizado_em = now()
   where atendente_id = new.id
     and encerrada_em is null;

  -- O chip volta a ser de ninguém, e a tela de Números mostra isso.
  update public.numeros set atendente_id = null where atendente_id = new.id;

  delete from public.departamento_membros where atendente_id = new.id;
  delete from public.atendentes where id = new.id;

  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.perfil_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.profiles
                 where id = auth.uid() and role = 'admin' and status = 'ativo');
$function$
;

CREATE OR REPLACE FUNCTION public.perfil_atendimento()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.status = 'ativo'
      and coalesce(p.role, 'usuario') in ('admin', 'usuario', 'supervisor', 'atendente')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.perfil_ativo()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'ativo');
$function$
;

CREATE OR REPLACE FUNCTION public.perfil_equipe()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.status = 'ativo'
      -- `coalesce` porque conta antiga pode ter role nulo, e essas são da
      -- equipe: existiam antes de o campo existir.
      and coalesce(p.role, 'usuario') in ('admin', 'usuario')
      -- Conta que também é liderança na rede não é gabinete, salvo admin.
      and (
        p.role = 'admin'
        or not exists (select 1 from public.liderancas l where l.auth_uid = p.id)
      )
  );
$function$
;

CREATE OR REPLACE FUNCTION public.perfil_supervisao()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.status = 'ativo'
      and coalesce(p.role, 'usuario') in ('admin', 'usuario', 'supervisor')
  );
$function$
;

CREATE OR REPLACE FUNCTION public.pessoa_ja_conhecida(p_conversa bigint)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_tel       text;
  v_dig       text;
  v_numero    bigint;
  v_lid       record;
  v_outras    jsonb;
  v_vezes     int;
begin
  -- Quem pergunta precisa enxergar a conversa. Sem isto, qualquer conta
  -- logada varreria a base inteira variando o id.
  if not exists (select 1 from public.conversas where id = p_conversa) then
    return jsonb_build_object('ok', false);
  end if;

  select c.telefone, c.numero_id into v_tel, v_numero
    from public.conversas c where c.id = p_conversa;

  v_dig := right(public.so_digitos(v_tel), 11);

  -- ── já está na base? ─────────────────────────────────────────────────────
  select l.nome, l.municipio, l.bairro, l.tipo, l.created_at,
         p.nome as quem, l.created_via
    into v_lid
    from public.liderancas l
    left join public.profiles p on p.id = l.cadastrado_por
   where l.telefone_digitos = v_dig
   limit 1;

  -- ── a mesma pessoa, falando em outro número, AGORA ───────────────────────
  --
  -- Só as ABERTAS. Conversa encerrada em outro número é histórico, não conflito
  -- — e mostrar tudo transformaria o aviso em ruído que ninguém lê.
  select coalesce(jsonb_agg(jsonb_build_object(
           'conversa_id', x.id,
           'numero',      x.apelido,
           'cor',         x.cor,
           'atendente',   x.atendente,
           'ultima',      x.ultima_msg_at
         ) order by x.ultima_msg_at desc), '[]'::jsonb)
    into v_outras
    from (
      select c.id, n.apelido, n.cor, a.nome as atendente, c.ultima_msg_at
        from public.conversas c
        join public.numeros n on n.id = c.numero_id
        left join public.atendentes a on a.id = c.atendente_id
       where c.telefone = v_tel
         and c.id <> p_conversa
         and c.encerrada_em is null
       limit 10
    ) x;

  select count(*) into v_vezes
    from public.conversas where telefone = v_tel;

  return jsonb_build_object(
    'ok', true,
    'cadastrada', v_lid.created_at is not null,
    'cadastro', case when v_lid.created_at is null then null else jsonb_build_object(
      'nome',      v_lid.nome,
      'municipio', v_lid.municipio,
      'bairro',    v_lid.bairro,
      'tipo',      v_lid.tipo,
      'em',        v_lid.created_at,
      'por',       coalesce(v_lid.quem, case v_lid.created_via
                     when 'whatsapp' then 'atendimento'
                     when 'import'   then 'importação da base'
                     else v_lid.created_via end),
      'via',       v_lid.created_via
    ) end,
    'outras_conversas', v_outras,
    'vezes', v_vezes
  );
end $function$
;

CREATE OR REPLACE FUNCTION public.placar_liderancas()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'id', l.id, 'nome', l.nome, 'municipio', l.municipio,
               'pessoas', coalesce(c.total, 0),
               'semana',  coalesce(c.semana, 0)
             )
             order by coalesce(c.total, 0) desc, l.nome
           ),
           '[]'::jsonb
         )
    from public.liderancas l
    left join (
      select parent_id,
             count(*) as total,
             count(*) filter (where created_at >= now() - interval '7 day') as semana
        from public.liderancas
       where tipo = 'contato' and parent_id is not null
       group by parent_id
    ) c on c.parent_id = l.id
   where coalesce(l.tipo, 'lideranca') = 'lideranca';
$function$
;

CREATE OR REPLACE FUNCTION public.placar_meta(p_eleicao integer DEFAULT 2026)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'eleicao', p_eleicao,
    'meta_total', coalesce((select sum(meta) from public.meta_municipio where eleicao = p_eleicao), 0),
    'base_total', coalesce((select sum(votos_base) from public.meta_municipio where eleicao = p_eleicao), 0),
    'cidades', coalesce((
      select jsonb_agg(jsonb_build_object(
               'municipio', m.municipio,
               'mesorregiao', m.mesorregiao,
               'votos_base', m.votos_base,
               'meta', m.meta
             ) order by m.meta desc, m.municipio)
        from public.meta_municipio m where m.eleicao = p_eleicao), '[]'::jsonb)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.placar_qr()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select coalesce(
           jsonb_agg(
             jsonb_build_object(
               'link_id',   l.id,
               'slug',      l.slug,
               'nome',      l.nome,
               'aberturas', c.aberturas,
               'pessoas',   c.pessoas,
               'robos',     c.robos,
               'hoje',      c.hoje,
               'primeira',  c.primeira,
               'ultima',    c.ultima,
               -- Quem espalhou. Sem isto a dobradinha inteira vira um número só
               -- e ninguém sabe onde a campanha deve pôr esforço.
               'lideres',   coalesce(c.lideres, '{}'::jsonb),
               -- Por onde entrou, quando não veio de liderança. Hoje só a
               -- /1022 preenche: 'botao' e 'barra'.
               'origens',   coalesce(c.origens, '{}'::jsonb)
             )
             order by c.pessoas desc, l.nome
           ),
           '[]'::jsonb
         )
    from public.links l
    join lateral (
      select count(*) filter (where not x.robo)                as aberturas,
             count(*) filter (where x.robo)                    as robos,
             count(distinct x.impressao) filter (where not x.robo and x.impressao is not null)
               + count(*) filter (where not x.robo and x.impressao is null)
                                                               as pessoas,
             -- HOJE no fuso da BAHIA, e não no do servidor. É onde a tela
             -- errava: em UTC o dia vira às 21h daqui, e as leituras da noite
             -- caíam para fora da conta.
             count(distinct coalesce(x.impressao, x.id::text)) filter (
               where not x.robo
                 and x.em >= date_trunc('day', now() at time zone 'America/Bahia')
                       at time zone 'America/Bahia')           as hoje,
             min(x.em) as primeira,
             max(x.em) as ultima,
             (select jsonb_object_agg(t.lider_id::text, t.n)
                from (select y.lider_id, count(distinct coalesce(y.impressao, y.id::text)) n
                        from public.link_leituras y
                       where y.link_id = l.id and y.lider_id is not null and not y.robo
                       group by y.lider_id) t)                 as lideres,
             -- PESSOAS, e não toques, pelo mesmo motivo de `pessoas` acima: a
             -- barra fica na tela depois do voto, e voltar do WhatsApp com ela
             -- pulsando na cara convida ao segundo toque.
             (select jsonb_object_agg(t.referencia, t.n)
                from (select y.referencia, count(distinct coalesce(y.impressao, y.id::text)) n
                        from public.link_leituras y
                       where y.link_id = l.id and y.lider_id is null
                         and y.referencia is not null and not y.robo
                       group by y.referencia) t)               as origens
        from public.link_leituras x
       where x.link_id = l.id
    ) c on true;
$function$
;

CREATE OR REPLACE FUNCTION public.producao_do_dia(p_de date DEFAULT NULL::date, p_ate date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with lim as (
    select coalesce(p_de,  (now() at time zone 'America/Bahia')::date) as de,
           coalesce(p_ate, coalesce(p_de, (now() at time zone 'America/Bahia')::date)) as ate
  ),
  -- Tudo abaixo filtra pelo instante em que a AÇÃO aconteceu, convertido para
  -- o fuso da Bahia. É a única diferença em relação ao resto da plataforma, e
  -- é o ponto do arquivo.
  respostas as (
    select m.enviada_por as quem,
           count(*)                                                      as mensagens,
           count(distinct m.conversa_id) filter (where c.tipo is distinct from 'disparo') as pessoas,
           count(distinct m.conversa_id) filter (where c.tipo = 'disparo')                as disparos
      from public.mensagens m
      join public.conversas c on c.id = m.conversa_id
      cross join lim
     where m.direcao = 'outbound'
       and m.enviada_por is not null
       and (m.momento at time zone 'America/Bahia')::date between lim.de and lim.ate
     group by 1
  ),
  cadastros as (
    select l.cadastrado_por as quem, count(*) as cadastrou
      from public.liderancas l cross join lim
     where l.cadastrado_por is not null
       and (l.created_at at time zone 'America/Bahia')::date between lim.de and lim.ate
     group by 1
  ),
  marcacoes as (
    select ct.marcada_por as quem,
           count(distinct ct.conversa_id)                               as classificou,
           count(*) filter (where t.valor = 'apoiador')                 as apoiadores,
           count(*) filter (where t.valor = 'multiplicador')            as multiplicadores
      from public.conversa_tags ct
      join public.tags t on t.id = ct.tag_id
      cross join lim
     where ct.marcada_por is not null
       and t.eixo in ('status', 'perfil')
       and (ct.marcada_em at time zone 'America/Bahia')::date between lim.de and lim.ate
     group by 1
  ),
  quem as (
    select quem from respostas
    union select quem from cadastros
    union select quem from marcacoes
  )
  select jsonb_build_object(
    'de',  (select de from lim),
    'ate', (select ate from lim),
    'total', jsonb_build_object(
      'pessoas_respondidas', coalesce((select sum(pessoas)         from respostas), 0),
      'mensagens',           coalesce((select sum(mensagens)       from respostas), 0),
      'disparos',            coalesce((select sum(disparos)        from respostas), 0),
      'cadastrou',           coalesce((select sum(cadastrou)       from cadastros), 0),
      'classificou',         coalesce((select sum(classificou)     from marcacoes), 0),
      'apoiadores',          coalesce((select sum(apoiadores)      from marcacoes), 0),
      'multiplicadores',     coalesce((select sum(multiplicadores) from marcacoes), 0)
    ),
    'equipe', coalesce((
      select jsonb_agg(linha order by (linha->>'pessoas_respondidas')::int desc)
        from (
          select jsonb_build_object(
                   'id',                  q.quem,
                   'nome',                coalesce(p.nome, '(conta removida)'),
                   'pessoas_respondidas', coalesce(r.pessoas, 0),
                   'mensagens',           coalesce(r.mensagens, 0),
                   'disparos',            coalesce(r.disparos, 0),
                   'cadastrou',           coalesce(cd.cadastrou, 0),
                   'classificou',         coalesce(mc.classificou, 0),
                   'apoiadores',          coalesce(mc.apoiadores, 0),
                   'multiplicadores',     coalesce(mc.multiplicadores, 0)
                 ) as linha
            from quem q
            left join public.profiles p on p.id = q.quem
            left join respostas  r  on r.quem  = q.quem
            left join cadastros  cd on cd.quem = q.quem
            left join marcacoes  mc on mc.quem = q.quem
        ) z
    ), '[]'::jsonb)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.producao_janelas()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with lim as (
    select (now() at time zone 'America/Bahia')::date as hoje
  ),
  -- As mesmas sete do filtro do topo, na mesma ordem e com os mesmos ids.
  -- `tudo` usa um recuo absurdo de propósito: a base começa em 26/08, e
  -- inventar uma data de início aqui seria mais uma constante para
  -- desencontrar.
  jan(id, rotulo, de, ate) as (
    values ('0','Hoje',0,0),
           ('ontem','Ontem',1,1),
           ('7','7 dias',6,0),
           ('15','15 dias',14,0),
           ('30','30 dias',29,0),
           ('90','90 dias',89,0),
           ('tudo','Tudo',100000,0)
  ),
  -- ── OS EVENTOS, REDUZIDOS ANTES DE CRUZAR ────────────────────────────────
  --
  -- A primeira versão cruzava as mensagens cruas com as sete janelas: 52 mil
  -- linhas viravam 364 mil, e o `count(distinct conversa_id)` sobre isso
  -- custava 2,4 s — mais que todas as outras consultas da tela somadas.
  --
  -- A correção é separar o que é ADITIVO do que precisa de DISTINTO:
  --
  --   mensagens, apoiadores, multiplicadores  →  `count(*)`, e soma de somas
  --                                              dá o mesmo resultado
  --   pessoas respondidas, classificou        →  `count(distinct conversa_id)`,
  --                                              e aí somar somas ERRA: quem
  --                                              respondeu a mesma pessoa em
  --                                              dois dias contaria duas vezes
  --
  -- O aditivo é agrupado por (pessoa, dia) ANTES de cruzar — vira um punhado
  -- de linhas. O distinto cruza, mas já sem repetição de mensagem: (pessoa,
  -- conversa, dia) distintos, que é uma fração das mensagens.
  msg_dia as (
    select m.enviada_por as quem,
           (m.momento at time zone 'America/Bahia')::date as dia,
           count(*) as mensagens
      from public.mensagens m
     where m.direcao = 'outbound' and m.enviada_por is not null
     group by 1, 2
  ),
  -- ── O TRUQUE QUE TIRA O count(distinct) DA CONTA ──────────────────────────
  --
  -- Contar conversa distinta por janela custava 1.180 ms: 31 mil pares
  -- (pessoa, conversa, dia) cruzados com sete janelas, e um `count(distinct)`
  -- sobre cada grupo.
  --
  -- Mas cinco das sete janelas são ANINHADAS e terminam hoje (7, 15, 30, 90,
  -- tudo). Para elas vale uma equivalência exata:
  --
  --   a conversa entra na janela dos últimos N dias
  --     ⟺ o ÚLTIMO dia em que foi trabalhada é >= hoje - N
  --
  -- Então basta reduzir cada (pessoa, conversa) ao seu último dia UMA vez, e
  -- depois comparar — `count(*)` sobre booleano, sem distinto e sem repetir
  -- linha por janela.
  --
  -- "Ontem" é dia fechado e não segue essa regra: conversa trabalhada ontem E
  -- hoje tem último dia = hoje, e ainda assim foi trabalhada ontem. Ela sai do
  -- mesmo agrupamento, num `bool_or` — de graça, na mesma passada.
  --
  -- "Hoje" é o caso N=0 da regra aninhada, e cai junto.
  msg_conversa as (
    select m.enviada_por as quem,
           m.conversa_id,
           (c.tipo = 'disparo') as e_disparo,
           max((m.momento at time zone 'America/Bahia')::date) as ultimo,
           bool_or((m.momento at time zone 'America/Bahia')::date
                   = (select hoje - 1 from lim)) as foi_ontem
      from public.mensagens m
      join public.conversas c on c.id = m.conversa_id
     where m.direcao = 'outbound' and m.enviada_por is not null
     group by 1, 2, 3
  ),
  cad as (
    select l.cadastrado_por as quem,
           (l.created_at at time zone 'America/Bahia')::date as dia,
           count(*) as cadastrou
      from public.liderancas l
     where l.cadastrado_por is not null
     group by 1, 2
  ),
  tag_dia as (
    select ct.marcada_por as quem,
           (ct.marcada_em at time zone 'America/Bahia')::date as dia,
           count(*) filter (where t.valor = 'apoiador')      as apoiadores,
           count(*) filter (where t.valor = 'multiplicador') as multiplicadores
      from public.conversa_tags ct
      join public.tags t on t.id = ct.tag_id
     where ct.marcada_por is not null and t.eixo in ('status','perfil')
     group by 1, 2
  ),
  tag_conversa as (
    select ct.marcada_por as quem,
           ct.conversa_id,
           max((ct.marcada_em at time zone 'America/Bahia')::date) as ultimo,
           bool_or((ct.marcada_em at time zone 'America/Bahia')::date
                   = (select hoje - 1 from lim)) as foi_ontem
      from public.conversa_tags ct
      join public.tags t on t.id = ct.tag_id
     where ct.marcada_por is not null and t.eixo in ('status','perfil')
     group by 1, 2
  ),
  -- ── CRUZAMENTO COM AS JANELAS ─────────────────────────────────────────────
  -- `dentro` é a regra acima escrita uma vez: dia fechado para "ontem",
  -- comparação com o último dia para todo o resto.
  respostas as (
    select j.id as janela, x.quem,
           count(*) filter (where not x.e_disparo) as pessoas,
           count(*) filter (where x.e_disparo)     as disparos
      from msg_conversa x, lim, jan j
     where case when j.id = 'ontem' then x.foi_ontem
                else x.ultimo >= (lim.hoje - j.de) end
     group by 1, 2
  ),
  mensagens_n as (
    select j.id as janela, x.quem, sum(x.mensagens) as mensagens
      from (select m.enviada_por as quem,
                   (m.momento at time zone 'America/Bahia')::date as dia,
                   count(*) as mensagens
              from public.mensagens m
             where m.direcao = 'outbound' and m.enviada_por is not null
             group by 1, 2) x, lim, jan j
     where x.dia between (lim.hoje - j.de) and (lim.hoje - j.ate)
     group by 1, 2
  ),
  cadastros as (
    select j.id as janela, c.quem, sum(c.cadastrou) as cadastrou
      from cad c, lim, jan j
     where c.dia between (lim.hoje - j.de) and (lim.hoje - j.ate)
     group by 1, 2
  ),
  marcacoes as (
    select j.id as janela, x.quem,
           sum(x.apoiadores)      as apoiadores,
           sum(x.multiplicadores) as multiplicadores
      from tag_dia x, lim, jan j
     where x.dia between (lim.hoje - j.de) and (lim.hoje - j.ate)
     group by 1, 2
  ),
  classificou as (
    select j.id as janela, x.quem, count(*) as classificou
      from tag_conversa x, lim, jan j
     where case when j.id = 'ontem' then x.foi_ontem
                else x.ultimo >= (lim.hoje - j.de) end
     group by 1, 2
  ),
  quem as (
    select janela, quem from respostas
    union select janela, quem from cadastros
    union select janela, quem from marcacoes
  ),
  linhas as (
    select q.janela,
           jsonb_build_object(
             'id',                  q.quem,
             'nome',                coalesce(p.nome, '(conta removida)'),
             'pessoas_respondidas', coalesce(r.pessoas, 0),
             'mensagens',           coalesce(mn.mensagens, 0),
             'disparos',            coalesce(r.disparos, 0),
             'cadastrou',           coalesce(cd.cadastrou, 0),
             'classificou',         coalesce(cl.classificou, 0),
             'apoiadores',          coalesce(mc.apoiadores, 0),
             'multiplicadores',     coalesce(mc.multiplicadores, 0)
           ) as linha,
           coalesce(r.pessoas, 0)         as ordem,
           coalesce(r.pessoas, 0)         as p_pessoas,
           coalesce(mn.mensagens, 0)      as p_mensagens,
           coalesce(r.disparos, 0)        as p_disparos,
           coalesce(cd.cadastrou, 0)      as p_cadastrou,
           coalesce(cl.classificou, 0)    as p_classificou,
           coalesce(mc.apoiadores, 0)     as p_apoiadores,
           coalesce(mc.multiplicadores,0) as p_multipl
      from quem q
      left join public.profiles p on p.id = q.quem
      left join respostas  r  on r.janela  = q.janela and r.quem  = q.quem
      left join cadastros  cd on cd.janela = q.janela and cd.quem = q.quem
      left join marcacoes  mc on mc.janela = q.janela and mc.quem = q.quem
      left join mensagens_n mn on mn.janela = q.janela and mn.quem = q.quem
      left join classificou cl on cl.janela = q.janela and cl.quem = q.quem
  )
  select coalesce(jsonb_object_agg(x.id, x.corpo), '{}'::jsonb)
    from (
      select j.id,
             jsonb_build_object(
               'id',     j.id,
               'rotulo', j.rotulo,
               'de',     (select (lim.hoje - j.de)::text from lim),
               'ate',    (select (lim.hoje - j.ate)::text from lim),
               'total', jsonb_build_object(
                 'pessoas_respondidas', coalesce(sum(l.p_pessoas), 0),
                 'mensagens',           coalesce(sum(l.p_mensagens), 0),
                 'disparos',            coalesce(sum(l.p_disparos), 0),
                 'cadastrou',           coalesce(sum(l.p_cadastrou), 0),
                 'classificou',         coalesce(sum(l.p_classificou), 0),
                 'apoiadores',          coalesce(sum(l.p_apoiadores), 0),
                 'multiplicadores',     coalesce(sum(l.p_multipl), 0)
               ),
               'equipe', coalesce(
                 jsonb_agg(l.linha order by l.ordem desc)
                   filter (where l.linha is not null),
                 '[]'::jsonb)
             ) as corpo
        from jan j
        left join linhas l on l.janela = j.id
       group by j.id, j.rotulo, j.de, j.ate
    ) x;
$function$
;

CREATE OR REPLACE FUNCTION public.profiles_nasce_pendente()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (public.perfil_admin() or public.sem_sessao()) then
    new.status := 'pendente';
    new.role := coalesce(nullif(new.role, 'admin'), 'usuario');
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.profiles_trava_privilegio()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if public.perfil_admin() or public.sem_sessao() then
    return new;
  end if;
  if new.role is distinct from old.role then
    raise exception 'somente um administrador pode alterar o papel';
  end if;
  if new.status is distinct from old.status then
    raise exception 'somente um administrador pode alterar o status';
  end if;
  if new.modulos is distinct from old.modulos then
    raise exception 'somente um administrador pode alterar as abas liberadas';
  end if;
  return new;
end;
$function$
;

CREATE OR REPLACE FUNCTION public.puxa_etiquetas_pendentes()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_dig text := right(public.so_digitos(new.telefone), 11);
  v_p record;
  v_tag bigint;
begin
  if v_dig is null or length(v_dig) < 10 then return new; end if;

  for v_p in
    select * from public.etiquetas_pendentes
     where digitos = v_dig and aplicada_em is null order by chegou_em
  loop
    select public.tag_do_whatsapp(v_p.label) into v_tag;
    if v_tag is null then continue; end if;

    if v_p.remover then
      delete from public.conversa_tags where conversa_id = new.id and tag_id = v_tag;
    else
      insert into public.conversa_tags (conversa_id, tag_id)
      values (new.id, v_tag) on conflict do nothing;
      delete from public.conversa_tags ct
       using public.tags t, public.tags novo
       where ct.conversa_id = new.id and ct.tag_id = t.id
         and novo.id = v_tag and novo.eixo = 'status'
         and t.eixo = 'status' and t.id <> v_tag;
    end if;

    update public.etiquetas_pendentes set aplicada_em = now() where id = v_p.id;
  end loop;
  return new;
end $function$
;

CREATE OR REPLACE FUNCTION public.receber_mensagem(p_telefone text, p_nome text, p_instancia text, p_wa_id text, p_direcao text, p_tipo text, p_texto text, p_resumo text, p_midia_url text, p_midia_mime text, p_duracao integer, p_status text, p_momento timestamp with time zone, p_bruto jsonb, p_municipio_sug text DEFAULT NULL::text, p_bairro_sug text DEFAULT NULL::text, p_indicou text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_conversa   bigint;
  v_msg        bigint;
  v_conv       public.conversas%rowtype;
  v_atribuir   boolean := false;
  v_numero     bigint;
  v_chave      text := coalesce(nullif(p_instancia, ''), '__historico__');
begin
  -- ── APARELHO CONVIDADO NÃO ENTRA NA CAIXA (0044) ──────────────────────────
  --
  -- A tela "Puxar agenda" cria instâncias `agenda_*` para ler a agenda de um
  -- telefone emprestado e desfazer a conexão em seguida. Em 28/09 seis
  -- CONVERSAS PARTICULARES entraram na caixa de atendimento por esse caminho,
  -- com 38 mensagens, e uma chegou a ser atribuída a uma atendente.
  --
  -- A conversa de quem emprestou o telefone não é lead, não é da campanha, e
  -- as atendentes não têm o que fazer com ela além de ler o que não deviam.
  --
  -- A trava mora AQUI, e não na rota, porque esta é a última porta: rota se
  -- esquece de chamar, webhook se reconfigura, e o prefixo pode chegar por um
  -- caminho que ninguém previu. Quem GRAVA é quem vê todos eles.
  if coalesce(p_instancia, '') like 'agenda\_%' then
    return jsonb_build_object('ok', true, 'ignorada', 'sessao de agenda');
  end if;

  -- 0. O NÚMERO QUE RECEBEU.
  --
  --    Se a instância não está cadastrada, CRIA em vez de recusar. Perder lead
  --    pago porque alguém esqueceu de cadastrar o número no painel é o pior
  --    desfecho possível — o cadastro se arruma depois, a mensagem não volta.
  select id into v_numero from public.numeros where instancia = v_chave;

  if v_numero is null then
    insert into public.numeros (apelido, instancia, ordem)
    values (v_chave, v_chave, 500)
    on conflict (instancia) do nothing;
    select id into v_numero from public.numeros where instancia = v_chave;
  end if;

  -- 1. A conversa. `on conflict` resolve a corrida onde ela acontece: três
  --    frases seguidas chegam quase juntas, e dois selects responderiam "não
  --    existe" ao mesmo tempo.
  --
  --    A CHAVE É O PAR (telefone, numero_id). O mesmo eleitor que escreve para
  --    dois números da campanha tem duas conversas — e cada resposta volta pelo
  --    número por onde veio, que é o que impede a pessoa de receber mensagem de
  --    um número que ela nunca contatou.
  insert into public.conversas (telefone, nome, instancia, numero_id)
  values (p_telefone, p_nome, p_instancia, v_numero)
  on conflict (telefone, numero_id) do update set
    -- O nome só é preenchido, nunca sobrescrito: quem cadastrou na mão sabia
    -- mais do que o apelido que a pessoa pôs no WhatsApp.
    nome          = coalesce(conversas.nome, excluded.nome),
    atualizado_em = now()
  returning id into v_conversa;

  -- 2. A mensagem. Se já existe, PARA AQUI — é reenvio do webhook, e seguir
  --    em frente contaria a mesma mensagem duas vezes.
  insert into public.mensagens (
    conversa_id, wa_id, telefone, direcao, tipo, texto,
    midia_url, midia_mime, duracao_seg, status, momento, bruto
  )
  values (
    v_conversa, p_wa_id, p_telefone, p_direcao, p_tipo, p_texto,
    p_midia_url, p_midia_mime, p_duracao, p_status, p_momento, p_bruto
  )
  on conflict (wa_id) do nothing
  returning id into v_msg;

  if v_msg is null then
    return jsonb_build_object('conversa_id', v_conversa, 'repetida', true, 'atribuir', false);
  end if;

  select * into v_conv from public.conversas where id = v_conversa;

  -- 3. A conversa em dia, num update só.
  update public.conversas set
    ultima_msg      = p_resumo,
    ultima_msg_at   = p_momento,
    ultima_direcao  = p_direcao,
    atualizado_em   = p_momento,
    total_mensagens = total_mensagens + 1,

    primeira_msg_at = case
      when p_direcao = 'inbound' and primeira_msg_at is null then p_momento
      else primeira_msg_at end,
    primeira_resp_at = case
      when p_direcao = 'outbound' and primeira_resp_at is null then p_momento
      else primeira_resp_at end,

    tipo = case
      when p_direcao = 'outbound' and primeira_msg_at is null and primeira_resp_at is null
      then 'disparo' else tipo end,

    -- ENCERRADA FICA ENCERRADA.
    --
    -- Aqui era `when p_direcao = 'inbound' then null` — mensagem recebida
    -- REABRIA a conversa e a jogava de volta na fila.
    --
    -- Regra do Emanuel (28/08): encerrar é uma decisão da atendente, e a
    -- mensagem seguinte do eleitor não a desfaz. O que ele manda depois chega
    -- na aba Encerradas, que passa a ser ordenada pela última mensagem — some
    -- da fila de trabalho, não da vista.
    --
    -- Sem isto, encerrar não encerrava nada: quem respondesse "obrigado" depois
    -- do atendimento pronto voltava para o topo como se fosse lead novo, e a
    -- fila nunca esvaziava.
    encerrada_em = encerrada_em,

    nome_sugerido      = case when cadastrado_em is null
                          then coalesce(nome_sugerido, nullif(p_nome, '')) else nome_sugerido end,
    municipio_sugerido = case when cadastrado_em is null
                          then coalesce(municipio_sugerido, p_municipio_sug) else municipio_sugerido end,
    bairro_sugerido    = case when cadastrado_em is null
                          then coalesce(bairro_sugerido, p_bairro_sug) else bairro_sugerido end,
    indicado_por       = coalesce(indicado_por, p_indicou)
  where id = v_conversa;

  v_atribuir := p_direcao = 'inbound' and v_conv.atendente_id is null;

  return jsonb_build_object(
    'conversa_id', v_conversa,
    'repetida',    false,
    'atribuir',    v_atribuir,
    'numero_id',   v_numero,
    'demandas',    coalesce(to_jsonb(v_conv.demandas), '[]'::jsonb),
    'nome',        v_conv.nome,
    'municipio',   v_conv.municipio
  );
end;
$function$
;

CREATE OR REPLACE FUNCTION public.registrar_contato_wa(p_code text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_parent uuid;
begin
  select id into v_parent from public.liderancas where link_code = p_code limit 1;
  if v_parent is null then
    return;  -- código inválido: não grava
  end if;
  insert into public.liderancas (nome, tipo, parent_id)
  values ('Contato via WhatsApp', 'contato', v_parent);
end;
$function$
;

CREATE OR REPLACE FUNCTION public.resumo_geral()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select jsonb_build_object(
    'liderancas', (select count(*) from public.liderancas where tipo = 'lideranca'),
    'leads',      (select count(*) from public.liderancas where tipo = 'lead'),
    'votos',      (select coalesce(sum(votos_comprometidos), 0) from public.liderancas),
    'municipios', (select count(distinct m.nome) from public.liderancas l
                     join public.municipios_ba m on m.chave = public.chave_municipio(l.municipio)),
    'municipios_total', (select count(*) from public.municipios_ba),
    'grafias_soltas', (select count(distinct btrim(l.municipio)) from public.liderancas l
                        where nullif(btrim(l.municipio), '') is not null
                          and not exists (select 1 from public.municipios_ba m
                                          where m.chave = public.chave_municipio(l.municipio)))
  );
$function$
;

CREATE OR REPLACE FUNCTION public.sem_sessao()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'public'
AS $function$
  select auth.uid() is null;
$function$
;

CREATE OR REPLACE FUNCTION public.so_digitos(v text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select case
           when coalesce(v, '') like 'lid.%' then ''
           else (
             select case
                      -- 55 + DDD + OITO: celular antigo, sem o nono dígito. É
                      -- assim que o WhatsApp entrega conta velha. Doze dígitos
                      -- começando em 55 não pode ser outra coisa — local de
                      -- nove daria treze, e DDD com local de dez não existe.
                      --
                      -- O teste do primeiro dígito local protege o FIXO: 2 a 5
                      -- é telefone de casa, tem oito dígitos e não ganha nono.
                      when length(d) = 12
                       and left(d, 2) = '55'
                       and substr(d, 5, 1) in ('6', '7', '8', '9')
                        then substr(d, 1, 4) || '9' || substr(d, 5)

                      -- Mesma forma, mas fixo: tira só o código do país. Sem
                      -- isto o `right(...,11)` come o '5' do 55 e estraga igual.
                      when length(d) = 12 and left(d, 2) = '55'
                        then substr(d, 3)

                      -- DDD + NOVE + oito, com um dígito sobrando no fim. É
                      -- como a exportação do Gabiflow entrega: 719964959300.
                      when length(d) = 12
                       and public.ddd_valido(left(d, 2))
                       and substr(d, 3, 1) = '9'
                        then substr(d, 1, 11)

                      -- DDD + OITO, sem código do país. Digitado à mão, sem o
                      -- nono dígito.
                      when length(d) = 10 and substr(d, 3, 1) in ('6','7','8','9')
                        then substr(d, 1, 2) || '9' || substr(d, 3)

                      else d
                    end
               from (select regexp_replace(coalesce(v, ''), '\D', '', 'g')) as t(d)
           )
         end;
$function$
;

CREATE OR REPLACE FUNCTION public.supervisao_equipe()
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with hoje as (
    select date_trunc('day', now() at time zone 'America/Bahia') at time zone 'America/Bahia' as ini
  ),
  abertas as (
    select c.atendente_id,
           count(*) as abertas,
           count(*) filter (where c.tipo is distinct from 'disparo'
                              and c.primeira_resp_at is null and c.primeira_msg_at is not null) as nao_atendidas,
           count(*) filter (where c.tipo is distinct from 'disparo'
                              and c.primeira_resp_at is not null and c.ultima_direcao = 'inbound') as aguardando,
           min(case when c.tipo is distinct from 'disparo' and c.primeira_resp_at is null and c.primeira_msg_at is not null
                      then c.primeira_msg_at
                    when c.tipo is distinct from 'disparo' and c.ultima_direcao = 'inbound'
                      then c.ultima_msg_at end) as espera_mais_antiga
      from conversas c
     where c.encerrada_em is null and c.atendente_id is not null
     group by c.atendente_id
  ),
  chegaram as (
    select c.atendente_id, count(*) as n
      from conversas c, hoje
     where coalesce(c.primeira_msg_at, c.criado_em) >= hoje.ini and c.atendente_id is not null
     group by 1
  ),
  enviadas as (
    select m.enviada_por as atendente_id, count(*) as enviadas, count(distinct m.conversa_id) as conversas,
           max(m.momento) as ultima
      from mensagens m, hoje
     where m.direcao = 'outbound' and m.enviada_por is not null and m.momento >= hoje.ini
     group by 1
  ),
  ultima as (
    select a.id, (select max(m.momento) from mensagens m
                   where m.enviada_por = a.id and m.direcao = 'outbound') as quando
      from atendentes a
  ),
  cadastros as (
    select c.cadastrado_por as atendente_id, count(*) as n
      from conversas c, hoje
     where c.cadastrado_em >= hoje.ini and c.cadastrado_por is not null
     group by 1
  ),
  classificou as (
    select ct.marcada_por as atendente_id, count(distinct ct.conversa_id) as n
      from conversa_tags ct join tags t on t.id = ct.tag_id, hoje
     where t.eixo = 'status' and ct.marcada_em >= hoje.ini and ct.marcada_por is not null
     group by 1
  ),
  chips as (
    select n.atendente_id,
           jsonb_agg(jsonb_build_object('apelido', n.apelido, 'conexao', n.conexao, 'caiu_em', n.caiu_em) order by n.ordem) as lista
      from numeros n
     where n.ativo and n.atendente_id is not null
     group by 1
  )
  select case when not public.perfil_supervisao() then null else coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', a.id,
             'nome', a.nome,
             'papel', p.role,
             'abertas', coalesce(ab.abertas, 0),
             'nao_atendidas', coalesce(ab.nao_atendidas, 0),
             'aguardando', coalesce(ab.aguardando, 0),
             'espera_mais_antiga', ab.espera_mais_antiga,
             'chegaram_hoje', coalesce(ch.n, 0),
             'respondeu_hoje', coalesce(en.conversas, 0),
             'enviadas_hoje', coalesce(en.enviadas, 0),
             'cadastros_hoje', coalesce(ca.n, 0),
             'classificou_hoje', coalesce(cl.n, 0),
             'ultima_atividade', u.quando,
             'chips', coalesce(cp.lista, '[]'::jsonb)
           ) order by coalesce(ab.nao_atendidas, 0) + coalesce(ab.aguardando, 0) desc, a.nome)
      from atendentes a
      left join profiles p on p.id = a.id
      left join abertas ab on ab.atendente_id = a.id
      left join chegaram ch on ch.atendente_id = a.id
      left join enviadas en on en.atendente_id = a.id
      left join ultima u on u.id = a.id
      left join cadastros ca on ca.atendente_id = a.id
      left join classificou cl on cl.atendente_id = a.id
      left join chips cp on cp.atendente_id = a.id
  ), '[]'::jsonb) end
$function$
;

CREATE OR REPLACE FUNCTION public.supervisao_esquecidas(p_atendente uuid, p_horas integer)
 RETURNS bigint[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select case when not public.perfil_supervisao() then '{}'::bigint[] else coalesce(array_agg(c.id), '{}') end
    from conversas c
   where c.atendente_id = p_atendente
     and c.encerrada_em is null
     and c.tipo is distinct from 'disparo'
     and ((c.primeira_resp_at is null and c.primeira_msg_at is not null
           and c.primeira_msg_at < now() - make_interval(hours => greatest(coalesce(p_horas, 0), 0)))
       or (c.primeira_resp_at is not null and c.ultima_direcao = 'inbound'
           and c.ultima_msg_at < now() - make_interval(hours => greatest(coalesce(p_horas, 0), 0))))
$function$
;

CREATE OR REPLACE FUNCTION public.supervisao_janelas()
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  with hoje as (
    select date_trunc('day', now() at time zone 'America/Bahia')
             at time zone 'America/Bahia' as d
  ),
  lim as (
    select (select d from hoje)                        as h,
           (select d from hoje) - interval '1 day'     as o,
           now() - interval  '7 day'                   as d7,
           now() - interval '15 day'                   as d15,
           now() - interval '30 day'                   as d30,
           now() - interval '90 day'                   as d90
  ),
  -- ── UMA passada em mensagens, catorze contas ──────────────────────────────
  --
  -- A mensagem é lida uma vez e cai em todas as janelas a que pertence. Era
  -- isto que custava: a de hoje era lida seis vezes, uma por janela.
  msg as (
    select
      count(*) filter (where m.direcao='inbound'  and m.momento >= l.h)                        as r_hoje,
      count(*) filter (where m.direcao='outbound' and m.momento >= l.h)                        as e_hoje,
      count(*) filter (where m.direcao='inbound'  and m.momento >= l.o and m.momento < l.h)    as r_ontem,
      count(*) filter (where m.direcao='outbound' and m.momento >= l.o and m.momento < l.h)    as e_ontem,
      count(*) filter (where m.direcao='inbound'  and m.momento >= l.d7)                       as r_7,
      count(*) filter (where m.direcao='outbound' and m.momento >= l.d7)                       as e_7,
      count(*) filter (where m.direcao='inbound'  and m.momento >= l.d15)                      as r_15,
      count(*) filter (where m.direcao='outbound' and m.momento >= l.d15)                      as e_15,
      count(*) filter (where m.direcao='inbound'  and m.momento >= l.d30)                      as r_30,
      count(*) filter (where m.direcao='outbound' and m.momento >= l.d30)                      as e_30,
      count(*) filter (where m.direcao='inbound'  and m.momento >= l.d90)                      as r_90,
      count(*) filter (where m.direcao='outbound' and m.momento >= l.d90)                      as e_90,
      count(*) filter (where m.direcao='inbound')                                              as r_tudo,
      count(*) filter (where m.direcao='outbound')                                             as e_tudo
    from public.mensagens m cross join lim l
    -- ── LER PELO ÍNDICE, NÃO PELO DISCO ─────────────────────────────────────
    --
    -- Sempre verdadeiro, e é o ponto: com esta condição o Postgres escolhe o
    -- índice (direcao, momento), que tem 3,8 MB, em vez de varrer a tabela,
    -- que tem 55 MB. Medido isolado: 2.228 ms varrendo, 307 ms pelo índice.
    --
    -- Só as duas colunas contadas estão no índice, então ele não precisa
    -- voltar à tabela para nada.
    where m.momento > '-infinity'::timestamptz
  ),
  -- ── UMA passada em conversas, vinte e uma contas ──────────────────────────
  conv as (
    select
      count(*) filter (where coalesce(c.primeira_msg_at,c.criado_em) >= l.h)                          as c_hoje,
      count(*) filter (where c.primeira_resp_at >= l.h)                                               as p_hoje,
      count(*) filter (where c.encerrada_em     >= l.h)                                               as f_hoje,
      count(*) filter (where coalesce(c.primeira_msg_at,c.criado_em) >= l.o
                         and coalesce(c.primeira_msg_at,c.criado_em) <  l.h)                          as c_ontem,
      count(*) filter (where c.primeira_resp_at >= l.o and c.primeira_resp_at < l.h)                  as p_ontem,
      count(*) filter (where c.encerrada_em     >= l.o and c.encerrada_em     < l.h)                  as f_ontem,
      count(*) filter (where coalesce(c.primeira_msg_at,c.criado_em) >= l.d7)                         as c_7,
      count(*) filter (where c.primeira_resp_at >= l.d7)                                              as p_7,
      count(*) filter (where c.encerrada_em     >= l.d7)                                              as f_7,
      count(*) filter (where coalesce(c.primeira_msg_at,c.criado_em) >= l.d15)                        as c_15,
      count(*) filter (where c.primeira_resp_at >= l.d15)                                             as p_15,
      count(*) filter (where c.encerrada_em     >= l.d15)                                             as f_15,
      count(*) filter (where coalesce(c.primeira_msg_at,c.criado_em) >= l.d30)                        as c_30,
      count(*) filter (where c.primeira_resp_at >= l.d30)                                             as p_30,
      count(*) filter (where c.encerrada_em     >= l.d30)                                             as f_30,
      count(*) filter (where coalesce(c.primeira_msg_at,c.criado_em) >= l.d90)                        as c_90,
      count(*) filter (where c.primeira_resp_at >= l.d90)                                             as p_90,
      count(*) filter (where c.encerrada_em     >= l.d90)                                             as f_90,
      count(*) filter (where coalesce(c.primeira_msg_at,c.criado_em) is not null)                     as c_tudo,
      count(*) filter (where c.primeira_resp_at is not null)                                          as p_tudo,
      count(*) filter (where c.encerrada_em     is not null)                                          as f_tudo
    from public.conversas c cross join lim l
  )
  select jsonb_build_array(
    jsonb_build_object('id','0',    'rotulo','Hoje',    'recebidas',m.r_hoje, 'enviadas',m.e_hoje,
                       'chegaram',c.c_hoje, 'respondidas',c.p_hoje, 'encerradas',c.f_hoje),
    jsonb_build_object('id','ontem','rotulo','Ontem',   'recebidas',m.r_ontem,'enviadas',m.e_ontem,
                       'chegaram',c.c_ontem,'respondidas',c.p_ontem,'encerradas',c.f_ontem),
    jsonb_build_object('id','7',    'rotulo','7 dias',  'recebidas',m.r_7,    'enviadas',m.e_7,
                       'chegaram',c.c_7,    'respondidas',c.p_7,    'encerradas',c.f_7),
    jsonb_build_object('id','15',   'rotulo','15 dias', 'recebidas',m.r_15,   'enviadas',m.e_15,
                       'chegaram',c.c_15,   'respondidas',c.p_15,   'encerradas',c.f_15),
    jsonb_build_object('id','30',   'rotulo','30 dias', 'recebidas',m.r_30,   'enviadas',m.e_30,
                       'chegaram',c.c_30,   'respondidas',c.p_30,   'encerradas',c.f_30),
    jsonb_build_object('id','90',   'rotulo','90 dias', 'recebidas',m.r_90,   'enviadas',m.e_90,
                       'chegaram',c.c_90,   'respondidas',c.p_90,   'encerradas',c.f_90),
    jsonb_build_object('id','tudo', 'rotulo','Tudo',    'recebidas',m.r_tudo, 'enviadas',m.e_tudo,
                       'chegaram',c.c_tudo, 'respondidas',c.p_tudo, 'encerradas',c.f_tudo)
  )
  from msg m cross join conv c;
$function$
;

CREATE OR REPLACE FUNCTION public.supervisao_mover(p_conversas bigint[], p_para uuid, p_so_sem_resposta boolean)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_nome text;
  v_movidas integer;
  v_ficaram integer := 0;
begin
  if not public.perfil_supervisao() then
    raise exception 'Só a supervisão redistribui conversas.' using errcode = '42501';
  end if;
  if coalesce(array_length(p_conversas, 1), 0) = 0 then
    return jsonb_build_object('movidas', 0, 'ficaram', 0);
  end if;
  if p_para is not null then
    select nome into v_nome from atendentes where id = p_para;
    if v_nome is null then
      raise exception 'Essa pessoa não está na lista de atendentes.';
    end if;
  else
    select count(*) into v_ficaram
      from conversas c
     where c.id = any(p_conversas) and c.encerrada_em is null
       and c.atendente_id is not null and c.primeira_resp_at is not null;
  end if;

  with alvo as (
    select c.id, c.telefone, c.atendente_id as de, c.departamento_id
      from conversas c
     where c.id = any(p_conversas)
       and c.encerrada_em is null
       and c.atendente_id is distinct from p_para
       -- Para a fila, só o que nunca teve resposta (ver o cabeçalho).
       and (p_para is not null or c.primeira_resp_at is null)
       and (not coalesce(p_so_sem_resposta, false)
            or (c.tipo is distinct from 'disparo'
                and ((c.primeira_resp_at is null and c.primeira_msg_at is not null)
                     or c.ultima_direcao = 'inbound')))
     for update
  ),
  mudou as (
    update conversas c
       set atendente_id  = p_para,
           atribuido_em  = case when p_para is not null then now() end,
           atualizado_em = now()
      from alvo
     where c.id = alvo.id
    returning alvo.id, alvo.telefone, alvo.de, alvo.departamento_id
  ),
  log as (
    insert into atribuicoes (conversa_id, telefone, de_atendente, para_atendente,
                             de_departamento, para_departamento, motivo, regra, feita_por)
    select id, telefone, de, p_para, departamento_id, departamento_id, 'supervisao',
           case when p_para is null then 'para-a-fila' else 'para-pessoa' end, auth.uid()
      from mudou
    returning 1
  )
  select count(*) into v_movidas from log;

  return jsonb_build_object('movidas', v_movidas, 'ficaram', v_ficaram, 'para', v_nome);
end $function$
;

CREATE OR REPLACE FUNCTION public.supervisao_total(p_de timestamp with time zone DEFAULT NULL::timestamp with time zone, p_ate timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS bigint
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select count(*)
    from public.conversas c
   where (p_de is null
          or exists (select 1 from public.mensagens m
                      where m.conversa_id = c.id
                        and m.momento >= p_de
                        and (p_ate is null or m.momento < p_ate)));
$function$
;

CREATE OR REPLACE FUNCTION public.tag_alimenta_eixos()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_eixo     text;
  v_valor    text;
  v_conversa bigint;
begin
  v_conversa := coalesce(new.conversa_id, old.conversa_id);
  select t.eixo, t.valor into v_eixo, v_valor
    from public.tags t
   where t.id = coalesce(new.tag_id, old.tag_id);

  -- Etiqueta da equipe (sem eixo) não alimenta coluna nenhuma.
  if v_eixo is null then
    return coalesce(new, old);
  end if;

  if tg_op = 'INSERT' then
    if v_eixo = 'status' then
      -- A trava da 0033 continua: dois cliques rápidos em status diferentes
      -- corriam juntos e os dois ficavam. Aqui a segunda espera a primeira.
      perform pg_advisory_xact_lock(hashtext('status:' || v_conversa::text));
      delete from public.conversa_tags ct
       using public.tags t
       where ct.tag_id = t.id
         and ct.conversa_id = v_conversa
         and t.eixo = 'status'
         and ct.tag_id <> new.tag_id;
      update public.conversas
         set status_lead = v_valor, atualizado_em = now()
       where id = v_conversa;

    elsif v_eixo = 'perfil' then
      -- LISTA, e sem tocar no status: é esta linha que permite apoiador E
      -- multiplicador ao mesmo tempo.
      update public.conversas
         set perfis = (select array(select distinct unnest(perfis || array[v_valor]))),
             atualizado_em = now()
       where id = v_conversa;

    else
      update public.conversas
         set demandas = (select array(select distinct unnest(demandas || array[v_valor]))),
             atualizado_em = now()
       where id = v_conversa;
    end if;

  elsif tg_op = 'DELETE' then
    if v_eixo = 'status' then
      update public.conversas
         set status_lead = null, atualizado_em = now()
       where id = v_conversa and status_lead = v_valor;
    elsif v_eixo = 'perfil' then
      update public.conversas
         set perfis = array_remove(perfis, v_valor), atualizado_em = now()
       where id = v_conversa;
    else
      update public.conversas
         set demandas = array_remove(demandas, v_valor), atualizado_em = now()
       where id = v_conversa;
    end if;
  end if;

  return coalesce(new, old);
end $function$
;

CREATE OR REPLACE FUNCTION public.tag_do_whatsapp(p_nome text)
 RETURNS bigint
 LANGUAGE sql
 STABLE
AS $function$
  select id from public.tags
   where ativa
     and (public.chave_etiqueta(wa_label) = public.chave_etiqueta(p_nome)
       or public.chave_etiqueta(nome)     = public.chave_etiqueta(p_nome))
   order by (public.chave_etiqueta(wa_label) = public.chave_etiqueta(p_nome)) desc
   limit 1;
$function$
;

CREATE OR REPLACE FUNCTION public.trafego_funil(p_dias integer DEFAULT 30)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  with lim as (
    select (date_trunc('day', now() at time zone 'America/Bahia') - make_interval(days => greatest(p_dias, 1)))
             at time zone 'America/Bahia' as desde,
           date_trunc('day', now() at time zone 'America/Bahia') at time zone 'America/Bahia' as hoje
  ),
  base as (
    select coalesce(c.primeira_msg_at, c.criado_em) as em, c.primeira_resp_at, c.cadastrado_em
      from conversas c, lim
     where c.tipo = 'lead'
       and coalesce(c.primeira_msg_at, c.criado_em) >= lim.desde
  ),
  dias as (
    select (em at time zone 'America/Bahia')::date as dia,
           count(*)::int as chegaram,
           count(*) filter (where primeira_resp_at is not null)::int as respondidas,
           count(*) filter (where cadastrado_em is not null)::int as cadastros
      from base group by 1
  ),
  horas as (
    select extract(hour from (em at time zone 'America/Bahia'))::int as hora, count(*)::numeric as n
      from base, lim
     where em >= lim.hoje - interval '14 days' and em < lim.hoje
     group by 1
  )
  select case when public.perfil_equipe() then
    jsonb_build_object(
      'dias', coalesce((select jsonb_agg(jsonb_build_object('dia', dia, 'chegaram', chegaram,
                                                            'respondidas', respondidas, 'cadastros', cadastros)
                                         order by dia) from dias), '[]'::jsonb),
      -- fração ACUMULADA do dia até o fim de cada hora, 0..23
      'ritmo', coalesce((
        select jsonb_agg(round(acum / nullif(total, 0), 4) order by h)
          from (
            select g.h,
                   sum(coalesce(ho.n, 0)) over (order by g.h) as acum,
                   sum(coalesce(ho.n, 0)) over () as total
              from generate_series(0, 23) g(h)
              left join horas ho on ho.hora = g.h
          ) x), '[]'::jsonb)
    )
  else null end
$function$
;

CREATE OR REPLACE FUNCTION public.trafego_gravar(p jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_conta   text := p #>> '{conta,id}';
  v_nome    text := p #>> '{conta,nome}';
  v_since   date := (p ->> 'since')::date;
  v_until   date := (p ->> 'until')::date;
  v_quem    uuid := auth.uid();
  n_met int := 0; n_camp int := 0; n_conj int := 0; n_cri int := 0;
begin
  -- Quem pode: o cron (service_role), a conexão direta dos scripts (postgres) e
  -- a equipe pelo botão. `session_user` e não `current_user`: dentro de
  -- `security definer` o current_user vira o dono da função.
  if not (
    coalesce(auth.role(), '') = 'service_role'
    or session_user = 'postgres'
    or public.perfil_equipe()
  ) then
    raise exception 'Sem permissão para gravar tráfego.';
  end if;

  if v_conta is null then
    raise exception 'trafego_gravar: falta conta.id';
  end if;

  -- Métricas diárias do período
  if jsonb_typeof(p -> 'metricas') = 'array' and jsonb_array_length(p -> 'metricas') > 0 then
    delete from metricas_trafego
     where fonte = 'meta' and conta_id = v_conta
       and data between v_since and v_until;

    insert into metricas_trafego
      (data, campaign_id, campanha, alcance, impressoes, cliques, gasto, frequencia,
       resultados, tipo_resultado, objetivo, status, orcamento,
       fonte, criado_por, conta_id, conta_nome)
    select r.data, r.campaign_id, r.campanha, r.alcance, r.impressoes, r.cliques, r.gasto, r.frequencia,
           r.resultados, r.tipo_resultado, r.objetivo, r.status, r.orcamento,
           'meta', v_quem, v_conta, v_nome
      from jsonb_populate_recordset(null::metricas_trafego, p -> 'metricas') r;
    get diagnostics n_met = row_count;
  end if;

  -- Campanhas agregadas
  if jsonb_typeof(p -> 'campanhas') = 'array' and jsonb_array_length(p -> 'campanhas') > 0 then
    delete from campanhas_trafego where fonte = 'meta' and conta_id = v_conta;
    insert into campanhas_trafego
      (campaign_id, campanha, objetivo, status, orcamento, gasto, alcance, frequencia,
       impressoes, cliques, resultados, tipo_resultado, fonte, criado_por, conta_id, conta_nome)
    select r.campaign_id, r.campanha, r.objetivo, r.status, r.orcamento, r.gasto, r.alcance, r.frequencia,
           r.impressoes, r.cliques, r.resultados, r.tipo_resultado, 'meta', v_quem, v_conta, v_nome
      from jsonb_populate_recordset(null::campanhas_trafego, p -> 'campanhas') r;
    get diagnostics n_camp = row_count;
  end if;

  -- Conjuntos agregados
  if jsonb_typeof(p -> 'conjuntos') = 'array' and jsonb_array_length(p -> 'conjuntos') > 0 then
    delete from conjuntos_trafego where fonte = 'meta' and conta_id = v_conta;
    insert into conjuntos_trafego
      (adset_id, nome, campanha, status, otimizacao, orcamento, gasto, alcance,
       impressoes, cliques, resultados, tipo_resultado, fonte, criado_por, conta_id, conta_nome)
    select r.adset_id, r.nome, r.campanha, r.status, r.otimizacao, r.orcamento, r.gasto, r.alcance,
           r.impressoes, r.cliques, r.resultados, r.tipo_resultado, 'meta', v_quem, v_conta, v_nome
      from jsonb_populate_recordset(null::conjuntos_trafego, p -> 'conjuntos') r;
    get diagnostics n_conj = row_count;
  end if;

  -- Criativos agregados. A arte que já está no banco vale mais que null: se a
  -- busca da imagem falhar num sync, o criativo não pode perder a que já tinha.
  if jsonb_typeof(p -> 'criativos') = 'array' and jsonb_array_length(p -> 'criativos') > 0 then
    create temp table if not exists _arte_anterior (ad_id text primary key, url text) on commit drop;
    truncate _arte_anterior;
    insert into _arte_anterior
      select distinct on (ad_id) ad_id, thumbnail_url
        from criativos_trafego
       where fonte = 'meta' and conta_id = v_conta and thumbnail_url is not null;

    delete from criativos_trafego where fonte = 'meta' and conta_id = v_conta;
    insert into criativos_trafego
      (ad_id, ad_name, campanha, thumbnail_url, status, objetivo, gasto, impressoes,
       cliques, resultados, tipo_resultado, fonte, criado_por, conta_id, conta_nome)
    select r.ad_id, r.ad_name, r.campanha, coalesce(r.thumbnail_url, a.url), r.status, r.objetivo,
           r.gasto, r.impressoes, r.cliques, r.resultados, r.tipo_resultado,
           'meta', v_quem, v_conta, v_nome
      from jsonb_populate_recordset(null::criativos_trafego, p -> 'criativos') r
      left join _arte_anterior a on a.ad_id = r.ad_id;
    get diagnostics n_cri = row_count;
  end if;

  -- A conta. Status e saldo sempre; agregado e pixel só quando vieram.
  insert into trafego_contas (conta_id, conta_nome, status, saldo, moeda, ultima_sync, erro, erro_em)
  values (v_conta, v_nome, (p #>> '{conta,status}')::int, (p #>> '{conta,saldo}')::numeric,
          p #>> '{conta,moeda}', now(), null, null)
  on conflict (conta_id) do update
     set conta_nome = excluded.conta_nome,
         status     = coalesce(excluded.status, trafego_contas.status),
         saldo      = coalesce(excluded.saldo, trafego_contas.saldo),
         moeda      = coalesce(excluded.moeda, trafego_contas.moeda),
         ultima_sync = now(), erro = null, erro_em = null;

  if jsonb_typeof(p -> 'agregado') = 'object' then
    update trafego_contas
       set alcance    = (p #>> '{agregado,alcance}')::int,
           frequencia = (p #>> '{agregado,frequencia}')::numeric,
           impressoes = (p #>> '{agregado,impressoes}')::int,
           cliques    = (p #>> '{agregado,cliques}')::int,
           gasto      = (p #>> '{agregado,gasto}')::numeric,
           since = v_since, until = v_until
     where conta_id = v_conta;
  end if;

  if jsonb_typeof(p -> 'pixel') = 'object' then
    update trafego_contas
       set pixel_nome = p #>> '{pixel,nome}',
           pixel_ultimo = (p #>> '{pixel,ultimo}')::timestamptz
     where conta_id = v_conta;
  end if;

  -- O selo global que a tela antiga lê. Continua valendo até a tela nova ler
  -- `trafego_contas`, e passa a significar "o último sync de qualquer conta".
  update trafego_sync set ultima_sync = now() where id = 1;

  return jsonb_build_object('conta', v_conta, 'metricas', n_met, 'campanhas', n_camp,
                            'conjuntos', n_conj, 'criativos', n_cri);
end $function$
;

CREATE OR REPLACE FUNCTION public.trafego_registrar_erro(p_conta text, p_nome text, p_erro text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
begin
  if not (coalesce(auth.role(), '') = 'service_role' or session_user = 'postgres' or public.perfil_equipe()) then
    raise exception 'Sem permissão.';
  end if;
  insert into trafego_contas (conta_id, conta_nome, erro, erro_em)
  values (p_conta, p_nome, left(p_erro, 500), now())
  on conflict (conta_id) do update
     set erro = excluded.erro, erro_em = excluded.erro_em,
         conta_nome = coalesce(excluded.conta_nome, trafego_contas.conta_nome);
end $function$
;

CREATE OR REPLACE FUNCTION public.transferir_conversa(p_conversa bigint, p_departamento bigint, p_para_atendente uuid DEFAULT NULL::uuid, p_observacao text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_de_atendente    uuid;
  v_de_departamento bigint;
  v_telefone        text;
  v_nome_setor      text;
  v_nome_pessoa     text;
begin
  if not public.perfil_atendimento() then
    raise exception 'sem permissao para transferir';
  end if;

  select c.atendente_id, c.departamento_id, c.telefone
    into v_de_atendente, v_de_departamento, v_telefone
    from public.conversas c
   where c.id = p_conversa
   for update;

  if v_telefone is null then
    raise exception 'conversa % nao existe', p_conversa;
  end if;

  select d.nome into v_nome_setor
    from public.departamentos d
   where d.id = p_departamento and d.ativo;

  if v_nome_setor is null then
    raise exception 'departamento % nao existe ou esta desativado', p_departamento;
  end if;

  -- A PESSOA TEM DE SER DO SETOR PARA ONDE A CONVERSA ESTÁ INDO.
  --
  -- Sem esta conferência, a tela poderia mandar a conversa para o Jurídico e
  -- atribuir a alguém da Recepção. Ficaria certo em um campo e errado no outro,
  -- e nenhum relatório denunciaria.
  if p_para_atendente is not null then
    select a.nome into v_nome_pessoa
      from public.departamento_membros m
      join public.atendentes a on a.id = m.atendente_id
     where m.departamento_id = p_departamento
       and m.atendente_id = p_para_atendente;

    if v_nome_pessoa is null then
      raise exception 'esta pessoa nao faz parte do setor %', v_nome_setor;
    end if;
  end if;

  update public.conversas
     set departamento_id = p_departamento,
         atendente_id    = p_para_atendente,   -- null = volta para a fila
         atribuido_em    = case when p_para_atendente is not null then now() end,
         atualizado_em   = now()
   where id = p_conversa;

  insert into public.atribuicoes (
    conversa_id, telefone, de_atendente, para_atendente,
    de_departamento, para_departamento, motivo, regra, feita_por
  ) values (
    p_conversa, v_telefone, v_de_atendente, p_para_atendente,
    v_de_departamento, p_departamento, 'transferencia',
    coalesce(
      p_observacao,
      case when p_para_atendente is null then 'para-a-fila' else 'para-pessoa' end
    ),
    auth.uid()
  );

  return jsonb_build_object(
    'ok', true,
    'setor', v_nome_setor,
    'pessoa', v_nome_pessoa
  );
end $function$
;

CREATE OR REPLACE FUNCTION public.unaccent_simples(t text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  select translate(coalesce(t, ''),
    'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ',
    'aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')
$function$
;

CREATE OR REPLACE FUNCTION public.vincular_lideranca(p_codigo text, p_nome text)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare v_id uuid; v_auth uuid;
begin
  select id, auth_uid into v_id, v_auth from public.liderancas where lower(cod_acesso)=lower(p_codigo) limit 1;
  if v_id is null then return 'codigo-invalido'; end if;
  if v_auth is not null and v_auth <> auth.uid() then return 'ja-vinculada'; end if;
  update public.liderancas set auth_uid = auth.uid(), nome = coalesce(nullif(p_nome,''), nome) where id = v_id;
  update public.profiles set role='lideranca', status='ativo' where id = auth.uid();
  return 'ok';
end; $function$
;

CREATE OR REPLACE FUNCTION public.votos_por_bairro(p_municipio text DEFAULT 'Salvador'::text, p_eleicao integer DEFAULT 2022)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'municipio', p_municipio,
    'eleicao',   p_eleicao,
    'total_pelos_bairros', coalesce(
      (select sum(votos) from public.votos_bairro
        where municipio = p_municipio and eleicao = p_eleicao), 0),
    'total_do_municipio', coalesce(
      (select votos from public.votos_candidato
        where municipio = p_municipio and eleicao = p_eleicao), 0),
    'bairros', coalesce(
      (select jsonb_object_agg(bairro, votos)
         from public.votos_bairro
        where municipio = p_municipio and eleicao = p_eleicao), '{}'::jsonb)
  );
$function$
;

CREATE OR REPLACE FUNCTION public.votos_por_municipio(p_eleicao integer DEFAULT 2022)
 RETURNS jsonb
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select jsonb_build_object(
    'eleicao',    p_eleicao,
    'total',      coalesce((select sum(votos) from public.votos_candidato where eleicao = p_eleicao), 0),
    'municipios', coalesce((select count(*) from public.votos_candidato where eleicao = p_eleicao), 0),
    'por_municipio', coalesce(
      (select jsonb_object_agg(municipio, votos)
         from public.votos_candidato where eleicao = p_eleicao), '{}'::jsonb)
  );
$function$
;


-- ══════════════════════════════════════════════════════════════════════════
-- SEQUÊNCIAS
-- ══════════════════════════════════════════════════════════════════════════

create sequence if not exists public.atribuicoes_id_seq;

create sequence if not exists public.audios_id_seq;

create sequence if not exists public.base_mudancas;

create sequence if not exists public.candidato_votos_id_seq;

create sequence if not exists public.candidatos_dobradinha_id_seq;

create sequence if not exists public.conexao_eventos_id_seq;

create sequence if not exists public.conversas_id_seq;

create sequence if not exists public.departamento_turnos_id_seq;

create sequence if not exists public.departamentos_id_seq;

create sequence if not exists public.envios_material_id_seq;

create sequence if not exists public.etiquetas_pendentes_id_seq;

create sequence if not exists public.exportacoes_id_seq;

create sequence if not exists public.fluxo_passos_id_seq;

create sequence if not exists public.fluxo_saidas_id_seq;

create sequence if not exists public.fluxos_id_seq;

create sequence if not exists public.kit_itens_id_seq;

create sequence if not exists public.kits_id_seq;

create sequence if not exists public.link_leituras_id_seq;

create sequence if not exists public.link_lideres_id_seq;

create sequence if not exists public.links_id_seq;

create sequence if not exists public.mensagens_id_seq;

create sequence if not exists public.numeros_id_seq;

create sequence if not exists public.tags_id_seq;


-- ══════════════════════════════════════════════════════════════════════════
-- TABELAS
-- ══════════════════════════════════════════════════════════════════════════
--
-- Só colunas e valores padrão. Chaves e restrições vêm depois, para que a ordem
-- entre tabelas deixe de importar — uma chave estrangeira não pode apontar para
-- uma tabela que ainda não existe.

create table if not exists public.atendentes (
  id uuid not null,
  nome text not null,
  disponivel boolean default false not null,
  capacidade integer default 20 not null,
  demandas text[] default '{}'::text[] not null,
  criado_em timestamp with time zone default now() not null,
  atualizado_em timestamp with time zone default now() not null
);

create table if not exists public.atendimentos (
  id bigint not null,
  phone text not null,
  contact_name text,
  status_conversa text,
  department text,
  assigned_to text,
  unread_count integer default 0,
  total_messages integer default 0,
  last_message text,
  last_message_at timestamp with time zone,
  criado_em timestamp with time zone,
  atualizado_em timestamp with time zone,
  status_lead text,
  demandas text[] default '{}'::text[],
  municipio text,
  bairro text,
  origem text,
  primeira_msg_at timestamp with time zone,
  primeira_resp_at timestamp with time zone,
  ultima_direcao text,
  respondida_por text,
  mensagens_lidas integer default 0,
  sincronizado_em timestamp with time zone default now(),
  tipo text
);

create table if not exists public.atribuicoes (
  id bigint default nextval('public.atribuicoes_id_seq'::regclass) not null,
  conversa_id bigint not null,
  telefone text not null,
  de_atendente uuid,
  para_atendente uuid,
  motivo text not null,
  regra text,
  feita_por uuid,
  criado_em timestamp with time zone default now() not null,
  de_departamento bigint,
  para_departamento bigint
);

create table if not exists public.base_cache (
  id integer default 1 not null,
  atualizado_em timestamp with time zone,
  segundos numeric,
  versao bigint default 0 not null
);

create table if not exists public.bases_externas (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  categoria text default 'outra'::text not null,
  descricao text,
  arquivo text,
  situacao text default 'subindo'::text not null,
  linhas_arquivo integer default 0 not null,
  criada_por uuid,
  criada_por_email text,
  criada_em timestamp with time zone default now() not null,
  concluida_em timestamp with time zone
);

create table if not exists public.bases_externas_pessoas (
  id bigint generated always as identity not null,
  base_id uuid not null,
  linha integer,
  nome text,
  telefone text,
  municipio text,
  municipio_oficial text,
  local text default 'vazio'::text not null,
  bairro text,
  extras jsonb default '{}'::jsonb not null,
  fone text generated always as (fone_canonico(telefone)) stored
);

create table if not exists public.campanhas_trafego (
  id uuid default gen_random_uuid() not null,
  campaign_id text,
  campanha text,
  objetivo text,
  status text,
  orcamento numeric(12,2),
  gasto numeric(12,2) default 0,
  alcance integer default 0,
  frequencia numeric(6,2) default 0,
  impressoes integer default 0,
  cliques integer default 0,
  resultados integer default 0,
  tipo_resultado text,
  fonte text default 'meta'::text,
  criado_por uuid,
  created_at timestamp with time zone default now(),
  conta_id text,
  conta_nome text
);

create table if not exists public.candidato_votos (
  id bigint default nextval('public.candidato_votos_id_seq'::regclass) not null,
  candidato_id bigint not null,
  municipio text not null,
  votos integer default 0 not null,
  atualizado_em timestamp with time zone default now() not null,
  atualizado_por uuid
);

create table if not exists public.candidatos_dobradinha (
  id bigint default nextval('public.candidatos_dobradinha_id_seq'::regclass) not null,
  nome text not null,
  cargo text default 'estadual'::text not null,
  numero text,
  partido text,
  eleicao integer default 2022 not null,
  ativo boolean default true not null,
  observacoes text,
  criado_por uuid,
  criado_em timestamp with time zone default now() not null
);

create table if not exists public.conexao_eventos (
  id bigint default nextval('public.conexao_eventos_id_seq'::regclass) not null,
  numero_id bigint,
  instancia text not null,
  de text,
  para text not null,
  em timestamp with time zone default now() not null
);

create table if not exists public.conjuntos_trafego (
  id uuid default gen_random_uuid() not null,
  adset_id text,
  nome text,
  campanha text,
  status text,
  otimizacao text,
  orcamento numeric(12,2),
  gasto numeric(12,2) default 0,
  alcance integer default 0,
  impressoes integer default 0,
  cliques integer default 0,
  resultados integer default 0,
  tipo_resultado text,
  fonte text default 'meta'::text,
  criado_por uuid,
  created_at timestamp with time zone default now(),
  conta_id text,
  conta_nome text
);

create table if not exists public.conversa_tags (
  conversa_id bigint not null,
  tag_id bigint not null,
  marcada_por uuid,
  marcada_em timestamp with time zone default now() not null
);

create table if not exists public.conversas (
  id bigint default nextval('public.conversas_id_seq'::regclass) not null,
  telefone text not null,
  nome text,
  foto_url text,
  instancia text,
  tipo text default 'lead'::text not null,
  status_lead text,
  demandas text[] default '{}'::text[] not null,
  municipio text,
  bairro text,
  origem text,
  primeira_msg_at timestamp with time zone,
  primeira_resp_at timestamp with time zone,
  ultima_direcao text,
  atendente_id uuid,
  atribuido_em timestamp with time zone,
  encerrada_em timestamp with time zone,
  fluxo_estagio text,
  ultima_msg text,
  ultima_msg_at timestamp with time zone,
  total_mensagens integer default 0 not null,
  criado_em timestamp with time zone default now() not null,
  atualizado_em timestamp with time zone default now() not null,
  nome_sugerido text,
  municipio_sugerido text,
  bairro_sugerido text,
  indicado_por text,
  lideranca_id uuid,
  cadastrado_em timestamp with time zone,
  cadastrado_por uuid,
  departamento_id bigint,
  numero_id bigint,
  ultima_entrada_at timestamp with time zone,
  fluxo_passo integer default 0 not null,
  fluxo_em timestamp with time zone,
  fluxo_passo_id bigint,
  fluxo_execucoes integer default 0 not null,
  fluxo_tentativas integer default 0 not null,
  perfis text[] default '{}'::text[] not null
);

create table if not exists public.criativos_trafego (
  id uuid default gen_random_uuid() not null,
  ad_id text not null,
  ad_name text,
  campanha text,
  thumbnail_url text,
  status text,
  gasto numeric(12,2) default 0 not null,
  impressoes integer default 0 not null,
  cliques integer default 0 not null,
  resultados integer default 0 not null,
  tipo_resultado text,
  fonte text default 'meta'::text not null,
  criado_por uuid,
  created_at timestamp with time zone default now() not null,
  objetivo text,
  conta_id text,
  conta_nome text
);

create table if not exists public.ddd_municipio (
  ddd text not null,
  municipio text not null,
  chave text generated always as (chave_municipio(municipio)) stored not null
);

create table if not exists public.demandas (
  id uuid default gen_random_uuid() not null,
  municipe_id uuid,
  municipe_nome text,
  municipio text,
  titulo text not null,
  descricao text,
  categoria text default 'outros'::text not null,
  prioridade text default 'normal'::text not null,
  status text default 'aberta'::text not null,
  prazo date,
  resposta text,
  resolvida_em timestamp with time zone,
  criado_por uuid,
  created_at timestamp with time zone default now() not null,
  updated_at timestamp with time zone default now() not null,
  bairro text
);

create table if not exists public.departamento_membros (
  departamento_id bigint not null,
  atendente_id uuid not null,
  criado_em timestamp with time zone default now() not null
);

create table if not exists public.departamento_turnos (
  id bigint default nextval('public.departamento_turnos_id_seq'::regclass) not null,
  departamento_id bigint not null,
  dia smallint not null,
  abre time without time zone not null,
  fecha time without time zone not null
);

create table if not exists public.departamentos (
  id bigint default nextval('public.departamentos_id_seq'::regclass) not null,
  nome text not null,
  cor text default '#52535c'::text not null,
  descricao text,
  ativo boolean default true not null,
  ordem integer default 100 not null,
  criado_em timestamp with time zone default now() not null,
  padrao boolean default false not null,
  auto_atribuir boolean default true not null,
  sla_resposta_min integer default 60 not null,
  palavras_chave text[] default '{}'::text[] not null,
  fuso text default 'America/Bahia'::text not null
);

create table if not exists public.eleicao_candidatos (
  id bigint generated by default as identity not null,
  ano integer not null,
  turno smallint default 1 not null,
  uf text not null,
  cargo text not null,
  numero integer not null,
  sq_candidato text not null,
  nome_urna text not null,
  nome_completo text,
  partido_sigla text not null,
  partido_numero integer,
  coligacao text,
  situacao text,
  foto_url text,
  chave_busca text,
  atualizado_em timestamp with time zone default now() not null,
  sg_ue text not null,
  nm_ue text
);

create table if not exists public.eleicao_votos_detalhe (
  id bigint generated by default as identity not null,
  candidato_id bigint not null,
  ano integer not null,
  turno smallint default 1 not null,
  uf text not null,
  municipio text not null,
  zona integer not null,
  secao integer,
  local_votacao text,
  bairro text,
  votos integer not null,
  atualizado_em timestamp with time zone default now() not null,
  codigo_tse text,
  nr_local integer
);

create table if not exists public.eleicao_votos_municipio (
  id bigint generated by default as identity not null,
  candidato_id bigint not null,
  ano integer not null,
  turno smallint default 1 not null,
  uf text not null,
  municipio text not null,
  codigo_tse text,
  votos integer not null,
  atualizado_em timestamp with time zone default now() not null
);

create table if not exists public.eleicao_votos_zona (
  id bigint generated by default as identity not null,
  candidato_id bigint not null,
  codigo_tse text not null,
  municipio text not null,
  zona integer not null,
  votos integer not null
);

create table if not exists public.envios_material (
  id bigint default nextval('public.envios_material_id_seq'::regclass) not null,
  numero_id bigint,
  conversa_id bigint,
  kit_id bigint,
  material_id bigint,
  atendente_id uuid,
  em timestamp with time zone default now() not null
);

create table if not exists public.estados_br (
  nome text not null,
  uf text not null,
  chave text generated always as (chave_municipio(nome)) stored
);

create table if not exists public.etiquetas_pendentes (
  id bigint default nextval('public.etiquetas_pendentes_id_seq'::regclass) not null,
  telefone text not null,
  instancia text,
  label text not null,
  remover boolean default false not null,
  chegou_em timestamp with time zone default now() not null,
  aplicada_em timestamp with time zone,
  digitos text generated always as ("right"(so_digitos(telefone), 11)) stored
);

create table if not exists public.exportacoes (
  id bigint default nextval('public.exportacoes_id_seq'::regclass) not null,
  quem uuid,
  quem_email text,
  o_que text not null,
  filtros jsonb default '{}'::jsonb not null,
  linhas integer not null,
  criado_em timestamp with time zone default now() not null
);

create table if not exists public.fluxo_passos (
  id bigint default nextval('public.fluxo_passos_id_seq'::regclass) not null,
  fluxo_id bigint not null,
  ordem integer not null,
  estagio text not null,
  titulo text not null,
  mensagem text,
  criterio text,
  automatico boolean default false not null,
  espera_resposta boolean default true not null,
  guarda_em text,
  acoes jsonb default '{}'::jsonb not null,
  nao_entendi text,
  tentativas_max integer default 1 not null
);

create table if not exists public.fluxo_saidas (
  id bigint default nextval('public.fluxo_saidas_id_seq'::regclass) not null,
  passo_id bigint not null,
  ordem integer not null,
  quando jsonb not null,
  proximo_id bigint,
  rotulo text
);

create table if not exists public.fluxos (
  id bigint default nextval('public.fluxos_id_seq'::regclass) not null,
  nome text not null,
  descricao text,
  ativo boolean default false not null,
  criado_por uuid,
  criado_em timestamp with time zone default now() not null,
  modo text default 'rascunho'::text not null,
  telefones_teste text[] default '{}'::text[] not null,
  teto_execucoes integer default 30 not null,
  teto_seguidas integer default 4 not null,
  hora_inicio integer,
  hora_fim integer
);

create table if not exists public.kit_itens (
  id bigint default nextval('public.kit_itens_id_seq'::regclass) not null,
  kit_id bigint not null,
  material_id bigint not null,
  ordem integer default 100 not null
);

create table if not exists public.kits (
  id bigint default nextval('public.kits_id_seq'::regclass) not null,
  nome text not null,
  quando text,
  cor text default '#0525f7'::text not null,
  ordem integer default 100 not null,
  ativo boolean default true not null,
  vezes integer default 0 not null,
  ultimo_uso timestamp with time zone,
  criado_por uuid,
  criado_em timestamp with time zone default now() not null
);

create table if not exists public.liderancas (
  id uuid default gen_random_uuid() not null,
  nome text not null,
  municipio text,
  bairro text,
  telefone text,
  tipo text default 'lideranca'::text not null,
  parent_id uuid,
  link_code text,
  cod_acesso text,
  votos_comprometidos integer default 0,
  created_via text default 'manual'::text,
  auth_uid uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  telefone_digitos text,
  cadastrado_por uuid,
  observacoes text,
  mensagem_qr text
);

create table if not exists public.link_leituras (
  id bigint default nextval('public.link_leituras_id_seq'::regclass) not null,
  link_id bigint not null,
  em timestamp with time zone default now() not null,
  referencia text,
  lider_id bigint,
  impressao text,
  robo boolean default false not null
);

create table if not exists public.link_lideres (
  id bigint default nextval('public.link_lideres_id_seq'::regclass) not null,
  link_id bigint not null,
  nome text not null,
  codigo text not null,
  lideranca_id uuid,
  criado_em timestamp with time zone default now() not null
);

create table if not exists public.links (
  id bigint default nextval('public.links_id_seq'::regclass) not null,
  slug text not null,
  nome text not null,
  destino text,
  ativo boolean default true not null,
  criado_por uuid,
  criado_em timestamp with time zone default now() not null,
  atualizado_em timestamp with time zone default now() not null,
  arte text,
  categoria text
);

create table if not exists public.materiais (
  id bigint default nextval('public.audios_id_seq'::regclass) not null,
  titulo text not null,
  quando text,
  arquivo text,
  mime text,
  duracao_seg integer,
  bytes integer,
  ordem integer default 100 not null,
  ativo boolean default true not null,
  vezes integer default 0 not null,
  ultimo_uso timestamp with time zone,
  criado_por uuid,
  criado_em timestamp with time zone default now() not null,
  tipo text default 'audio'::text not null,
  texto text
);

create table if not exists public.mensagens (
  id bigint default nextval('public.mensagens_id_seq'::regclass) not null,
  conversa_id bigint not null,
  wa_id text,
  telefone text not null,
  direcao text not null,
  tipo text default 'texto'::text not null,
  texto text,
  midia_url text,
  midia_mime text,
  duracao_seg integer,
  enviada_por uuid,
  status text,
  momento timestamp with time zone not null,
  bruto jsonb,
  criado_em timestamp with time zone default now() not null,
  midia_arquivo text,
  midia_erro text,
  midia_previa text,
  texto_original text,
  editada_em timestamp with time zone,
  editada_por uuid,
  responde_wa_id text
);

create table if not exists public.meta_municipio (
  id bigint generated by default as identity not null,
  municipio text not null,
  mesorregiao text,
  votos_base integer default 0 not null,
  meta integer default 0 not null,
  eleicao integer default 2026 not null,
  criado_em timestamp with time zone default now() not null
);

create table if not exists public.metas_campanha (
  id uuid default gen_random_uuid() not null,
  campanha text not null,
  rotulo text,
  meta integer default 0 not null,
  criado_por uuid,
  created_at timestamp with time zone default now() not null
);

create table if not exists public.metricas_trafego (
  id uuid default gen_random_uuid() not null,
  data date not null,
  campanha text,
  alcance integer default 0 not null,
  impressoes integer default 0 not null,
  cliques integer default 0 not null,
  gasto numeric(12,2) default 0 not null,
  resultados integer default 0 not null,
  tipo_resultado text,
  fonte text default 'manual'::text not null,
  criado_por uuid,
  created_at timestamp with time zone default now() not null,
  objetivo text,
  status text,
  frequencia numeric(6,2) default 0,
  orcamento numeric(12,2),
  conta_id text,
  conta_nome text,
  campaign_id text
);

create table if not exists public.municipios_ba (
  nome text not null,
  chave text not null
);

create table if not exists public.municipios_br (
  nome text not null,
  uf text not null,
  chave text generated always as (chave_municipio(nome)) stored not null
);

create table if not exists public.numeros (
  id bigint default nextval('public.numeros_id_seq'::regclass) not null,
  apelido text not null,
  telefone text,
  instancia text not null,
  provedor text default 'evolution'::text not null,
  cor text default '#0525f7'::text not null,
  ativo boolean default true not null,
  ordem integer default 100 not null,
  departamento_id bigint,
  criado_em timestamp with time zone default now() not null,
  atendente_id uuid,
  conexao text default 'desconhecido'::text not null,
  conexao_em timestamp with time zone,
  caiu_em timestamp with time zone,
  materiais_por_hora integer,
  materiais_por_dia integer,
  motivo_queda text
);

create table if not exists public.profiles (
  id uuid not null,
  nome text,
  email text,
  role text default 'usuario'::text not null,
  status text default 'pendente'::text not null,
  created_at timestamp with time zone default now(),
  modulos text[]
);

create table if not exists public.redes_fotos (
  usuario text not null,
  dia date not null,
  seguidores integer,
  seguindo integer,
  posts integer
);

create table if not exists public.redes_perfis (
  usuario text not null,
  candidato text,
  ano integer,
  uf text,
  nome text not null,
  partido text,
  grupo text,
  conferido boolean default false not null,
  ig_id text,
  ultima_coleta timestamp with time zone,
  ultimo_erro text,
  criado_em timestamp with time zone default now() not null
);

create table if not exists public.redes_posts (
  id text not null,
  usuario text not null,
  publicado_em timestamp with time zone not null,
  tipo text,
  produto text,
  legenda text,
  curtidas integer,
  comentarios integer,
  link text,
  temas text[],
  cidades text[],
  atualizado_em timestamp with time zone default now() not null
);

create table if not exists public.registros_disparo (
  id uuid default gen_random_uuid() not null,
  data date not null,
  turno text default 'manha'::text not null,
  enviados integer default 0 not null,
  apoios integer default 0 not null,
  outras_devolutivas integer default 0 not null,
  restricao boolean default false not null,
  observacoes text,
  criado_por uuid,
  created_at timestamp with time zone default now()
);

create table if not exists public.tags (
  id bigint default nextval('public.tags_id_seq'::regclass) not null,
  nome text not null,
  cor text default '#5b6779'::text not null,
  descricao text,
  ativa boolean default true not null,
  ordem integer default 0 not null,
  criado_em timestamp with time zone default now() not null,
  eixo text,
  valor text,
  wa_label text
);

create table if not exists public.trafego_contas (
  conta_id text not null,
  conta_nome text,
  status integer,
  saldo numeric,
  moeda text,
  alcance integer,
  frequencia numeric,
  impressoes integer,
  cliques integer,
  gasto numeric,
  since date,
  until date,
  pixel_nome text,
  pixel_ultimo timestamp with time zone,
  ultima_sync timestamp with time zone,
  erro text,
  erro_em timestamp with time zone
);

create table if not exists public.trafego_sync (
  id integer default 1 not null,
  ultima_sync timestamp with time zone,
  since date,
  until date,
  alcance integer default 0,
  frequencia numeric(6,2) default 0,
  impressoes integer default 0,
  cliques integer default 0,
  gasto numeric(12,2) default 0,
  pixel_nome text,
  pixel_ultimo timestamp with time zone,
  atualizado_por uuid,
  conta_nome text,
  conta_status integer,
  conta_saldo numeric(12,2)
);

create table if not exists public.tse_candidatos (
  id bigint generated by default as identity not null,
  ano integer not null,
  cargo text not null,
  municipio text default 'Bahia (Geral)'::text not null,
  uf text default 'BA'::text not null,
  numero text not null,
  nome_urna text not null,
  nome_completo text,
  partido text not null,
  sigla_partido text not null,
  coligacao text,
  situacao text default 'Não eleito'::text not null,
  total_votos bigint default 0 not null,
  percentual numeric(6,2) default 0,
  foto_url text,
  atualizado_em timestamp with time zone default now() not null
);

create table if not exists public.tse_eleicoes (
  ano integer not null,
  descricao text not null,
  tipo text not null,
  data_pleito date,
  total_aptos bigint default 0
);

create table if not exists public.tse_projecoes_2026 (
  id bigint generated by default as identity not null,
  cargo text not null,
  uf text default 'BA'::text not null,
  quociente_estimado bigint not null,
  vagas_totais integer not null,
  partido_federacao text not null,
  votos_estimados bigint default 0 not null,
  cadeiras_provaveis integer default 0 not null,
  corte_partidario bigint default 0,
  analise_cenario text
);

create table if not exists public.tse_votos_municipio (
  id bigint generated by default as identity not null,
  ano integer not null,
  cargo text not null,
  municipio text not null,
  candidato_numero text not null,
  candidato_nome text not null,
  sigla_partido text not null,
  votos integer default 0 not null,
  total_aptos integer default 0,
  total_validos integer default 0,
  percentual_valido numeric(6,2) default 0
);

create table if not exists public.votos_bairro (
  id bigint generated by default as identity not null,
  municipio text not null,
  bairro text not null,
  votos integer default 0 not null,
  eleicao integer default 2022 not null,
  atualizado_em timestamp with time zone default now() not null
);

create table if not exists public.votos_candidato (
  id bigint generated by default as identity not null,
  municipio text not null,
  votos integer default 0 not null,
  eleicao integer default 2022 not null,
  atualizado_em timestamp with time zone default now() not null,
  atualizado_por uuid
);


-- ══════════════════════════════════════════════════════════════════════════
-- A QUEM CADA SEQUÊNCIA PERTENCE
-- ══════════════════════════════════════════════════════════════════════════

alter sequence public.atribuicoes_id_seq owned by public.atribuicoes.id;

alter sequence public.audios_id_seq owned by public.materiais.id;

alter sequence public.candidato_votos_id_seq owned by public.candidato_votos.id;

alter sequence public.candidatos_dobradinha_id_seq owned by public.candidatos_dobradinha.id;

alter sequence public.conexao_eventos_id_seq owned by public.conexao_eventos.id;

alter sequence public.conversas_id_seq owned by public.conversas.id;

alter sequence public.departamento_turnos_id_seq owned by public.departamento_turnos.id;

alter sequence public.departamentos_id_seq owned by public.departamentos.id;

alter sequence public.envios_material_id_seq owned by public.envios_material.id;

alter sequence public.etiquetas_pendentes_id_seq owned by public.etiquetas_pendentes.id;

alter sequence public.exportacoes_id_seq owned by public.exportacoes.id;

alter sequence public.fluxo_passos_id_seq owned by public.fluxo_passos.id;

alter sequence public.fluxo_saidas_id_seq owned by public.fluxo_saidas.id;

alter sequence public.fluxos_id_seq owned by public.fluxos.id;

alter sequence public.kit_itens_id_seq owned by public.kit_itens.id;

alter sequence public.kits_id_seq owned by public.kits.id;

alter sequence public.link_leituras_id_seq owned by public.link_leituras.id;

alter sequence public.link_lideres_id_seq owned by public.link_lideres.id;

alter sequence public.links_id_seq owned by public.links.id;

alter sequence public.mensagens_id_seq owned by public.mensagens.id;

alter sequence public.numeros_id_seq owned by public.numeros.id;

alter sequence public.tags_id_seq owned by public.tags.id;


-- ══════════════════════════════════════════════════════════════════════════
-- CHAVES E RESTRIÇÕES
-- ══════════════════════════════════════════════════════════════════════════
--
-- Primária, única e de verificação primeiro; estrangeira por último, quando
-- toda tabela já existe.

alter table public.atendentes
  add constraint atendentes_pkey PRIMARY KEY (id);

alter table public.atendimentos
  add constraint atendimentos_pkey PRIMARY KEY (id);

alter table public.atribuicoes
  add constraint atribuicoes_pkey PRIMARY KEY (id);

alter table public.base_cache
  add constraint base_cache_pkey PRIMARY KEY (id);

alter table public.bases_externas
  add constraint bases_externas_pkey PRIMARY KEY (id);

alter table public.bases_externas_pessoas
  add constraint bases_externas_pessoas_pkey PRIMARY KEY (id);

alter table public.campanhas_trafego
  add constraint campanhas_trafego_pkey PRIMARY KEY (id);

alter table public.candidato_votos
  add constraint candidato_votos_pkey PRIMARY KEY (id);

alter table public.candidatos_dobradinha
  add constraint candidatos_dobradinha_pkey PRIMARY KEY (id);

alter table public.conexao_eventos
  add constraint conexao_eventos_pkey PRIMARY KEY (id);

alter table public.conjuntos_trafego
  add constraint conjuntos_trafego_pkey PRIMARY KEY (id);

alter table public.conversa_tags
  add constraint conversa_tags_pkey PRIMARY KEY (conversa_id, tag_id);

alter table public.conversas
  add constraint conversas_pkey PRIMARY KEY (id);

alter table public.criativos_trafego
  add constraint criativos_trafego_pkey PRIMARY KEY (id);

alter table public.ddd_municipio
  add constraint ddd_municipio_pkey PRIMARY KEY (chave);

alter table public.demandas
  add constraint demandas_pkey PRIMARY KEY (id);

alter table public.departamento_membros
  add constraint departamento_membros_pkey PRIMARY KEY (departamento_id, atendente_id);

alter table public.departamento_turnos
  add constraint departamento_turnos_pkey PRIMARY KEY (id);

alter table public.departamentos
  add constraint departamentos_pkey PRIMARY KEY (id);

alter table public.eleicao_candidatos
  add constraint eleicao_candidatos_pkey PRIMARY KEY (id);

alter table public.eleicao_votos_detalhe
  add constraint eleicao_votos_detalhe_pkey PRIMARY KEY (id);

alter table public.eleicao_votos_municipio
  add constraint eleicao_votos_municipio_pkey PRIMARY KEY (id);

alter table public.eleicao_votos_zona
  add constraint eleicao_votos_zona_pkey PRIMARY KEY (id);

alter table public.envios_material
  add constraint envios_material_pkey PRIMARY KEY (id);

alter table public.estados_br
  add constraint estados_br_pkey PRIMARY KEY (uf);

alter table public.etiquetas_pendentes
  add constraint etiquetas_pendentes_pkey PRIMARY KEY (id);

alter table public.exportacoes
  add constraint exportacoes_pkey PRIMARY KEY (id);

alter table public.fluxo_passos
  add constraint fluxo_passos_pkey PRIMARY KEY (id);

alter table public.fluxo_saidas
  add constraint fluxo_saidas_pkey PRIMARY KEY (id);

alter table public.fluxos
  add constraint fluxos_pkey PRIMARY KEY (id);

alter table public.kit_itens
  add constraint kit_itens_pkey PRIMARY KEY (id);

alter table public.kits
  add constraint kits_pkey PRIMARY KEY (id);

alter table public.liderancas
  add constraint liderancas_pkey PRIMARY KEY (id);

alter table public.link_leituras
  add constraint link_leituras_pkey PRIMARY KEY (id);

alter table public.link_lideres
  add constraint link_lideres_pkey PRIMARY KEY (id);

alter table public.links
  add constraint links_pkey PRIMARY KEY (id);

alter table public.materiais
  add constraint audios_pkey PRIMARY KEY (id);

alter table public.mensagens
  add constraint mensagens_pkey PRIMARY KEY (id);

alter table public.meta_municipio
  add constraint meta_municipio_pkey PRIMARY KEY (id);

alter table public.metas_campanha
  add constraint metas_campanha_pkey PRIMARY KEY (id);

alter table public.metricas_trafego
  add constraint metricas_trafego_pkey PRIMARY KEY (id);

alter table public.municipios_ba
  add constraint municipios_ba_pkey PRIMARY KEY (nome);

alter table public.municipios_br
  add constraint municipios_br_pkey PRIMARY KEY (chave, uf);

alter table public.numeros
  add constraint numeros_pkey PRIMARY KEY (id);

alter table public.profiles
  add constraint profiles_pkey PRIMARY KEY (id);

alter table public.redes_fotos
  add constraint redes_fotos_pkey PRIMARY KEY (usuario, dia);

alter table public.redes_perfis
  add constraint redes_perfis_pkey PRIMARY KEY (usuario);

alter table public.redes_posts
  add constraint redes_posts_pkey PRIMARY KEY (id);

alter table public.registros_disparo
  add constraint registros_disparo_pkey PRIMARY KEY (id);

alter table public.tags
  add constraint tags_pkey PRIMARY KEY (id);

alter table public.trafego_contas
  add constraint trafego_contas_pkey PRIMARY KEY (conta_id);

alter table public.trafego_sync
  add constraint trafego_sync_pkey PRIMARY KEY (id);

alter table public.tse_candidatos
  add constraint tse_candidatos_pkey PRIMARY KEY (id);

alter table public.tse_eleicoes
  add constraint tse_eleicoes_pkey PRIMARY KEY (ano);

alter table public.tse_projecoes_2026
  add constraint tse_projecoes_2026_pkey PRIMARY KEY (id);

alter table public.tse_votos_municipio
  add constraint tse_votos_municipio_pkey PRIMARY KEY (id);

alter table public.votos_bairro
  add constraint votos_bairro_pkey PRIMARY KEY (id);

alter table public.votos_candidato
  add constraint votos_candidato_pkey PRIMARY KEY (id);

alter table public.campanhas_trafego
  add constraint campanhas_trafego_campaign_id_key UNIQUE (campaign_id);

alter table public.candidato_votos
  add constraint candidato_votos_candidato_id_municipio_key UNIQUE (candidato_id, municipio);

alter table public.conjuntos_trafego
  add constraint conjuntos_trafego_adset_id_key UNIQUE (adset_id);

alter table public.departamentos
  add constraint departamentos_nome_key UNIQUE (nome);

alter table public.eleicao_candidatos
  add constraint eleicao_candidatos_ano_turno_sq_key UNIQUE (ano, turno, sq_candidato);

alter table public.eleicao_votos_municipio
  add constraint eleicao_votos_municipio_candidato_id_codigo_tse_municipio_key UNIQUE (candidato_id, codigo_tse, municipio);

alter table public.eleicao_votos_zona
  add constraint eleicao_votos_zona_candidato_id_codigo_tse_zona_key UNIQUE (candidato_id, codigo_tse, zona);

alter table public.fluxo_passos
  add constraint fluxo_passos_fluxo_id_ordem_key UNIQUE (fluxo_id, ordem);

alter table public.fluxo_saidas
  add constraint fluxo_saidas_passo_id_ordem_key UNIQUE (passo_id, ordem);

alter table public.kit_itens
  add constraint kit_itens_kit_id_material_id_key UNIQUE (kit_id, material_id);

alter table public.liderancas
  add constraint liderancas_link_code_key UNIQUE (link_code);

alter table public.link_lideres
  add constraint link_lideres_link_id_codigo_key UNIQUE (link_id, codigo);

alter table public.links
  add constraint links_slug_key UNIQUE (slug);

alter table public.mensagens
  add constraint mensagens_wa_id_key UNIQUE (wa_id);

alter table public.meta_municipio
  add constraint meta_municipio_municipio_eleicao_key UNIQUE (municipio, eleicao);

alter table public.metas_campanha
  add constraint metas_campanha_campanha_key UNIQUE (campanha);

alter table public.municipios_ba
  add constraint municipios_ba_chave_key UNIQUE (chave);

alter table public.numeros
  add constraint numeros_instancia_key UNIQUE (instancia);

alter table public.tags
  add constraint tags_nome_key UNIQUE (nome);

alter table public.tse_votos_municipio
  add constraint tse_votos_municipio_ano_cargo_municipio_candidato_numero_key UNIQUE (ano, cargo, municipio, candidato_numero);

alter table public.votos_bairro
  add constraint votos_bairro_municipio_bairro_eleicao_key UNIQUE (municipio, bairro, eleicao);

alter table public.votos_candidato
  add constraint votos_candidato_municipio_eleicao_key UNIQUE (municipio, eleicao);

alter table public.atendentes
  add constraint atendentes_capacidade_check CHECK ((capacidade > 0));

alter table public.base_cache
  add constraint base_cache_id_check CHECK ((id = 1));

alter table public.bases_externas
  add constraint bases_externas_categoria_check CHECK ((categoria = ANY (ARRAY['mandato'::text, 'dobradinha'::text, 'parceiro'::text, 'outra'::text])));

alter table public.bases_externas
  add constraint bases_externas_situacao_check CHECK ((situacao = ANY (ARRAY['subindo'::text, 'pronta'::text])));

alter table public.bases_externas_pessoas
  add constraint bases_externas_pessoas_local_check CHECK ((local = ANY (ARRAY['vazio'::text, 'bahia'::text, 'outro_estado'::text, 'a_corrigir'::text])));

alter table public.bases_externas_pessoas
  add constraint bases_externas_pessoas_telefone_check CHECK ((telefone ~ '^[0-9]{10,11}$'::text));

alter table public.candidato_votos
  add constraint candidato_votos_votos_check CHECK ((votos >= 0));

alter table public.candidatos_dobradinha
  add constraint candidatos_dobradinha_cargo_check CHECK ((cargo = ANY (ARRAY['estadual'::text, 'federal'::text])));

alter table public.conversas
  add constraint conversas_tipo_check CHECK ((tipo = ANY (ARRAY['lead'::text, 'disparo'::text])));

alter table public.departamento_turnos
  add constraint departamento_turnos_dia_check CHECK (((dia >= 0) AND (dia <= 6)));

alter table public.departamento_turnos
  add constraint turno_valido CHECK ((fecha > abre));

alter table public.departamentos
  add constraint departamentos_sla_resposta_min_check CHECK (((sla_resposta_min >= 1) AND (sla_resposta_min <= 43200)));

alter table public.eleicao_candidatos
  add constraint eleicao_candidatos_ano_check CHECK ((ano >= 2000));

alter table public.eleicao_candidatos
  add constraint eleicao_candidatos_turno_check CHECK ((turno = ANY (ARRAY[1, 2])));

alter table public.eleicao_votos_detalhe
  add constraint eleicao_votos_detalhe_votos_check CHECK ((votos >= 0));

alter table public.eleicao_votos_municipio
  add constraint eleicao_votos_municipio_votos_check CHECK ((votos >= 0));

alter table public.eleicao_votos_zona
  add constraint eleicao_votos_zona_votos_check CHECK ((votos >= 0));

alter table public.fluxo_passos
  add constraint fluxo_passos_guarda_em_check CHECK ((guarda_em = ANY (ARRAY['nome'::text, 'municipio'::text, 'bairro'::text])));

alter table public.fluxos
  add constraint fluxos_hora_fim_check CHECK (((hora_fim >= 0) AND (hora_fim <= 23)));

alter table public.fluxos
  add constraint fluxos_hora_inicio_check CHECK (((hora_inicio >= 0) AND (hora_inicio <= 23)));

alter table public.fluxos
  add constraint fluxos_modo_check CHECK ((modo = ANY (ARRAY['rascunho'::text, 'no-ar'::text])));

alter table public.fluxos
  add constraint fluxos_teto_execucoes_check CHECK (((teto_execucoes >= 1) AND (teto_execucoes <= 200)));

alter table public.fluxos
  add constraint fluxos_teto_seguidas_check CHECK (((teto_seguidas >= 1) AND (teto_seguidas <= 10)));

alter table public.link_lideres
  add constraint link_lideres_codigo_check CHECK ((codigo ~ '^[a-z0-9-]{2,30}$'::text));

alter table public.links
  add constraint links_slug_check CHECK ((slug ~ '^[a-z0-9-]{2,40}$'::text));

alter table public.materiais
  add constraint materiais_tem_conteudo CHECK ((((tipo = 'texto'::text) AND (texto IS NOT NULL) AND (length(TRIM(BOTH FROM texto)) > 0)) OR ((tipo <> 'texto'::text) AND (arquivo IS NOT NULL))));

alter table public.materiais
  add constraint materiais_tipo_check CHECK ((tipo = ANY (ARRAY['audio'::text, 'imagem'::text, 'video'::text, 'documento'::text, 'texto'::text])));

alter table public.mensagens
  add constraint mensagens_direcao_check CHECK ((direcao = ANY (ARRAY['inbound'::text, 'outbound'::text])));

alter table public.meta_municipio
  add constraint meta_municipio_meta_check CHECK ((meta >= 0));

alter table public.numeros
  add constraint numeros_provedor_check CHECK ((provedor = ANY (ARRAY['evolution'::text, 'meta'::text])));

alter table public.profiles
  add constraint profiles_modulos_validos CHECK (((modulos IS NULL) OR (modulos <@ ARRAY['dashboard'::text, 'atendimento'::text, 'trafego'::text, 'base'::text, 'estrategia'::text, 'liderancas'::text, 'gabinete'::text])));

alter table public.profiles
  add constraint profiles_role_conhecido CHECK (((role IS NULL) OR (role = ANY (ARRAY['admin'::text, 'usuario'::text, 'supervisor'::text, 'atendente'::text, 'lideranca'::text]))));

alter table public.redes_perfis
  add constraint redes_perfis_usuario_check CHECK (((usuario = lower(usuario)) AND (usuario !~ '^@'::text)));

alter table public.registros_disparo
  add constraint registros_disparo_apoios_check CHECK ((apoios >= 0));

alter table public.registros_disparo
  add constraint registros_disparo_enviados_check CHECK ((enviados >= 0));

alter table public.registros_disparo
  add constraint registros_disparo_outras_devolutivas_check CHECK ((outras_devolutivas >= 0));

alter table public.tags
  add constraint tags_eixo_check CHECK ((eixo = ANY (ARRAY['status'::text, 'demanda'::text, 'perfil'::text])));

alter table public.tse_candidatos
  add constraint tse_candidatos_total_votos_check CHECK ((total_votos >= 0));

alter table public.tse_eleicoes
  add constraint tse_eleicoes_tipo_check CHECK ((tipo = ANY (ARRAY['geral'::text, 'municipal'::text])));

alter table public.tse_votos_municipio
  add constraint tse_votos_municipio_votos_check CHECK ((votos >= 0));

alter table public.votos_bairro
  add constraint votos_bairro_votos_check CHECK ((votos >= 0));

alter table public.votos_candidato
  add constraint votos_candidato_votos_check CHECK ((votos >= 0));

alter table public.atendentes
  add constraint atendentes_id_fkey FOREIGN KEY (id) REFERENCES profiles(id) ON DELETE CASCADE;

alter table public.atribuicoes
  add constraint atribuicoes_conversa_id_fkey FOREIGN KEY (conversa_id) REFERENCES conversas(id) ON DELETE CASCADE;

alter table public.atribuicoes
  add constraint atribuicoes_de_atendente_fkey FOREIGN KEY (de_atendente) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.atribuicoes
  add constraint atribuicoes_de_departamento_fkey FOREIGN KEY (de_departamento) REFERENCES departamentos(id) ON DELETE SET NULL;

alter table public.atribuicoes
  add constraint atribuicoes_feita_por_fkey FOREIGN KEY (feita_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.atribuicoes
  add constraint atribuicoes_para_atendente_fkey FOREIGN KEY (para_atendente) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.atribuicoes
  add constraint atribuicoes_para_departamento_fkey FOREIGN KEY (para_departamento) REFERENCES departamentos(id) ON DELETE SET NULL;

alter table public.bases_externas
  add constraint bases_externas_criada_por_fkey FOREIGN KEY (criada_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.bases_externas_pessoas
  add constraint bases_externas_pessoas_base_id_fkey FOREIGN KEY (base_id) REFERENCES bases_externas(id) ON DELETE CASCADE;

alter table public.campanhas_trafego
  add constraint campanhas_trafego_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);

alter table public.candidato_votos
  add constraint candidato_votos_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.candidato_votos
  add constraint candidato_votos_candidato_id_fkey FOREIGN KEY (candidato_id) REFERENCES candidatos_dobradinha(id) ON DELETE CASCADE;

alter table public.candidatos_dobradinha
  add constraint candidatos_dobradinha_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.conexao_eventos
  add constraint conexao_eventos_numero_id_fkey FOREIGN KEY (numero_id) REFERENCES numeros(id) ON DELETE CASCADE;

alter table public.conjuntos_trafego
  add constraint conjuntos_trafego_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);

alter table public.conversa_tags
  add constraint conversa_tags_conversa_id_fkey FOREIGN KEY (conversa_id) REFERENCES conversas(id) ON DELETE CASCADE;

alter table public.conversa_tags
  add constraint conversa_tags_marcada_por_fkey FOREIGN KEY (marcada_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.conversa_tags
  add constraint conversa_tags_tag_id_fkey FOREIGN KEY (tag_id) REFERENCES tags(id) ON DELETE CASCADE;

alter table public.conversas
  add constraint conversas_atendente_id_fkey FOREIGN KEY (atendente_id) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.conversas
  add constraint conversas_cadastrado_por_fkey FOREIGN KEY (cadastrado_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.conversas
  add constraint conversas_departamento_id_fkey FOREIGN KEY (departamento_id) REFERENCES departamentos(id) ON DELETE SET NULL;

alter table public.conversas
  add constraint conversas_fluxo_passo_id_fkey FOREIGN KEY (fluxo_passo_id) REFERENCES fluxo_passos(id) ON DELETE SET NULL;

alter table public.conversas
  add constraint conversas_lideranca_id_fkey FOREIGN KEY (lideranca_id) REFERENCES liderancas(id) ON DELETE SET NULL;

alter table public.conversas
  add constraint conversas_numero_id_fkey FOREIGN KEY (numero_id) REFERENCES numeros(id) ON DELETE RESTRICT;

alter table public.criativos_trafego
  add constraint criativos_trafego_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);

alter table public.demandas
  add constraint demandas_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);

alter table public.demandas
  add constraint demandas_municipe_id_fkey FOREIGN KEY (municipe_id) REFERENCES liderancas(id) ON DELETE SET NULL;

alter table public.departamento_membros
  add constraint departamento_membros_atendente_id_fkey FOREIGN KEY (atendente_id) REFERENCES atendentes(id) ON DELETE CASCADE;

alter table public.departamento_membros
  add constraint departamento_membros_departamento_id_fkey FOREIGN KEY (departamento_id) REFERENCES departamentos(id) ON DELETE CASCADE;

alter table public.departamento_turnos
  add constraint departamento_turnos_departamento_id_fkey FOREIGN KEY (departamento_id) REFERENCES departamentos(id) ON DELETE CASCADE;

alter table public.eleicao_votos_detalhe
  add constraint eleicao_votos_detalhe_candidato_id_fkey FOREIGN KEY (candidato_id) REFERENCES eleicao_candidatos(id) ON DELETE CASCADE;

alter table public.eleicao_votos_municipio
  add constraint eleicao_votos_municipio_candidato_id_fkey FOREIGN KEY (candidato_id) REFERENCES eleicao_candidatos(id) ON DELETE CASCADE;

alter table public.eleicao_votos_zona
  add constraint eleicao_votos_zona_candidato_id_fkey FOREIGN KEY (candidato_id) REFERENCES eleicao_candidatos(id) ON DELETE CASCADE;

alter table public.envios_material
  add constraint envios_material_atendente_id_fkey FOREIGN KEY (atendente_id) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.envios_material
  add constraint envios_material_conversa_id_fkey FOREIGN KEY (conversa_id) REFERENCES conversas(id) ON DELETE SET NULL;

alter table public.envios_material
  add constraint envios_material_kit_id_fkey FOREIGN KEY (kit_id) REFERENCES kits(id) ON DELETE SET NULL;

alter table public.envios_material
  add constraint envios_material_material_id_fkey FOREIGN KEY (material_id) REFERENCES materiais(id) ON DELETE SET NULL;

alter table public.envios_material
  add constraint envios_material_numero_id_fkey FOREIGN KEY (numero_id) REFERENCES numeros(id) ON DELETE SET NULL;

alter table public.exportacoes
  add constraint exportacoes_quem_fkey FOREIGN KEY (quem) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.fluxo_passos
  add constraint fluxo_passos_fluxo_id_fkey FOREIGN KEY (fluxo_id) REFERENCES fluxos(id) ON DELETE CASCADE;

alter table public.fluxo_saidas
  add constraint fluxo_saidas_passo_id_fkey FOREIGN KEY (passo_id) REFERENCES fluxo_passos(id) ON DELETE CASCADE;

alter table public.fluxo_saidas
  add constraint fluxo_saidas_proximo_id_fkey FOREIGN KEY (proximo_id) REFERENCES fluxo_passos(id) ON DELETE SET NULL;

alter table public.fluxos
  add constraint fluxos_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.kit_itens
  add constraint kit_itens_kit_id_fkey FOREIGN KEY (kit_id) REFERENCES kits(id) ON DELETE CASCADE;

alter table public.kit_itens
  add constraint kit_itens_material_id_fkey FOREIGN KEY (material_id) REFERENCES materiais(id) ON DELETE CASCADE;

alter table public.kits
  add constraint kits_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.liderancas
  add constraint liderancas_cadastrado_por_fkey FOREIGN KEY (cadastrado_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.liderancas
  add constraint liderancas_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES liderancas(id) ON DELETE SET NULL;

alter table public.link_leituras
  add constraint link_leituras_lider_id_fkey FOREIGN KEY (lider_id) REFERENCES link_lideres(id) ON DELETE SET NULL;

alter table public.link_leituras
  add constraint link_leituras_link_id_fkey FOREIGN KEY (link_id) REFERENCES links(id) ON DELETE CASCADE;

alter table public.link_lideres
  add constraint link_lideres_lideranca_id_fkey FOREIGN KEY (lideranca_id) REFERENCES liderancas(id) ON DELETE SET NULL;

alter table public.link_lideres
  add constraint link_lideres_link_id_fkey FOREIGN KEY (link_id) REFERENCES links(id) ON DELETE CASCADE;

alter table public.links
  add constraint links_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.materiais
  add constraint audios_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.mensagens
  add constraint mensagens_conversa_id_fkey FOREIGN KEY (conversa_id) REFERENCES conversas(id) ON DELETE CASCADE;

alter table public.mensagens
  add constraint mensagens_editada_por_fkey FOREIGN KEY (editada_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.mensagens
  add constraint mensagens_enviada_por_fkey FOREIGN KEY (enviada_por) REFERENCES profiles(id) ON DELETE SET NULL;

alter table public.metas_campanha
  add constraint metas_campanha_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);

alter table public.metricas_trafego
  add constraint metricas_trafego_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);

alter table public.numeros
  add constraint numeros_atendente_id_fkey FOREIGN KEY (atendente_id) REFERENCES atendentes(id) ON DELETE SET NULL;

alter table public.numeros
  add constraint numeros_departamento_id_fkey FOREIGN KEY (departamento_id) REFERENCES departamentos(id) ON DELETE SET NULL;

alter table public.profiles
  add constraint profiles_id_fkey FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE;

alter table public.redes_fotos
  add constraint redes_fotos_usuario_fkey FOREIGN KEY (usuario) REFERENCES redes_perfis(usuario) ON DELETE CASCADE;

alter table public.redes_posts
  add constraint redes_posts_usuario_fkey FOREIGN KEY (usuario) REFERENCES redes_perfis(usuario) ON DELETE CASCADE;

alter table public.registros_disparo
  add constraint registros_disparo_criado_por_fkey FOREIGN KEY (criado_por) REFERENCES auth.users(id);

alter table public.trafego_sync
  add constraint trafego_sync_atualizado_por_fkey FOREIGN KEY (atualizado_por) REFERENCES auth.users(id);

alter table public.tse_candidatos
  add constraint tse_candidatos_ano_fkey FOREIGN KEY (ano) REFERENCES tse_eleicoes(ano);

alter table public.tse_votos_municipio
  add constraint tse_votos_municipio_ano_fkey FOREIGN KEY (ano) REFERENCES tse_eleicoes(ano);


-- ══════════════════════════════════════════════════════════════════════════
-- VIEWS
-- ══════════════════════════════════════════════════════════════════════════
--
-- Em ordem de dependência: `conversas_creditadas` lê `trabalho_conversa`.
-- `security_invoker` vem junto quando existe — sem ele a view roda com os
-- direitos do dono e vira porta dos fundos para a RLS.

create or replace view public.base_pessoas as
 WITH fichas AS (
         SELECT l.id,
            l.nome,
            l.municipio,
            l.bairro,
            l.telefone,
            l.tipo,
            l.parent_id,
            l.link_code,
            l.cod_acesso,
            l.votos_comprometidos,
            l.created_via,
            l.auth_uid,
            l.created_at,
            l.updated_at,
            l.telefone_digitos,
            l.cadastrado_por,
            l.observacoes,
            l.mensagem_qr,
            "right"(l.telefone_digitos, 11) AS tel,
            local_do_municipio(l.municipio) AS local
           FROM liderancas l
          WHERE COALESCE(l.telefone_digitos, ''::text) <> ''::text
        )
 SELECT DISTINCT ON (tel) tel,
    id,
    NULLIF(btrim(nome), ''::text) AS nome,
    NULLIF(btrim(municipio), ''::text) AS municipio,
    NULLIF(btrim(bairro), ''::text) AS bairro,
    NULLIF(btrim(created_via), ''::text) AS origem,
    created_at,
    tipo,
    local
   FROM fichas
  ORDER BY tel, (
        CASE local
            WHEN 'bahia'::text THEN 0
            WHEN 'outro_estado'::text THEN 1
            WHEN 'a_corrigir'::text THEN 2
            ELSE 3
        END), (NULLIF(btrim(nome), ''::text) IS NOT NULL) DESC;

create materialized view if not exists public.base_pessoas_mv as
SELECT tel,
    id,
    nome,
    municipio,
    bairro,
    origem,
    created_at,
    tipo,
    local
   FROM base_pessoas;

create or replace view public.carga_atendentes
with (security_invoker=on) as
 SELECT a.id,
    a.nome,
    a.disponivel,
    a.capacidade,
    a.demandas,
    count(c.id) FILTER (WHERE c.encerrada_em IS NULL) AS abertas,
    count(c.id) FILTER (WHERE c.encerrada_em IS NULL AND c.ultima_direcao = 'inbound'::text) AS esperando,
    GREATEST(a.capacidade - count(c.id) FILTER (WHERE c.encerrada_em IS NULL), 0::bigint) AS vagas
   FROM atendentes a
     LEFT JOIN conversas c ON c.atendente_id = a.id
  GROUP BY a.id, a.nome, a.disponivel, a.capacidade, a.demandas;

create materialized view if not exists public.conversas_por_telefone_mv as
SELECT "right"(so_digitos(telefone), 11) AS tel,
    (array_agg(municipio_sugerido ORDER BY ultima_msg_at DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(municipio_sugerido), ''::text) IS NOT NULL))[1] AS cidade_citada,
    (array_agg(NULLIF(btrim(nome), ''::text) ORDER BY ultima_msg_at DESC NULLS LAST) FILTER (WHERE NULLIF(btrim(nome), ''::text) IS NOT NULL))[1] AS nome_wa,
    max(ultima_msg_at) AS ultima
   FROM conversas c
  WHERE length(so_digitos(telefone)) >= 10 AND length(so_digitos(telefone)) <= 13
  GROUP BY ("right"(so_digitos(telefone), 11));

create or replace view public.departamentos_painel
with (security_invoker=on) as
 SELECT d.id,
    d.nome,
    d.cor,
    d.descricao,
    d.ativo,
    d.ordem,
    d.padrao,
    d.auto_atribuir,
    d.sla_resposta_min,
    d.palavras_chave,
    d.fuso,
    departamento_aberto(d.id) AS aberto_agora,
    count(DISTINCT m.atendente_id) AS membros,
    ( SELECT count(*) AS count
           FROM conversas c
          WHERE c.departamento_id = d.id AND c.encerrada_em IS NULL) AS abertas,
    ( SELECT count(*) AS count
           FROM conversas c
          WHERE c.departamento_id = d.id AND c.encerrada_em IS NULL AND c.atendente_id IS NULL) AS aguardando,
    ( SELECT count(*) AS count
           FROM conversas c
          WHERE c.departamento_id = d.id AND c.encerrada_em IS NULL AND c.primeira_resp_at IS NULL AND c.primeira_msg_at IS NOT NULL AND c.primeira_msg_at < (now() - make_interval(mins => d.sla_resposta_min))) AS fora_do_sla,
    ( SELECT count(*) AS count
           FROM departamento_turnos t
          WHERE t.departamento_id = d.id) AS turnos
   FROM departamentos d
     LEFT JOIN departamento_membros m ON m.departamento_id = d.id
  GROUP BY d.id, d.nome, d.cor, d.descricao, d.ativo, d.ordem, d.padrao, d.auto_atribuir, d.sla_resposta_min, d.palavras_chave, d.fuso;

create materialized view if not exists public.eleicao_cobertura_mv as
WITH c AS (
         SELECT eleicao_candidatos.ano,
            eleicao_candidatos.uf,
            count(*) AS candidaturas
           FROM eleicao_candidatos
          GROUP BY eleicao_candidatos.ano, eleicao_candidatos.uf
        ), m AS (
         SELECT eleicao_votos_municipio.ano,
            eleicao_votos_municipio.uf,
            count(DISTINCT eleicao_votos_municipio.municipio) AS municipios
           FROM eleicao_votos_municipio
          GROUP BY eleicao_votos_municipio.ano, eleicao_votos_municipio.uf
        )
 SELECT c.ano,
    c.uf,
    c.candidaturas,
    COALESCE(m.municipios, 0::bigint) AS municipios
   FROM c
     LEFT JOIN m USING (ano, uf);

create or replace view public.kits_prontos
with (security_invoker=on) as
 SELECT k.id,
    k.nome,
    k.quando,
    k.cor,
    k.ordem,
    k.ativo,
    k.vezes,
    count(i.id) AS itens,
    count(i.id) FILTER (WHERE m.tipo = 'audio'::text) AS audios,
    count(i.id) FILTER (WHERE m.tipo = 'imagem'::text) AS imagens,
    count(i.id) > 0 AS pronto
   FROM kits k
     LEFT JOIN kit_itens i ON i.kit_id = k.id
     LEFT JOIN materiais m ON m.id = i.material_id AND m.ativo
  GROUP BY k.id;

create or replace view public.membros_por_setor
with (security_invoker=on) as
 SELECT m.departamento_id,
    a.id AS atendente_id,
    a.nome,
    ( SELECT count(*) AS count
           FROM conversas c
          WHERE c.atendente_id = a.id AND c.encerrada_em IS NULL) AS abertas
   FROM departamento_membros m
     JOIN atendentes a ON a.id = m.atendente_id;

create or replace view public.numeros_painel
with (security_invoker=on) as
 SELECT n.id,
    n.apelido,
    n.telefone,
    n.instancia,
    n.provedor,
    n.cor,
    n.ativo,
    n.ordem,
    n.departamento_id,
    n.atendente_id,
    a.nome AS atendente,
    ( SELECT count(*) AS count
           FROM conversas c
          WHERE c.numero_id = n.id AND c.encerrada_em IS NULL) AS abertas,
    ( SELECT count(*) AS count
           FROM conversas c
          WHERE c.numero_id = n.id AND c.encerrada_em IS NULL AND c.atendente_id IS NULL) AS aguardando,
    ( SELECT count(*) AS count
           FROM conversas c
          WHERE c.numero_id = n.id AND c.primeira_msg_at > (now() - '24:00:00'::interval)) AS leads_24h,
    ( SELECT count(*) AS count
           FROM conversas c
          WHERE c.numero_id = n.id AND c.primeira_msg_at > date_trunc('day'::text, (now() AT TIME ZONE 'America/Bahia'::text))) AS leads_hoje,
    ( SELECT max(c.ultima_msg_at) AS max
           FROM conversas c
          WHERE c.numero_id = n.id) AS ultima_atividade
   FROM numeros n
     LEFT JOIN atendentes a ON a.id = n.atendente_id;

create or replace view public.trabalho_conversa
with (security_invoker=true) as
 SELECT conversa_id,
    quem,
    max(quando) AS quando
   FROM ( SELECT c.id AS conversa_id,
            c.cadastrado_por AS quem,
            c.cadastrado_em AS quando
           FROM conversas c
          WHERE c.cadastrado_por IS NOT NULL
        UNION ALL
         SELECT m.conversa_id,
            m.enviada_por,
            m.momento
           FROM mensagens m
          WHERE m.direcao = 'outbound'::text AND m.enviada_por IS NOT NULL
        UNION ALL
         SELECT ct.conversa_id,
            ct.marcada_por,
            ct.marcada_em
           FROM conversa_tags ct
          WHERE ct.marcada_por IS NOT NULL) toques
  GROUP BY conversa_id, quem;

create or replace view public.conversas_creditadas
with (security_invoker=true) as
 SELECT c.id,
    c.telefone,
    c.nome,
    c.foto_url,
    c.instancia,
    c.tipo,
    c.status_lead,
    c.demandas,
    c.municipio,
    c.bairro,
    c.origem,
    c.primeira_msg_at,
    c.primeira_resp_at,
    c.ultima_direcao,
    c.atendente_id,
    c.atribuido_em,
    c.encerrada_em,
    c.fluxo_estagio,
    c.ultima_msg,
    c.ultima_msg_at,
    c.total_mensagens,
    c.criado_em,
    c.atualizado_em,
    c.nome_sugerido,
    c.municipio_sugerido,
    c.bairro_sugerido,
    c.indicado_por,
    c.lideranca_id,
    c.cadastrado_em,
    c.cadastrado_por,
    c.departamento_id,
    c.numero_id,
    c.ultima_entrada_at,
    c.fluxo_passo,
    c.fluxo_em,
    t.quem AS creditada_a
   FROM conversas c
     JOIN trabalho_conversa t ON t.conversa_id = c.id;


-- ══════════════════════════════════════════════════════════════════════════
-- AS FUNÇÕES QUE FALAM EM TABELA
-- ══════════════════════════════════════════════════════════════════════════
--
-- Só podiam vir aqui: devolvem ou recebem o tipo de uma tabela — `setof
-- conversas` e parentes —, e isso o Postgres resolve na hora de criar.

CREATE OR REPLACE FUNCTION public.supervisao_lista(p_de timestamp with time zone DEFAULT NULL::timestamp with time zone, p_ate timestamp with time zone DEFAULT NULL::timestamp with time zone, p_limite integer DEFAULT 500, p_pulo integer DEFAULT 0)
 RETURNS SETOF conversas
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select c.*
    from public.conversas c
   where (p_de is null
          -- "TEVE MENSAGEM NO PERÍODO", e não "a última mensagem foi no
          -- período". A diferença é o trabalho que deu certo: a menina responde
          -- ontem às 18h, a pessoa responde de volta hoje às 9h, e a conversa
          -- sumia da janela "Ontem" justamente porque funcionou.
          or exists (select 1 from public.mensagens m
                      where m.conversa_id = c.id
                        and m.momento >= p_de
                        and (p_ate is null or m.momento < p_ate)))
   order by c.ultima_msg_at desc nulls last, c.id desc
   limit  greatest(p_limite, 1)
  offset greatest(coalesce(p_pulo, 0), 0);
$function$
;


-- ══════════════════════════════════════════════════════════════════════════
-- GATILHOS
-- ══════════════════════════════════════════════════════════════════════════

drop trigger if exists atendimentos_municipio_uma_grafia on public.atendimentos;
CREATE TRIGGER atendimentos_municipio_uma_grafia BEFORE INSERT OR UPDATE OF municipio ON public.atendimentos FOR EACH ROW EXECUTE FUNCTION municipio_na_grafia_oficial();

drop trigger if exists candidato_votos_municipio_oficial on public.candidato_votos;
CREATE TRIGGER candidato_votos_municipio_oficial BEFORE INSERT OR UPDATE ON public.candidato_votos FOR EACH ROW EXECUTE FUNCTION municipio_na_grafia_oficial();

drop trigger if exists candidato_votos_municipio_valido on public.candidato_votos;
CREATE TRIGGER candidato_votos_municipio_valido BEFORE INSERT OR UPDATE ON public.candidato_votos FOR EACH ROW EXECUTE FUNCTION municipio_da_votacao_existe();

drop trigger if exists tag_alimenta_eixos on public.conversa_tags;
CREATE TRIGGER tag_alimenta_eixos AFTER INSERT OR DELETE ON public.conversa_tags FOR EACH ROW EXECUTE FUNCTION tag_alimenta_eixos();

drop trigger if exists base_mudou_conversa on public.conversas;
CREATE TRIGGER base_mudou_conversa AFTER UPDATE ON public.conversas FOR EACH ROW WHEN (((old.telefone IS DISTINCT FROM new.telefone) OR (old.nome IS DISTINCT FROM new.nome) OR (old.municipio_sugerido IS DISTINCT FROM new.municipio_sugerido) OR (old.tipo IS DISTINCT FROM new.tipo))) EXECUTE FUNCTION base_marcar_mudanca();

drop trigger if exists base_mudou_conversa_nova on public.conversas;
CREATE TRIGGER base_mudou_conversa_nova AFTER INSERT ON public.conversas FOR EACH STATEMENT EXECUTE FUNCTION base_marcar_mudanca();

drop trigger if exists conversa_cai_no_padrao on public.conversas;
CREATE TRIGGER conversa_cai_no_padrao BEFORE INSERT ON public.conversas FOR EACH ROW EXECUTE FUNCTION conversa_cai_no_padrao();

drop trigger if exists conversa_municipio_limpo on public.conversas;
CREATE TRIGGER conversa_municipio_limpo BEFORE INSERT OR UPDATE OF municipio, municipio_sugerido ON public.conversas FOR EACH ROW EXECUTE FUNCTION municipio_normaliza_conversa();

drop trigger if exists conversa_nasce_com_dona on public.conversas;
CREATE TRIGGER conversa_nasce_com_dona BEFORE INSERT ON public.conversas FOR EACH ROW EXECUTE FUNCTION conversa_nasce_com_dona();

drop trigger if exists conversa_nasce_conhecida on public.conversas;
CREATE TRIGGER conversa_nasce_conhecida BEFORE INSERT ON public.conversas FOR EACH ROW EXECUTE FUNCTION conversa_nasce_conhecida();

drop trigger if exists conversas_municipio_uma_grafia on public.conversas;
CREATE TRIGGER conversas_municipio_uma_grafia BEFORE INSERT OR UPDATE OF municipio, municipio_sugerido ON public.conversas FOR EACH ROW EXECUTE FUNCTION conversa_municipio_na_grafia_oficial();

drop trigger if exists conversas_puxa_etiquetas on public.conversas;
CREATE TRIGGER conversas_puxa_etiquetas AFTER INSERT ON public.conversas FOR EACH ROW EXECUTE FUNCTION puxa_etiquetas_pendentes();

drop trigger if exists demandas_municipio_uma_grafia on public.demandas;
CREATE TRIGGER demandas_municipio_uma_grafia BEFORE INSERT OR UPDATE OF municipio ON public.demandas FOR EACH ROW EXECUTE FUNCTION municipio_na_grafia_oficial();

drop trigger if exists demandas_touch_trg on public.demandas;
CREATE TRIGGER demandas_touch_trg BEFORE UPDATE ON public.demandas FOR EACH ROW EXECUTE FUNCTION demandas_touch();

drop trigger if exists departamento_um_padrao on public.departamentos;
CREATE TRIGGER departamento_um_padrao BEFORE INSERT OR UPDATE OF padrao ON public.departamentos FOR EACH ROW EXECUTE FUNCTION departamento_um_padrao();

drop trigger if exists base_mudou on public.liderancas;
CREATE TRIGGER base_mudou AFTER INSERT OR DELETE OR UPDATE ON public.liderancas FOR EACH STATEMENT EXECUTE FUNCTION base_marcar_mudanca();

drop trigger if exists lideranca_municipio_limpo on public.liderancas;
CREATE TRIGGER lideranca_municipio_limpo BEFORE INSERT OR UPDATE OF municipio ON public.liderancas FOR EACH ROW EXECUTE FUNCTION municipio_normaliza();

drop trigger if exists liderancas_municipio_uma_grafia on public.liderancas;
CREATE TRIGGER liderancas_municipio_uma_grafia BEFORE INSERT OR UPDATE OF municipio ON public.liderancas FOR EACH ROW EXECUTE FUNCTION municipio_na_grafia_oficial();

drop trigger if exists liderancas_normaliza_telefone on public.liderancas;
CREATE TRIGGER liderancas_normaliza_telefone BEFORE INSERT OR UPDATE OF telefone ON public.liderancas FOR EACH ROW EXECUTE FUNCTION liderancas_normaliza_telefone();

drop trigger if exists conversa_marca_entrada on public.mensagens;
CREATE TRIGGER conversa_marca_entrada AFTER INSERT ON public.mensagens FOR EACH ROW EXECUTE FUNCTION conversa_marca_entrada();

drop trigger if exists fluxo_cala_quando_gente_fala on public.mensagens;
CREATE TRIGGER fluxo_cala_quando_gente_fala AFTER INSERT ON public.mensagens FOR EACH ROW EXECUTE FUNCTION fluxo_cala_quando_gente_fala();

drop trigger if exists mensagem_do_celular_tem_autor on public.mensagens;
CREATE TRIGGER mensagem_do_celular_tem_autor AFTER INSERT ON public.mensagens FOR EACH ROW WHEN (((new.direcao = 'outbound'::text) AND (new.enviada_por IS NULL) AND (new.bruto IS NOT NULL))) EXECUTE FUNCTION creditar_resposta_do_celular();

drop trigger if exists profiles_nasce_pendente on public.profiles;
CREATE TRIGGER profiles_nasce_pendente BEFORE INSERT ON public.profiles FOR EACH ROW EXECUTE FUNCTION profiles_nasce_pendente();

drop trigger if exists profiles_papel_arruma_o_resto on public.profiles;
CREATE TRIGGER profiles_papel_arruma_o_resto AFTER UPDATE OF role ON public.profiles FOR EACH ROW EXECUTE FUNCTION papel_arruma_o_resto();

drop trigger if exists profiles_trava_privilegio on public.profiles;
CREATE TRIGGER profiles_trava_privilegio BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION profiles_trava_privilegio();


-- ══════════════════════════════════════════════════════════════════════════
-- GATILHOS EM OUTROS SCHEMAS
-- ══════════════════════════════════════════════════════════════════════════
--
-- `on_auth_user_created` é o que cria o perfil de quem se cadastra. Ele mora em
-- `auth.users`, então um dump só de `public` o deixa para trás — e a instalação
-- sobe inteira com o login quebrado, sem nada na tela dizer o porquê.

drop trigger if exists on_auth_user_created on auth.users;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION handle_new_user();


-- ══════════════════════════════════════════════════════════════════════════
-- ÍNDICES
-- ══════════════════════════════════════════════════════════════════════════
--
-- Os de chave primária e única não entram: já vieram com as restrições acima, e
-- recriá-los daria erro de nome repetido.

CREATE INDEX atendentes_disponivel ON public.atendentes USING btree (disponivel) WHERE disponivel;

CREATE INDEX atendimentos_atualizado_em ON public.atendimentos USING btree (atualizado_em DESC);

CREATE INDEX atendimentos_criado_em ON public.atendimentos USING btree (criado_em DESC);

CREATE INDEX atendimentos_municipio ON public.atendimentos USING btree (municipio);

CREATE INDEX atendimentos_sem_resposta ON public.atendimentos USING btree (primeira_msg_at) WHERE ((primeira_resp_at IS NULL) AND (tipo = 'lead'::text));

CREATE INDEX atendimentos_status_lead ON public.atendimentos USING btree (status_lead);

CREATE INDEX atendimentos_tipo ON public.atendimentos USING btree (tipo);

CREATE INDEX atribuicoes_conversa ON public.atribuicoes USING btree (conversa_id, criado_em DESC);

CREATE INDEX atribuicoes_para ON public.atribuicoes USING btree (para_atendente, criado_em DESC);

CREATE INDEX atribuicoes_telefone ON public.atribuicoes USING btree (telefone, criado_em DESC);

CREATE INDEX base_pessoas_mv_local ON public.base_pessoas_mv USING btree (local);

CREATE UNIQUE INDEX base_pessoas_mv_tel ON public.base_pessoas_mv USING btree (tel);

CREATE UNIQUE INDEX bases_externas_nome_key ON public.bases_externas USING btree (lower(btrim(nome)));

CREATE INDEX bases_externas_pessoas_base_idx ON public.bases_externas_pessoas USING btree (base_id, local);

CREATE INDEX bases_externas_pessoas_fone ON public.bases_externas_pessoas USING btree (fone) WHERE (fone <> ''::text);

CREATE UNIQUE INDEX bases_externas_pessoas_tel_key ON public.bases_externas_pessoas USING btree (base_id, telefone) WHERE (telefone IS NOT NULL);

CREATE INDEX candidato_votos_por_candidato ON public.candidato_votos USING btree (candidato_id);

CREATE INDEX conexao_eventos_por_instancia ON public.conexao_eventos USING btree (instancia, em DESC);

CREATE INDEX conversa_tags_por_quem_marcou ON public.conversa_tags USING btree (marcada_por, conversa_id) WHERE (marcada_por IS NOT NULL);

CREATE INDEX conversa_tags_tag ON public.conversa_tags USING btree (tag_id);

CREATE INDEX conversas_a_cadastrar ON public.conversas USING btree (ultima_msg_at DESC) WHERE (cadastrado_em IS NULL);

CREATE INDEX conversas_atendente ON public.conversas USING btree (atendente_id);

CREATE INDEX conversas_carga ON public.conversas USING btree (atendente_id) WHERE (encerrada_em IS NULL);

CREATE INDEX conversas_fone_canonico ON public.conversas USING btree (fone_canonico(telefone)) WHERE ((telefone IS NOT NULL) AND (telefone !~~ 'lid.%'::text));

CREATE INDEX conversas_id_atendente ON public.conversas USING btree (id, atendente_id);

CREATE INDEX conversas_minhas ON public.conversas USING btree (atendente_id, ultima_msg_at DESC) WHERE (encerrada_em IS NULL);

CREATE INDEX conversas_municipio ON public.conversas USING btree (municipio);

CREATE INDEX conversas_orfas ON public.conversas USING btree (primeira_msg_at) WHERE ((atendente_id IS NULL) AND (encerrada_em IS NULL));

CREATE INDEX conversas_perfis ON public.conversas USING gin (perfis);

CREATE INDEX conversas_por_atendente ON public.conversas USING btree (atendente_id, ultima_msg_at DESC);

CREATE INDEX conversas_por_cadastrador ON public.conversas USING btree (cadastrado_por) WHERE (cadastrado_por IS NOT NULL);

CREATE INDEX conversas_por_chegada ON public.conversas USING btree (COALESCE(primeira_msg_at, criado_em) DESC);

CREATE INDEX conversas_por_departamento ON public.conversas USING btree (departamento_id) WHERE (encerrada_em IS NULL);

CREATE INDEX conversas_por_encerramento ON public.conversas USING btree (encerrada_em DESC) WHERE (encerrada_em IS NOT NULL);

CREATE INDEX conversas_por_entrada ON public.conversas USING btree (tipo, primeira_msg_at DESC);

CREATE INDEX conversas_por_numero ON public.conversas USING btree (numero_id, ultima_msg_at DESC) WHERE (encerrada_em IS NULL);

CREATE INDEX conversas_por_origem ON public.conversas USING btree (origem) WHERE (origem IS NOT NULL);

CREATE INDEX conversas_por_primeira_resposta ON public.conversas USING btree (primeira_resp_at DESC) WHERE (primeira_resp_at IS NOT NULL);

CREATE INDEX conversas_por_telefone ON public.conversas USING btree (telefone);

CREATE INDEX conversas_recentes ON public.conversas USING btree (ultima_msg_at DESC);

CREATE INDEX conversas_sem_resposta ON public.conversas USING btree (ultima_msg_at DESC) WHERE ((primeira_resp_at IS NULL) AND (encerrada_em IS NULL));

CREATE INDEX conversas_status ON public.conversas USING btree (status_lead);

CREATE UNIQUE INDEX conversas_telefone_numero ON public.conversas USING btree (telefone, numero_id);

CREATE UNIQUE INDEX conversas_por_telefone_mv_tel ON public.conversas_por_telefone_mv USING btree (tel);

CREATE INDEX demandas_created_idx ON public.demandas USING btree (created_at DESC);

CREATE INDEX demandas_municipe_idx ON public.demandas USING btree (municipe_id);

CREATE INDEX demandas_status_idx ON public.demandas USING btree (status);

CREATE INDEX dep_membros_atendente ON public.departamento_membros USING btree (atendente_id);

CREATE INDEX turnos_por_departamento ON public.departamento_turnos USING btree (departamento_id, dia);

CREATE UNIQUE INDEX departamento_unico_padrao ON public.departamentos USING btree (padrao) WHERE padrao;

CREATE INDEX idx_eleicao_candidatos_busca ON public.eleicao_candidatos USING btree (ano, uf, cargo, numero);

CREATE INDEX idx_eleicao_candidatos_chave ON public.eleicao_candidatos USING gin (to_tsvector('portuguese'::regconfig, COALESCE(chave_busca, nome_urna)));

CREATE UNIQUE INDEX eleicao_cobertura_mv_key ON public.eleicao_cobertura_mv USING btree (ano, uf);

CREATE UNIQUE INDEX eleicao_votos_detalhe_local_key ON public.eleicao_votos_detalhe USING btree (candidato_id, codigo_tse, zona, nr_local);

CREATE INDEX idx_eleicao_votos_det_cand_mun ON public.eleicao_votos_detalhe USING btree (candidato_id, municipio);

CREATE INDEX idx_eleicao_votos_det_mun_bairro ON public.eleicao_votos_detalhe USING btree (municipio, bairro);

CREATE INDEX idx_eleicao_votos_mun_cand ON public.eleicao_votos_municipio USING btree (candidato_id, votos DESC);

CREATE INDEX idx_eleicao_votos_mun_uf ON public.eleicao_votos_municipio USING btree (ano, uf, municipio);

CREATE INDEX envios_material_numero_em ON public.envios_material USING btree (numero_id, em DESC);

CREATE INDEX exportacoes_recentes ON public.exportacoes USING btree (criado_em DESC);

CREATE INDEX fluxo_passos_fluxo ON public.fluxo_passos USING btree (fluxo_id, ordem);

CREATE INDEX fluxo_saidas_passo ON public.fluxo_saidas USING btree (passo_id, ordem);

CREATE UNIQUE INDEX fluxos_um_ativo ON public.fluxos USING btree (ativo) WHERE ativo;

CREATE INDEX kit_itens_kit ON public.kit_itens USING btree (kit_id, ordem);

CREATE INDEX liderancas_auth_uid ON public.liderancas USING btree (auth_uid) WHERE (auth_uid IS NOT NULL);

CREATE INDEX liderancas_fone_canonico ON public.liderancas USING btree (fone_canonico(telefone)) WHERE (telefone IS NOT NULL);

CREATE INDEX liderancas_municipio_idx ON public.liderancas USING btree (municipio) WHERE (municipio IS NOT NULL);

CREATE INDEX liderancas_nome_trgm_idx ON public.liderancas USING gin (nome gin_trgm_ops);

CREATE INDEX liderancas_parent_idx ON public.liderancas USING btree (parent_id) WHERE (parent_id IS NOT NULL);

CREATE INDEX liderancas_por_indicador ON public.liderancas USING btree (parent_id) WHERE (parent_id IS NOT NULL);

CREATE INDEX liderancas_telefone_digitos ON public.liderancas USING btree (telefone_digitos) WHERE (telefone_digitos IS NOT NULL);

CREATE INDEX liderancas_telefone_trgm_idx ON public.liderancas USING gin (telefone gin_trgm_ops);

CREATE INDEX liderancas_tipo_criado_idx ON public.liderancas USING btree (tipo, created_at DESC);

CREATE INDEX link_leituras_por_impressao ON public.link_leituras USING btree (link_id, impressao) WHERE (impressao IS NOT NULL);

CREATE INDEX link_leituras_por_lider ON public.link_leituras USING btree (lider_id) WHERE (lider_id IS NOT NULL);

CREATE INDEX link_leituras_por_link ON public.link_leituras USING btree (link_id, em DESC);

CREATE INDEX link_lideres_por_link ON public.link_lideres USING btree (link_id);

CREATE INDEX links_por_categoria ON public.links USING btree (categoria, criado_em DESC);

CREATE INDEX materiais_ordem ON public.materiais USING btree (ordem, titulo) WHERE ativo;

CREATE INDEX mensagens_autor ON public.mensagens USING btree (enviada_por, momento DESC) WHERE (enviada_por IS NOT NULL);

CREATE INDEX mensagens_editada_por ON public.mensagens USING btree (editada_por) WHERE (editada_por IS NOT NULL);

CREATE INDEX mensagens_editadas ON public.mensagens USING btree (editada_em DESC) WHERE (editada_em IS NOT NULL);

CREATE INDEX mensagens_por_autor ON public.mensagens USING btree (enviada_por, conversa_id) WHERE ((direcao = 'outbound'::text) AND (enviada_por IS NOT NULL));

CREATE INDEX mensagens_por_conversa_e_momento ON public.mensagens USING btree (conversa_id, momento DESC);

CREATE INDEX mensagens_por_momento ON public.mensagens USING btree (direcao, momento DESC);

CREATE INDEX idx_metricas_trafego_data ON public.metricas_trafego USING btree (data);

CREATE INDEX metricas_trafego_conta_data ON public.metricas_trafego USING btree (conta_id, data);

CREATE INDEX municipios_ba_chave_idx ON public.municipios_ba USING btree (chave);

CREATE UNIQUE INDEX numeros_uma_dona ON public.numeros USING btree (atendente_id) WHERE (atendente_id IS NOT NULL);

CREATE INDEX redes_perfis_candidato ON public.redes_perfis USING btree (candidato);

CREATE INDEX redes_posts_usuario_data ON public.redes_posts USING btree (usuario, publicado_em DESC);

CREATE INDEX idx_tse_candidatos_busca ON public.tse_candidatos USING btree (ano, cargo, total_votos DESC);

CREATE INDEX idx_tse_candidatos_partido ON public.tse_candidatos USING btree (ano, sigla_partido);

CREATE INDEX idx_tse_votos_municipio_busca ON public.tse_votos_municipio USING btree (ano, municipio, votos DESC);

CREATE INDEX votos_bairro_por_municipio ON public.votos_bairro USING btree (municipio, eleicao, votos DESC);

CREATE INDEX votos_candidato_por_eleicao ON public.votos_candidato USING btree (eleicao, votos DESC);


-- ══════════════════════════════════════════════════════════════════════════
-- SEGURANÇA POR LINHA
-- ══════════════════════════════════════════════════════════════════════════
--
-- A RLS é o que separa uma atendente da base inteira. Uma tabela que suba sem
-- ela fica aberta para qualquer conta autenticada — e nada na tela denuncia.

alter table public.atendentes enable row level security;

alter table public.atendimentos enable row level security;

alter table public.atribuicoes enable row level security;

alter table public.base_cache enable row level security;

alter table public.bases_externas enable row level security;

alter table public.bases_externas_pessoas enable row level security;

alter table public.campanhas_trafego enable row level security;

alter table public.candidato_votos enable row level security;

alter table public.candidatos_dobradinha enable row level security;

alter table public.conexao_eventos enable row level security;

alter table public.conjuntos_trafego enable row level security;

alter table public.conversa_tags enable row level security;

alter table public.conversas enable row level security;

alter table public.criativos_trafego enable row level security;

alter table public.ddd_municipio enable row level security;

alter table public.demandas enable row level security;

alter table public.departamento_membros enable row level security;

alter table public.departamento_turnos enable row level security;

alter table public.departamentos enable row level security;

alter table public.eleicao_candidatos enable row level security;

alter table public.eleicao_votos_detalhe enable row level security;

alter table public.eleicao_votos_municipio enable row level security;

alter table public.eleicao_votos_zona enable row level security;

alter table public.envios_material enable row level security;

alter table public.estados_br enable row level security;

alter table public.etiquetas_pendentes enable row level security;

alter table public.exportacoes enable row level security;

alter table public.fluxo_passos enable row level security;

alter table public.fluxo_saidas enable row level security;

alter table public.fluxos enable row level security;

alter table public.kit_itens enable row level security;

alter table public.kits enable row level security;

alter table public.liderancas enable row level security;

alter table public.link_leituras enable row level security;

alter table public.link_lideres enable row level security;

alter table public.links enable row level security;

alter table public.materiais enable row level security;

alter table public.mensagens enable row level security;

alter table public.meta_municipio enable row level security;

alter table public.metas_campanha enable row level security;

alter table public.metricas_trafego enable row level security;

alter table public.municipios_ba enable row level security;

alter table public.municipios_br enable row level security;

alter table public.numeros enable row level security;

alter table public.profiles enable row level security;

alter table public.redes_fotos enable row level security;

alter table public.redes_perfis enable row level security;

alter table public.redes_posts enable row level security;

alter table public.registros_disparo enable row level security;

alter table public.tags enable row level security;

alter table public.trafego_contas enable row level security;

alter table public.trafego_sync enable row level security;

alter table public.tse_candidatos enable row level security;

alter table public.tse_eleicoes enable row level security;

alter table public.tse_projecoes_2026 enable row level security;

alter table public.tse_votos_municipio enable row level security;

alter table public.votos_bairro enable row level security;

alter table public.votos_candidato enable row level security;



drop policy if exists "atendentes equipe" on public.atendentes;
create policy "atendentes equipe" on public.atendentes
  as permissive
  for all to authenticated
  using (perfil_supervisao())
  with check (perfil_supervisao());

drop policy if exists "atendentes le" on public.atendentes;
create policy "atendentes le" on public.atendentes
  as permissive
  for select to authenticated
  using (perfil_atendimento());

drop policy if exists "atendentes proprio" on public.atendentes;
create policy "atendentes proprio" on public.atendentes
  as permissive
  for update to authenticated
  using (((id = auth.uid()) OR perfil_supervisao()))
  with check (((id = auth.uid()) OR perfil_supervisao()));

drop policy if exists "atendimentos equipe ativa" on public.atendimentos;
create policy "atendimentos equipe ativa" on public.atendimentos
  as permissive
  for all to authenticated
  using (perfil_ativo())
  with check (perfil_ativo());

drop policy if exists "atribuicoes equipe" on public.atribuicoes;
create policy "atribuicoes equipe" on public.atribuicoes
  as permissive
  for all to authenticated
  using (perfil_atendimento())
  with check (perfil_atendimento());

drop policy if exists "base_cache ler" on public.base_cache;
create policy "base_cache ler" on public.base_cache
  as permissive
  for select to authenticated
  using (true);

drop policy if exists "camp_traf criar" on public.campanhas_trafego;
create policy "camp_traf criar" on public.campanhas_trafego
  as permissive
  for insert to public
  with check ((auth.uid() = criado_por));

drop policy if exists "camp_traf editar" on public.campanhas_trafego;
create policy "camp_traf editar" on public.campanhas_trafego
  as permissive
  for update to public
  using ((is_admin() OR (criado_por = auth.uid())));

drop policy if exists "camp_traf excluir" on public.campanhas_trafego;
create policy "camp_traf excluir" on public.campanhas_trafego
  as permissive
  for delete to public
  using (is_admin());

drop policy if exists "camp_traf ler" on public.campanhas_trafego;
create policy "camp_traf ler" on public.campanhas_trafego
  as permissive
  for select to public
  using ((auth.uid() IS NOT NULL));

drop policy if exists "campanhas_trafego equipe ativa" on public.campanhas_trafego;
create policy "campanhas_trafego equipe ativa" on public.campanhas_trafego
  as permissive
  for all to authenticated
  using (perfil_ativo())
  with check (perfil_ativo());

drop policy if exists "votos le" on public.candidato_votos;
create policy "votos le" on public.candidato_votos
  as permissive
  for select to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "votos mexe" on public.candidato_votos;
create policy "votos mexe" on public.candidato_votos
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "candidatos le" on public.candidatos_dobradinha;
create policy "candidatos le" on public.candidatos_dobradinha
  as permissive
  for select to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "candidatos mexe" on public.candidatos_dobradinha;
create policy "candidatos mexe" on public.candidatos_dobradinha
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "eventos de conexao, quem supervisiona le" on public.conexao_eventos;
create policy "eventos de conexao, quem supervisiona le" on public.conexao_eventos
  as permissive
  for select to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "conj criar" on public.conjuntos_trafego;
create policy "conj criar" on public.conjuntos_trafego
  as permissive
  for insert to public
  with check ((auth.uid() = criado_por));

drop policy if exists "conj editar" on public.conjuntos_trafego;
create policy "conj editar" on public.conjuntos_trafego
  as permissive
  for update to public
  using ((is_admin() OR (criado_por = auth.uid())));

drop policy if exists "conj excluir" on public.conjuntos_trafego;
create policy "conj excluir" on public.conjuntos_trafego
  as permissive
  for delete to public
  using (is_admin());

drop policy if exists "conj ler" on public.conjuntos_trafego;
create policy "conj ler" on public.conjuntos_trafego
  as permissive
  for select to public
  using ((auth.uid() IS NOT NULL));

drop policy if exists "conjuntos_trafego equipe ativa" on public.conjuntos_trafego;
create policy "conjuntos_trafego equipe ativa" on public.conjuntos_trafego
  as permissive
  for all to authenticated
  using (perfil_ativo())
  with check (perfil_ativo());

drop policy if exists "conversa_tags mexe" on public.conversa_tags;
create policy "conversa_tags mexe" on public.conversa_tags
  as permissive
  for all to authenticated
  using ((( SELECT perfil_supervisao() AS perfil_supervisao) OR (EXISTS ( SELECT 1
   FROM conversas c
  WHERE ((c.id = conversa_tags.conversa_id) AND ((c.atendente_id = ( SELECT auth.uid() AS uid)) OR (c.atendente_id IS NULL)))))))
  with check ((( SELECT perfil_supervisao() AS perfil_supervisao) OR (EXISTS ( SELECT 1
   FROM conversas c
  WHERE ((c.id = conversa_tags.conversa_id) AND ((c.atendente_id = ( SELECT auth.uid() AS uid)) OR (c.atendente_id IS NULL)))))));

drop policy if exists "conversas escreve" on public.conversas;
create policy "conversas escreve" on public.conversas
  as permissive
  for all to authenticated
  using ((( SELECT perfil_supervisao() AS perfil_supervisao) OR (( SELECT perfil_atendimento() AS perfil_atendimento) AND ((atendente_id = ( SELECT auth.uid() AS uid)) OR (atendente_id IS NULL)))))
  with check ((( SELECT perfil_supervisao() AS perfil_supervisao) OR (( SELECT perfil_atendimento() AS perfil_atendimento) AND ((atendente_id = ( SELECT auth.uid() AS uid)) OR (atendente_id IS NULL)))));

drop policy if exists "conversas le" on public.conversas;
create policy "conversas le" on public.conversas
  as permissive
  for select to authenticated
  using ((( SELECT perfil_supervisao() AS perfil_supervisao) OR (( SELECT perfil_atendimento() AS perfil_atendimento) AND ((atendente_id = ( SELECT auth.uid() AS uid)) OR (atendente_id IS NULL)))));

drop policy if exists "criativos criar" on public.criativos_trafego;
create policy "criativos criar" on public.criativos_trafego
  as permissive
  for insert to public
  with check ((auth.uid() = criado_por));

drop policy if exists "criativos editar" on public.criativos_trafego;
create policy "criativos editar" on public.criativos_trafego
  as permissive
  for update to public
  using ((is_admin() OR (criado_por = auth.uid())));

drop policy if exists "criativos excluir" on public.criativos_trafego;
create policy "criativos excluir" on public.criativos_trafego
  as permissive
  for delete to public
  using (is_admin());

drop policy if exists "criativos ler" on public.criativos_trafego;
create policy "criativos ler" on public.criativos_trafego
  as permissive
  for select to public
  using ((auth.uid() IS NOT NULL));

drop policy if exists "criativos_trafego equipe ativa" on public.criativos_trafego;
create policy "criativos_trafego equipe ativa" on public.criativos_trafego
  as permissive
  for all to authenticated
  using (perfil_ativo())
  with check (perfil_ativo());

drop policy if exists "ddd_municipio ler" on public.ddd_municipio;
create policy "ddd_municipio ler" on public.ddd_municipio
  as permissive
  for select to authenticated
  using (true);

drop policy if exists "demandas equipe ativa" on public.demandas;
create policy "demandas equipe ativa" on public.demandas
  as permissive
  for all to authenticated
  using (perfil_ativo())
  with check (perfil_ativo());

drop policy if exists "departamento_membros le" on public.departamento_membros;
create policy "departamento_membros le" on public.departamento_membros
  as permissive
  for select to authenticated
  using (perfil_atendimento());

drop policy if exists "departamento_membros mexe" on public.departamento_membros;
create policy "departamento_membros mexe" on public.departamento_membros
  as permissive
  for all to authenticated
  using (perfil_supervisao())
  with check (perfil_supervisao());

drop policy if exists "turnos le" on public.departamento_turnos;
create policy "turnos le" on public.departamento_turnos
  as permissive
  for select to authenticated
  using (perfil_atendimento());

drop policy if exists "turnos mexe" on public.departamento_turnos;
create policy "turnos mexe" on public.departamento_turnos
  as permissive
  for all to authenticated
  using (perfil_supervisao())
  with check (perfil_supervisao());

drop policy if exists "departamentos le" on public.departamentos;
create policy "departamentos le" on public.departamentos
  as permissive
  for select to authenticated
  using (perfil_atendimento());

drop policy if exists "departamentos mexe" on public.departamentos;
create policy "departamentos mexe" on public.departamentos
  as permissive
  for all to authenticated
  using (perfil_supervisao())
  with check (perfil_supervisao());

drop policy if exists "eleicao_candidatos grava" on public.eleicao_candidatos;
create policy "eleicao_candidatos grava" on public.eleicao_candidatos
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "eleicao_candidatos le" on public.eleicao_candidatos;
create policy "eleicao_candidatos le" on public.eleicao_candidatos
  as permissive
  for select to anon, authenticated
  using (true);

drop policy if exists "eleicao_votos_detalhe grava" on public.eleicao_votos_detalhe;
create policy "eleicao_votos_detalhe grava" on public.eleicao_votos_detalhe
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "eleicao_votos_detalhe le" on public.eleicao_votos_detalhe;
create policy "eleicao_votos_detalhe le" on public.eleicao_votos_detalhe
  as permissive
  for select to anon, authenticated
  using (true);

drop policy if exists "eleicao_votos_municipio grava" on public.eleicao_votos_municipio;
create policy "eleicao_votos_municipio grava" on public.eleicao_votos_municipio
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "eleicao_votos_municipio le" on public.eleicao_votos_municipio;
create policy "eleicao_votos_municipio le" on public.eleicao_votos_municipio
  as permissive
  for select to anon, authenticated
  using (true);

drop policy if exists "eleicao_votos_zona le" on public.eleicao_votos_zona;
create policy "eleicao_votos_zona le" on public.eleicao_votos_zona
  as permissive
  for select to authenticated
  using (true);

drop policy if exists "envios le" on public.envios_material;
create policy "envios le" on public.envios_material
  as permissive
  for select to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "estados_br ler" on public.estados_br;
create policy "estados_br ler" on public.estados_br
  as permissive
  for select to authenticated
  using (true);

drop policy if exists "pendentes le" on public.etiquetas_pendentes;
create policy "pendentes le" on public.etiquetas_pendentes
  as permissive
  for select to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "exportacoes le" on public.exportacoes;
create policy "exportacoes le" on public.exportacoes
  as permissive
  for select to authenticated
  using (perfil_equipe());

drop policy if exists "exportacoes registra" on public.exportacoes;
create policy "exportacoes registra" on public.exportacoes
  as permissive
  for insert to authenticated
  with check ((perfil_supervisao() AND (quem = auth.uid())));

drop policy if exists "fluxo_passos equipe" on public.fluxo_passos;
create policy "fluxo_passos equipe" on public.fluxo_passos
  as permissive
  for all to authenticated
  using (perfil_supervisao())
  with check (perfil_supervisao());

drop policy if exists "fluxo_passos le" on public.fluxo_passos;
create policy "fluxo_passos le" on public.fluxo_passos
  as permissive
  for select to authenticated
  using ((( SELECT perfil_atendimento() AS perfil_atendimento) OR ( SELECT perfil_supervisao() AS perfil_supervisao)));

drop policy if exists "fluxo_passos mexe" on public.fluxo_passos;
create policy "fluxo_passos mexe" on public.fluxo_passos
  as permissive
  for all to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao))
  with check (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "fluxo_saidas le" on public.fluxo_saidas;
create policy "fluxo_saidas le" on public.fluxo_saidas
  as permissive
  for select to authenticated
  using ((( SELECT perfil_atendimento() AS perfil_atendimento) OR ( SELECT perfil_supervisao() AS perfil_supervisao)));

drop policy if exists "fluxo_saidas mexe" on public.fluxo_saidas;
create policy "fluxo_saidas mexe" on public.fluxo_saidas
  as permissive
  for all to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao))
  with check (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "fluxos equipe" on public.fluxos;
create policy "fluxos equipe" on public.fluxos
  as permissive
  for all to authenticated
  using (perfil_supervisao())
  with check (perfil_supervisao());

drop policy if exists "fluxos le" on public.fluxos;
create policy "fluxos le" on public.fluxos
  as permissive
  for select to authenticated
  using ((( SELECT perfil_atendimento() AS perfil_atendimento) OR ( SELECT perfil_supervisao() AS perfil_supervisao)));

drop policy if exists "fluxos mexe" on public.fluxos;
create policy "fluxos mexe" on public.fluxos
  as permissive
  for all to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao))
  with check (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "kit_itens cuida" on public.kit_itens;
create policy "kit_itens cuida" on public.kit_itens
  as permissive
  for all to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao))
  with check (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "kit_itens le" on public.kit_itens;
create policy "kit_itens le" on public.kit_itens
  as permissive
  for select to authenticated
  using ((( SELECT perfil_atendimento() AS perfil_atendimento) OR ( SELECT perfil_supervisao() AS perfil_supervisao)));

drop policy if exists "kits cuida" on public.kits;
create policy "kits cuida" on public.kits
  as permissive
  for all to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao))
  with check (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "kits le" on public.kits;
create policy "kits le" on public.kits
  as permissive
  for select to authenticated
  using ((( SELECT perfil_atendimento() AS perfil_atendimento) OR ( SELECT perfil_supervisao() AS perfil_supervisao)));

drop policy if exists "liderancas apaga" on public.liderancas;
create policy "liderancas apaga" on public.liderancas
  as permissive
  for delete to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "liderancas atualiza" on public.liderancas;
create policy "liderancas atualiza" on public.liderancas
  as permissive
  for update to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "liderancas escreve" on public.liderancas;
create policy "liderancas escreve" on public.liderancas
  as permissive
  for insert to authenticated
  with check ((( SELECT perfil_equipe() AS perfil_equipe) OR (parent_id IN ( SELECT minha_subarvore() AS minha_subarvore))));

drop policy if exists "liderancas le" on public.liderancas;
create policy "liderancas le" on public.liderancas
  as permissive
  for select to authenticated
  using ((( SELECT perfil_equipe() AS perfil_equipe) OR (id IN ( SELECT minha_subarvore() AS minha_subarvore))));

drop policy if exists "leituras le" on public.link_leituras;
create policy "leituras le" on public.link_leituras
  as permissive
  for select to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "lideres le" on public.link_lideres;
create policy "lideres le" on public.link_lideres
  as permissive
  for select to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "lideres mexe" on public.link_lideres;
create policy "lideres mexe" on public.link_lideres
  as permissive
  for all to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao))
  with check (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "links le" on public.links;
create policy "links le" on public.links
  as permissive
  for select to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "links mexe" on public.links;
create policy "links mexe" on public.links
  as permissive
  for all to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao))
  with check (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "materiais cuida" on public.materiais;
create policy "materiais cuida" on public.materiais
  as permissive
  for all to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao))
  with check (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "materiais lista" on public.materiais;
create policy "materiais lista" on public.materiais
  as permissive
  for select to authenticated
  using ((( SELECT perfil_atendimento() AS perfil_atendimento) OR ( SELECT perfil_supervisao() AS perfil_supervisao)));

drop policy if exists "mensagens escreve" on public.mensagens;
create policy "mensagens escreve" on public.mensagens
  as permissive
  for all to authenticated
  using ((( SELECT perfil_supervisao() AS perfil_supervisao) OR (EXISTS ( SELECT 1
   FROM conversas c
  WHERE ((c.id = mensagens.conversa_id) AND ((c.atendente_id = ( SELECT auth.uid() AS uid)) OR (c.atendente_id IS NULL)))))))
  with check ((( SELECT perfil_supervisao() AS perfil_supervisao) OR (EXISTS ( SELECT 1
   FROM conversas c
  WHERE ((c.id = mensagens.conversa_id) AND ((c.atendente_id = ( SELECT auth.uid() AS uid)) OR (c.atendente_id IS NULL)))))));

drop policy if exists "mensagens le" on public.mensagens;
create policy "mensagens le" on public.mensagens
  as permissive
  for select to authenticated
  using ((( SELECT perfil_supervisao() AS perfil_supervisao) OR (EXISTS ( SELECT 1
   FROM conversas c
  WHERE ((c.id = mensagens.conversa_id) AND ((c.atendente_id = ( SELECT auth.uid() AS uid)) OR (c.atendente_id IS NULL)))))));

drop policy if exists "meta_municipio le" on public.meta_municipio;
create policy "meta_municipio le" on public.meta_municipio
  as permissive
  for select to authenticated
  using (( SELECT perfil_atendimento() AS perfil_atendimento));

drop policy if exists "meta_municipio mexe" on public.meta_municipio;
create policy "meta_municipio mexe" on public.meta_municipio
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "metas_camp criar" on public.metas_campanha;
create policy "metas_camp criar" on public.metas_campanha
  as permissive
  for insert to public
  with check ((auth.uid() = criado_por));

drop policy if exists "metas_camp editar" on public.metas_campanha;
create policy "metas_camp editar" on public.metas_campanha
  as permissive
  for update to public
  using ((is_admin() OR (criado_por = auth.uid())));

drop policy if exists "metas_camp excluir" on public.metas_campanha;
create policy "metas_camp excluir" on public.metas_campanha
  as permissive
  for delete to public
  using (is_admin());

drop policy if exists "metas_camp ler" on public.metas_campanha;
create policy "metas_camp ler" on public.metas_campanha
  as permissive
  for select to public
  using ((auth.uid() IS NOT NULL));

drop policy if exists "metas_campanha equipe ativa" on public.metas_campanha;
create policy "metas_campanha equipe ativa" on public.metas_campanha
  as permissive
  for all to authenticated
  using (perfil_ativo())
  with check (perfil_ativo());

drop policy if exists "metricas_trafego equipe ativa" on public.metricas_trafego;
create policy "metricas_trafego equipe ativa" on public.metricas_trafego
  as permissive
  for all to authenticated
  using (perfil_ativo())
  with check (perfil_ativo());

drop policy if exists "trafego criar" on public.metricas_trafego;
create policy "trafego criar" on public.metricas_trafego
  as permissive
  for insert to public
  with check ((auth.uid() = criado_por));

drop policy if exists "trafego editar" on public.metricas_trafego;
create policy "trafego editar" on public.metricas_trafego
  as permissive
  for update to public
  using ((is_admin() OR (criado_por = auth.uid())));

drop policy if exists "trafego excluir" on public.metricas_trafego;
create policy "trafego excluir" on public.metricas_trafego
  as permissive
  for delete to public
  using (is_admin());

drop policy if exists "trafego ler" on public.metricas_trafego;
create policy "trafego ler" on public.metricas_trafego
  as permissive
  for select to public
  using ((auth.uid() IS NOT NULL));

drop policy if exists "municipios_leitura" on public.municipios_ba;
create policy "municipios_leitura" on public.municipios_ba
  as permissive
  for select to anon, authenticated
  using (true);

drop policy if exists "municipios_br ler" on public.municipios_br;
create policy "municipios_br ler" on public.municipios_br
  as permissive
  for select to authenticated
  using (true);

drop policy if exists "numeros le" on public.numeros;
create policy "numeros le" on public.numeros
  as permissive
  for select to authenticated
  using ((( SELECT perfil_atendimento() AS perfil_atendimento) OR ( SELECT perfil_supervisao() AS perfil_supervisao)));

drop policy if exists "numeros mexe" on public.numeros;
create policy "numeros mexe" on public.numeros
  as permissive
  for all to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao))
  with check (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "admin atualiza" on public.profiles;
create policy "admin atualiza" on public.profiles
  as permissive
  for update to authenticated
  using (is_admin())
  with check (is_admin());

drop policy if exists "ler proprio ou admin" on public.profiles;
create policy "ler proprio ou admin" on public.profiles
  as permissive
  for select to authenticated
  using (((id = auth.uid()) OR is_admin()));

drop policy if exists "profiles atualizacao" on public.profiles;
create policy "profiles atualizacao" on public.profiles
  as permissive
  for update to authenticated
  using (((id = auth.uid()) OR perfil_admin()))
  with check (((id = auth.uid()) OR perfil_admin()));

drop policy if exists "profiles cria a propria linha" on public.profiles;
create policy "profiles cria a propria linha" on public.profiles
  as permissive
  for insert to authenticated
  with check ((id = auth.uid()));

drop policy if exists "profiles leitura" on public.profiles;
create policy "profiles leitura" on public.profiles
  as permissive
  for select to authenticated
  using (((id = auth.uid()) OR perfil_ativo()));

drop policy if exists "redes_fotos ler" on public.redes_fotos;
create policy "redes_fotos ler" on public.redes_fotos
  as permissive
  for select to authenticated
  using (( SELECT perfil_ativo() AS perfil_ativo));

drop policy if exists "redes_perfis ler" on public.redes_perfis;
create policy "redes_perfis ler" on public.redes_perfis
  as permissive
  for select to authenticated
  using (( SELECT perfil_ativo() AS perfil_ativo));

drop policy if exists "redes_posts ler" on public.redes_posts;
create policy "redes_posts ler" on public.redes_posts
  as permissive
  for select to authenticated
  using (( SELECT perfil_ativo() AS perfil_ativo));

drop policy if exists "conv criar" on public.registros_disparo;
create policy "conv criar" on public.registros_disparo
  as permissive
  for insert to authenticated
  with check ((criado_por = auth.uid()));

drop policy if exists "conv editar" on public.registros_disparo;
create policy "conv editar" on public.registros_disparo
  as permissive
  for update to authenticated
  using ((is_admin() OR ((criado_por = auth.uid()) AND (data = CURRENT_DATE))))
  with check ((is_admin() OR ((criado_por = auth.uid()) AND (data = CURRENT_DATE))));

drop policy if exists "conv excluir" on public.registros_disparo;
create policy "conv excluir" on public.registros_disparo
  as permissive
  for delete to authenticated
  using (is_admin());

drop policy if exists "registros_disparo equipe ativa" on public.registros_disparo;
create policy "registros_disparo equipe ativa" on public.registros_disparo
  as permissive
  for all to authenticated
  using (perfil_ativo())
  with check (perfil_ativo());

drop policy if exists "tags apaga" on public.tags;
create policy "tags apaga" on public.tags
  as permissive
  for delete to authenticated
  using (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "tags cria" on public.tags;
create policy "tags cria" on public.tags
  as permissive
  for insert to authenticated
  with check (( SELECT perfil_supervisao() AS perfil_supervisao));

drop policy if exists "tags equipe" on public.tags;
create policy "tags equipe" on public.tags
  as permissive
  for all to authenticated
  using (perfil_supervisao())
  with check (perfil_supervisao());

drop policy if exists "tags le" on public.tags;
create policy "tags le" on public.tags
  as permissive
  for select to authenticated
  using (perfil_atendimento());

drop policy if exists "trafego_contas ler" on public.trafego_contas;
create policy "trafego_contas ler" on public.trafego_contas
  as permissive
  for select to authenticated
  using (( SELECT perfil_ativo() AS perfil_ativo));

drop policy if exists "trafego_sync equipe ativa" on public.trafego_sync;
create policy "trafego_sync equipe ativa" on public.trafego_sync
  as permissive
  for all to authenticated
  using (perfil_ativo())
  with check (perfil_ativo());

drop policy if exists "trafego_sync escrever" on public.trafego_sync;
create policy "trafego_sync escrever" on public.trafego_sync
  as permissive
  for all to public
  using ((auth.uid() IS NOT NULL))
  with check ((auth.uid() IS NOT NULL));

drop policy if exists "trafego_sync ler" on public.trafego_sync;
create policy "trafego_sync ler" on public.trafego_sync
  as permissive
  for select to public
  using ((auth.uid() IS NOT NULL));

drop policy if exists "tse_candidatos_le" on public.tse_candidatos;
create policy "tse_candidatos_le" on public.tse_candidatos
  as permissive
  for select to authenticated
  using (true);

drop policy if exists "tse_candidatos_mexe" on public.tse_candidatos;
create policy "tse_candidatos_mexe" on public.tse_candidatos
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "tse_eleicoes_le" on public.tse_eleicoes;
create policy "tse_eleicoes_le" on public.tse_eleicoes
  as permissive
  for select to authenticated
  using (true);

drop policy if exists "tse_projecoes_2026_le" on public.tse_projecoes_2026;
create policy "tse_projecoes_2026_le" on public.tse_projecoes_2026
  as permissive
  for select to authenticated
  using (true);

drop policy if exists "tse_projecoes_2026_mexe" on public.tse_projecoes_2026;
create policy "tse_projecoes_2026_mexe" on public.tse_projecoes_2026
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "tse_votos_municipio_le" on public.tse_votos_municipio;
create policy "tse_votos_municipio_le" on public.tse_votos_municipio
  as permissive
  for select to authenticated
  using (true);

drop policy if exists "tse_votos_municipio_mexe" on public.tse_votos_municipio;
create policy "tse_votos_municipio_mexe" on public.tse_votos_municipio
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "votos_bairro le" on public.votos_bairro;
create policy "votos_bairro le" on public.votos_bairro
  as permissive
  for select to authenticated
  using (( SELECT perfil_atendimento() AS perfil_atendimento));

drop policy if exists "votos_bairro mexe" on public.votos_bairro;
create policy "votos_bairro mexe" on public.votos_bairro
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));

drop policy if exists "votos_candidato le" on public.votos_candidato;
create policy "votos_candidato le" on public.votos_candidato
  as permissive
  for select to authenticated
  using (( SELECT perfil_atendimento() AS perfil_atendimento));

drop policy if exists "votos_candidato mexe" on public.votos_candidato;
create policy "votos_candidato mexe" on public.votos_candidato
  as permissive
  for all to authenticated
  using (( SELECT perfil_equipe() AS perfil_equipe))
  with check (( SELECT perfil_equipe() AS perfil_equipe));


-- ══════════════════════════════════════════════════════════════════════════
-- PERMISSÕES DE EXECUÇÃO
-- ══════════════════════════════════════════════════════════════════════════
--
-- Várias funções são `security definer` e foram fechadas de propósito — quem
-- pode chamá-las faz parte do desenho, não é detalhe.

revoke all on function public.aplicar_pendentes() from public;
grant execute on function public.aplicar_pendentes() to anon;
grant execute on function public.aplicar_pendentes() to authenticated;
grant execute on function public.aplicar_pendentes() to service_role;

revoke all on function public.assumir_conversa(p_conversa bigint) from public;
grant execute on function public.assumir_conversa(p_conversa bigint) to anon;
grant execute on function public.assumir_conversa(p_conversa bigint) to authenticated;
grant execute on function public.assumir_conversa(p_conversa bigint) to service_role;

revoke all on function public.atribuir_conversa(p_conversa bigint, p_atendente uuid, p_regra text, p_motivo text) from public;
grant execute on function public.atribuir_conversa(p_conversa bigint, p_atendente uuid, p_regra text, p_motivo text) to anon;
grant execute on function public.atribuir_conversa(p_conversa bigint, p_atendente uuid, p_regra text, p_motivo text) to authenticated;
grant execute on function public.atribuir_conversa(p_conversa bigint, p_atendente uuid, p_regra text, p_motivo text) to service_role;

revoke all on function public.atualizar_base_cache() from public;
grant execute on function public.atualizar_base_cache() to service_role;

revoke all on function public.atualizar_base_cache(p_forcar boolean) from public;
grant execute on function public.atualizar_base_cache(p_forcar boolean) to service_role;

revoke all on function public.atualizar_eleicao_cobertura() from public;
grant execute on function public.atualizar_eleicao_cobertura() to service_role;

revoke all on function public.audio_usado(p_audio bigint) from public;
grant execute on function public.audio_usado(p_audio bigint) to anon;
grant execute on function public.audio_usado(p_audio bigint) to authenticated;
grant execute on function public.audio_usado(p_audio bigint) to service_role;

revoke all on function public.base_exportar(p_tipo text) from public;
grant execute on function public.base_exportar(p_tipo text) to authenticated;
grant execute on function public.base_exportar(p_tipo text) to service_role;

revoke all on function public.base_externa_adicionar(p_base uuid, p_linhas jsonb) from public;
grant execute on function public.base_externa_adicionar(p_base uuid, p_linhas jsonb) to authenticated;
grant execute on function public.base_externa_adicionar(p_base uuid, p_linhas jsonb) to service_role;

revoke all on function public.base_externa_apagar(p_base uuid) from public;
grant execute on function public.base_externa_apagar(p_base uuid) to authenticated;
grant execute on function public.base_externa_apagar(p_base uuid) to service_role;

revoke all on function public.base_externa_concluir(p_base uuid) from public;
grant execute on function public.base_externa_concluir(p_base uuid) to authenticated;
grant execute on function public.base_externa_concluir(p_base uuid) to service_role;

revoke all on function public.base_externa_contar(p_base uuid) from public;
grant execute on function public.base_externa_contar(p_base uuid) to service_role;

revoke all on function public.base_externa_criar(p_nome text, p_categoria text, p_descricao text, p_arquivo text, p_linhas integer) from public;
grant execute on function public.base_externa_criar(p_nome text, p_categoria text, p_descricao text, p_arquivo text, p_linhas integer) to authenticated;
grant execute on function public.base_externa_criar(p_nome text, p_categoria text, p_descricao text, p_arquivo text, p_linhas integer) to service_role;

revoke all on function public.base_externa_cruzar(p_telefones text[]) from public;
grant execute on function public.base_externa_cruzar(p_telefones text[]) to authenticated;
grant execute on function public.base_externa_cruzar(p_telefones text[]) to service_role;

revoke all on function public.base_externa_exportar(p_base uuid, p_tipo text) from public;
grant execute on function public.base_externa_exportar(p_base uuid, p_tipo text) to authenticated;
grant execute on function public.base_externa_exportar(p_base uuid, p_tipo text) to service_role;

revoke all on function public.base_externa_gravar(p_base uuid, p_linhas jsonb) from public;
grant execute on function public.base_externa_gravar(p_base uuid, p_linhas jsonb) to service_role;

revoke all on function public.base_externa_reabrir(p_base uuid, p_arquivo text, p_linhas integer) from public;
grant execute on function public.base_externa_reabrir(p_base uuid, p_arquivo text, p_linhas integer) to authenticated;
grant execute on function public.base_externa_reabrir(p_base uuid, p_arquivo text, p_linhas integer) to service_role;

revoke all on function public.base_externa_resumo(p_base uuid) from public;
grant execute on function public.base_externa_resumo(p_base uuid) to authenticated;
grant execute on function public.base_externa_resumo(p_base uuid) to service_role;

revoke all on function public.base_externa_servico_abrir(p_nome text, p_categoria text, p_descricao text, p_arquivo text, p_linhas integer) from public;
grant execute on function public.base_externa_servico_abrir(p_nome text, p_categoria text, p_descricao text, p_arquivo text, p_linhas integer) to service_role;

revoke all on function public.base_externa_servico_concluir(p_base uuid) from public;
grant execute on function public.base_externa_servico_concluir(p_base uuid) to service_role;

revoke all on function public.base_externa_zeros() from public;
grant execute on function public.base_externa_zeros() to public;
grant execute on function public.base_externa_zeros() to anon;
grant execute on function public.base_externa_zeros() to authenticated;
grant execute on function public.base_externa_zeros() to service_role;

revoke all on function public.base_geo() from public;
grant execute on function public.base_geo() to authenticated;
grant execute on function public.base_geo() to service_role;

revoke all on function public.base_marcar_mudanca() from public;
grant execute on function public.base_marcar_mudanca() to service_role;

revoke all on function public.base_resumo() from public;
grant execute on function public.base_resumo() to authenticated;
grant execute on function public.base_resumo() to service_role;

revoke all on function public.base_tudo_exportar() from public;
grant execute on function public.base_tudo_exportar() to authenticated;
grant execute on function public.base_tudo_exportar() to service_role;

revoke all on function public.bases_externas_exportar_tudo() from public;
grant execute on function public.bases_externas_exportar_tudo() to authenticated;
grant execute on function public.bases_externas_exportar_tudo() to service_role;

revoke all on function public.bases_externas_lista() from public;
grant execute on function public.bases_externas_lista() to authenticated;
grant execute on function public.bases_externas_lista() to service_role;

revoke all on function public.bases_somatoria() from public;
grant execute on function public.bases_somatoria() to authenticated;
grant execute on function public.bases_somatoria() to service_role;

revoke all on function public.bases_venn() from public;
grant execute on function public.bases_venn() to authenticated;
grant execute on function public.bases_venn() to service_role;

revoke all on function public.cadastrar_lead_publico(p_code text, p_nome text, p_telefone text, p_municipio text, p_bairro text) from public;
grant execute on function public.cadastrar_lead_publico(p_code text, p_nome text, p_telefone text, p_municipio text, p_bairro text) to anon;
grant execute on function public.cadastrar_lead_publico(p_code text, p_nome text, p_telefone text, p_municipio text, p_bairro text) to authenticated;
grant execute on function public.cadastrar_lead_publico(p_code text, p_nome text, p_telefone text, p_municipio text, p_bairro text) to service_role;
grant execute on function public.cadastrar_lead_publico(p_code text, p_nome text, p_telefone text, p_municipio text, p_bairro text) to public;

revoke all on function public.cadastrar_manual(p_nome text, p_telefone text, p_municipio text, p_bairro text, p_tipo text, p_tags bigint[]) from public;
grant execute on function public.cadastrar_manual(p_nome text, p_telefone text, p_municipio text, p_bairro text, p_tipo text, p_tags bigint[]) to anon;
grant execute on function public.cadastrar_manual(p_nome text, p_telefone text, p_municipio text, p_bairro text, p_tipo text, p_tags bigint[]) to authenticated;
grant execute on function public.cadastrar_manual(p_nome text, p_telefone text, p_municipio text, p_bairro text, p_tipo text, p_tags bigint[]) to service_role;

revoke all on function public.cadastros_de_hoje() from public;
grant execute on function public.cadastros_de_hoje() to anon;
grant execute on function public.cadastros_de_hoje() to authenticated;
grant execute on function public.cadastros_de_hoje() to service_role;

revoke all on function public.cadastros_por_cidade() from public;
grant execute on function public.cadastros_por_cidade() to anon;
grant execute on function public.cadastros_por_cidade() to authenticated;
grant execute on function public.cadastros_por_cidade() to service_role;
grant execute on function public.cadastros_por_cidade() to public;

revoke all on function public.chave_etiqueta(t text) from public;
grant execute on function public.chave_etiqueta(t text) to anon;
grant execute on function public.chave_etiqueta(t text) to authenticated;
grant execute on function public.chave_etiqueta(t text) to service_role;
grant execute on function public.chave_etiqueta(t text) to public;

revoke all on function public.chave_municipio(t text) from public;
grant execute on function public.chave_municipio(t text) to anon;
grant execute on function public.chave_municipio(t text) to authenticated;
grant execute on function public.chave_municipio(t text) to service_role;
grant execute on function public.chave_municipio(t text) to public;

revoke all on function public.classificacoes_no_periodo(p_dias integer, p_atendente uuid) from public;
grant execute on function public.classificacoes_no_periodo(p_dias integer, p_atendente uuid) to authenticated;
grant execute on function public.classificacoes_no_periodo(p_dias integer, p_atendente uuid) to service_role;

revoke all on function public.conferir_telefone(p_telefone text) from public;
grant execute on function public.conferir_telefone(p_telefone text) to anon;
grant execute on function public.conferir_telefone(p_telefone text) to authenticated;
grant execute on function public.conferir_telefone(p_telefone text) to service_role;

revoke all on function public.confirmar_cadastro(p_conversa bigint, p_nome text, p_municipio text, p_bairro text) from public;
grant execute on function public.confirmar_cadastro(p_conversa bigint, p_nome text, p_municipio text, p_bairro text) to anon;
grant execute on function public.confirmar_cadastro(p_conversa bigint, p_nome text, p_municipio text, p_bairro text) to authenticated;
grant execute on function public.confirmar_cadastro(p_conversa bigint, p_nome text, p_municipio text, p_bairro text) to service_role;

revoke all on function public.conta_de_lideranca() from public;
grant execute on function public.conta_de_lideranca() to anon;
grant execute on function public.conta_de_lideranca() to authenticated;
grant execute on function public.conta_de_lideranca() to service_role;

revoke all on function public.contar_perfil(p_perfil text, p_desde timestamp with time zone) from public;
grant execute on function public.contar_perfil(p_perfil text, p_desde timestamp with time zone) to authenticated;
grant execute on function public.contar_perfil(p_perfil text, p_desde timestamp with time zone) to service_role;

revoke all on function public.conversa_cai_no_padrao() from public;
grant execute on function public.conversa_cai_no_padrao() to anon;
grant execute on function public.conversa_cai_no_padrao() to authenticated;
grant execute on function public.conversa_cai_no_padrao() to service_role;
grant execute on function public.conversa_cai_no_padrao() to public;

revoke all on function public.conversa_do_telefone(p_telefone text, p_nome text, p_instancia text, p_foto text) from public;
grant execute on function public.conversa_do_telefone(p_telefone text, p_nome text, p_instancia text, p_foto text) to anon;
grant execute on function public.conversa_do_telefone(p_telefone text, p_nome text, p_instancia text, p_foto text) to authenticated;
grant execute on function public.conversa_do_telefone(p_telefone text, p_nome text, p_instancia text, p_foto text) to service_role;

revoke all on function public.conversa_marca_entrada() from public;
grant execute on function public.conversa_marca_entrada() to anon;
grant execute on function public.conversa_marca_entrada() to authenticated;
grant execute on function public.conversa_marca_entrada() to service_role;
grant execute on function public.conversa_marca_entrada() to public;

revoke all on function public.conversa_municipio_na_grafia_oficial() from public;
grant execute on function public.conversa_municipio_na_grafia_oficial() to anon;
grant execute on function public.conversa_municipio_na_grafia_oficial() to authenticated;
grant execute on function public.conversa_municipio_na_grafia_oficial() to service_role;
grant execute on function public.conversa_municipio_na_grafia_oficial() to public;

revoke all on function public.conversa_nasce_com_dona() from public;
grant execute on function public.conversa_nasce_com_dona() to anon;
grant execute on function public.conversa_nasce_com_dona() to authenticated;
grant execute on function public.conversa_nasce_com_dona() to service_role;
grant execute on function public.conversa_nasce_com_dona() to public;

revoke all on function public.conversa_nasce_conhecida() from public;
grant execute on function public.conversa_nasce_conhecida() to anon;
grant execute on function public.conversa_nasce_conhecida() to authenticated;
grant execute on function public.conversa_nasce_conhecida() to service_role;
grant execute on function public.conversa_nasce_conhecida() to public;

revoke all on function public.creditar_resposta_do_celular() from public;
grant execute on function public.creditar_resposta_do_celular() to anon;
grant execute on function public.creditar_resposta_do_celular() to authenticated;
grant execute on function public.creditar_resposta_do_celular() to service_role;
grant execute on function public.creditar_resposta_do_celular() to public;

revoke all on function public.ddd_valido(v text) from public;
grant execute on function public.ddd_valido(v text) to anon;
grant execute on function public.ddd_valido(v text) to authenticated;
grant execute on function public.ddd_valido(v text) to service_role;
grant execute on function public.ddd_valido(v text) to public;

revoke all on function public.demandas_touch() from public;
grant execute on function public.demandas_touch() to anon;
grant execute on function public.demandas_touch() to authenticated;
grant execute on function public.demandas_touch() to service_role;
grant execute on function public.demandas_touch() to public;

revoke all on function public.departamento_aberto(p_departamento bigint, p_momento timestamp with time zone) from public;
grant execute on function public.departamento_aberto(p_departamento bigint, p_momento timestamp with time zone) to anon;
grant execute on function public.departamento_aberto(p_departamento bigint, p_momento timestamp with time zone) to authenticated;
grant execute on function public.departamento_aberto(p_departamento bigint, p_momento timestamp with time zone) to service_role;
grant execute on function public.departamento_aberto(p_departamento bigint, p_momento timestamp with time zone) to public;

revoke all on function public.departamento_um_padrao() from public;
grant execute on function public.departamento_um_padrao() to anon;
grant execute on function public.departamento_um_padrao() to authenticated;
grant execute on function public.departamento_um_padrao() to service_role;
grant execute on function public.departamento_um_padrao() to public;

revoke all on function public.editar_cadastro(p_conversa bigint, p_nome text, p_municipio text, p_bairro text) from public;
grant execute on function public.editar_cadastro(p_conversa bigint, p_nome text, p_municipio text, p_bairro text) to anon;
grant execute on function public.editar_cadastro(p_conversa bigint, p_nome text, p_municipio text, p_bairro text) to authenticated;
grant execute on function public.editar_cadastro(p_conversa bigint, p_nome text, p_municipio text, p_bairro text) to service_role;

revoke all on function public.eleicao_cobertura() from public;
grant execute on function public.eleicao_cobertura() to public;
grant execute on function public.eleicao_cobertura() to anon;
grant execute on function public.eleicao_cobertura() to authenticated;
grant execute on function public.eleicao_cobertura() to service_role;

revoke all on function public.eleicao_destaque(p_ano integer, p_uf text, p_cargo text) from public;
grant execute on function public.eleicao_destaque(p_ano integer, p_uf text, p_cargo text) to public;
grant execute on function public.eleicao_destaque(p_ano integer, p_uf text, p_cargo text) to anon;
grant execute on function public.eleicao_destaque(p_ano integer, p_uf text, p_cargo text) to authenticated;
grant execute on function public.eleicao_destaque(p_ano integer, p_uf text, p_cargo text) to service_role;

revoke all on function public.etiqueta_do_whatsapp(p_telefone text, p_instancia text, p_label text, p_remover boolean) from public;
grant execute on function public.etiqueta_do_whatsapp(p_telefone text, p_instancia text, p_label text, p_remover boolean) to anon;
grant execute on function public.etiqueta_do_whatsapp(p_telefone text, p_instancia text, p_label text, p_remover boolean) to authenticated;
grant execute on function public.etiqueta_do_whatsapp(p_telefone text, p_instancia text, p_label text, p_remover boolean) to service_role;

revoke all on function public.fluxo_cala_quando_gente_fala() from public;
grant execute on function public.fluxo_cala_quando_gente_fala() to anon;
grant execute on function public.fluxo_cala_quando_gente_fala() to authenticated;
grant execute on function public.fluxo_cala_quando_gente_fala() to service_role;
grant execute on function public.fluxo_cala_quando_gente_fala() to public;

revoke all on function public.fluxo_escolher_saida(p_passo bigint, p_texto text) from public;
grant execute on function public.fluxo_escolher_saida(p_passo bigint, p_texto text) to service_role;

revoke all on function public.fluxo_executar_acoes(p_conversa bigint, p_acoes jsonb) from public;
grant execute on function public.fluxo_executar_acoes(p_conversa bigint, p_acoes jsonb) to service_role;

revoke all on function public.fluxo_normaliza(p_texto text) from public;
grant execute on function public.fluxo_normaliza(p_texto text) to public;
grant execute on function public.fluxo_normaliza(p_texto text) to anon;
grant execute on function public.fluxo_normaliza(p_texto text) to authenticated;
grant execute on function public.fluxo_normaliza(p_texto text) to service_role;

revoke all on function public.fluxo_responder(p_conversa bigint, p_texto text) from public;
grant execute on function public.fluxo_responder(p_conversa bigint, p_texto text) to service_role;

revoke all on function public.folga_do_banco() from public;
grant execute on function public.folga_do_banco() to authenticated;
grant execute on function public.folga_do_banco() to service_role;

revoke all on function public.fone_canonico(bruto text) from public;
grant execute on function public.fone_canonico(bruto text) to authenticated;
grant execute on function public.fone_canonico(bruto text) to service_role;

revoke all on function public.fundir_lid(p_lid text, p_telefone text, p_instancia text) from public;
grant execute on function public.fundir_lid(p_lid text, p_telefone text, p_instancia text) to anon;
grant execute on function public.fundir_lid(p_lid text, p_telefone text, p_instancia text) to authenticated;
grant execute on function public.fundir_lid(p_lid text, p_telefone text, p_instancia text) to service_role;

revoke all on function public.handle_new_user() from public;
grant execute on function public.handle_new_user() to anon;
grant execute on function public.handle_new_user() to authenticated;
grant execute on function public.handle_new_user() to service_role;
grant execute on function public.handle_new_user() to public;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.is_admin() to service_role;
grant execute on function public.is_admin() to public;

revoke all on function public.kit_usado(p_kit bigint) from public;
grant execute on function public.kit_usado(p_kit bigint) to anon;
grant execute on function public.kit_usado(p_kit bigint) to authenticated;
grant execute on function public.kit_usado(p_kit bigint) to service_role;

revoke all on function public.leads_por_dia(p_dias integer, p_atendente uuid, p_municipio text, p_origem text) from public;
grant execute on function public.leads_por_dia(p_dias integer, p_atendente uuid, p_municipio text, p_origem text) to anon;
grant execute on function public.leads_por_dia(p_dias integer, p_atendente uuid, p_municipio text, p_origem text) to authenticated;
grant execute on function public.leads_por_dia(p_dias integer, p_atendente uuid, p_municipio text, p_origem text) to service_role;
grant execute on function public.leads_por_dia(p_dias integer, p_atendente uuid, p_municipio text, p_origem text) to public;

revoke all on function public.lider_por_code(p_code text) from public;
grant execute on function public.lider_por_code(p_code text) to anon;
grant execute on function public.lider_por_code(p_code text) to authenticated;
grant execute on function public.lider_por_code(p_code text) to service_role;
grant execute on function public.lider_por_code(p_code text) to public;

revoke all on function public.lideranca_por_code(p_code text) from public;
grant execute on function public.lideranca_por_code(p_code text) to anon;
grant execute on function public.lideranca_por_code(p_code text) to authenticated;
grant execute on function public.lideranca_por_code(p_code text) to service_role;

revoke all on function public.liderancas_normaliza_telefone() from public;
grant execute on function public.liderancas_normaliza_telefone() to anon;
grant execute on function public.liderancas_normaliza_telefone() to authenticated;
grant execute on function public.liderancas_normaliza_telefone() to service_role;
grant execute on function public.liderancas_normaliza_telefone() to public;

revoke all on function public.lixo_do_banco() from public;
grant execute on function public.lixo_do_banco() to authenticated;
grant execute on function public.lixo_do_banco() to service_role;

revoke all on function public.local_do_municipio(p_texto text) from public;
grant execute on function public.local_do_municipio(p_texto text) to public;
grant execute on function public.local_do_municipio(p_texto text) to anon;
grant execute on function public.local_do_municipio(p_texto text) to authenticated;
grant execute on function public.local_do_municipio(p_texto text) to service_role;

revoke all on function public.mapa_estimativa_ddd() from public;
grant execute on function public.mapa_estimativa_ddd() to authenticated;
grant execute on function public.mapa_estimativa_ddd() to service_role;

revoke all on function public.marcar_conexao(p_instancia text, p_estado text, p_motivo text) from public;
grant execute on function public.marcar_conexao(p_instancia text, p_estado text, p_motivo text) to anon;
grant execute on function public.marcar_conexao(p_instancia text, p_estado text, p_motivo text) to authenticated;
grant execute on function public.marcar_conexao(p_instancia text, p_estado text, p_motivo text) to service_role;

revoke all on function public.material_pode_sair(p_numero bigint) from public;
grant execute on function public.material_pode_sair(p_numero bigint) to anon;
grant execute on function public.material_pode_sair(p_numero bigint) to authenticated;
grant execute on function public.material_pode_sair(p_numero bigint) to service_role;

revoke all on function public.material_saiu(p_numero bigint, p_conversa bigint, p_kit bigint, p_material bigint, p_atendente uuid) from public;
grant execute on function public.material_saiu(p_numero bigint, p_conversa bigint, p_kit bigint, p_material bigint, p_atendente uuid) to anon;
grant execute on function public.material_saiu(p_numero bigint, p_conversa bigint, p_kit bigint, p_material bigint, p_atendente uuid) to authenticated;
grant execute on function public.material_saiu(p_numero bigint, p_conversa bigint, p_kit bigint, p_material bigint, p_atendente uuid) to service_role;

revoke all on function public.metricas_ateh(p_ate date) from public;
grant execute on function public.metricas_ateh(p_ate date) to anon;
grant execute on function public.metricas_ateh(p_ate date) to authenticated;
grant execute on function public.metricas_ateh(p_ate date) to service_role;
grant execute on function public.metricas_ateh(p_ate date) to public;

revoke all on function public.metricas_atendimento(p_dias integer, p_atendente uuid, p_municipio text, p_origem text, p_de date, p_ate date) from public;
grant execute on function public.metricas_atendimento(p_dias integer, p_atendente uuid, p_municipio text, p_origem text, p_de date, p_ate date) to anon;
grant execute on function public.metricas_atendimento(p_dias integer, p_atendente uuid, p_municipio text, p_origem text, p_de date, p_ate date) to authenticated;
grant execute on function public.metricas_atendimento(p_dias integer, p_atendente uuid, p_municipio text, p_origem text, p_de date, p_ate date) to service_role;
grant execute on function public.metricas_atendimento(p_dias integer, p_atendente uuid, p_municipio text, p_origem text, p_de date, p_ate date) to public;

revoke all on function public.metricas_desde(p_dias integer, p_de date) from public;
grant execute on function public.metricas_desde(p_dias integer, p_de date) to anon;
grant execute on function public.metricas_desde(p_dias integer, p_de date) to authenticated;
grant execute on function public.metricas_desde(p_dias integer, p_de date) to service_role;
grant execute on function public.metricas_desde(p_dias integer, p_de date) to public;

revoke all on function public.metricas_janelas(p_atendente uuid, p_municipio text, p_origem text) from public;
grant execute on function public.metricas_janelas(p_atendente uuid, p_municipio text, p_origem text) to anon;
grant execute on function public.metricas_janelas(p_atendente uuid, p_municipio text, p_origem text) to authenticated;
grant execute on function public.metricas_janelas(p_atendente uuid, p_municipio text, p_origem text) to service_role;
grant execute on function public.metricas_janelas(p_atendente uuid, p_municipio text, p_origem text) to public;

revoke all on function public.metricas_janelas_completo(p_atendente uuid, p_municipio text, p_origem text) from public;
grant execute on function public.metricas_janelas_completo(p_atendente uuid, p_municipio text, p_origem text) to anon;
grant execute on function public.metricas_janelas_completo(p_atendente uuid, p_municipio text, p_origem text) to authenticated;
grant execute on function public.metricas_janelas_completo(p_atendente uuid, p_municipio text, p_origem text) to service_role;
grant execute on function public.metricas_janelas_completo(p_atendente uuid, p_municipio text, p_origem text) to public;

revoke all on function public.minha_subarvore() from public;
grant execute on function public.minha_subarvore() to anon;
grant execute on function public.minha_subarvore() to authenticated;
grant execute on function public.minha_subarvore() to service_role;

revoke all on function public.municipio_da_votacao_existe() from public;
grant execute on function public.municipio_da_votacao_existe() to anon;
grant execute on function public.municipio_da_votacao_existe() to authenticated;
grant execute on function public.municipio_da_votacao_existe() to service_role;
grant execute on function public.municipio_da_votacao_existe() to public;

revoke all on function public.municipio_na_grafia_oficial() from public;
grant execute on function public.municipio_na_grafia_oficial() to anon;
grant execute on function public.municipio_na_grafia_oficial() to authenticated;
grant execute on function public.municipio_na_grafia_oficial() to service_role;
grant execute on function public.municipio_na_grafia_oficial() to public;

revoke all on function public.municipio_normaliza() from public;
grant execute on function public.municipio_normaliza() to anon;
grant execute on function public.municipio_normaliza() to authenticated;
grant execute on function public.municipio_normaliza() to service_role;
grant execute on function public.municipio_normaliza() to public;

revoke all on function public.municipio_normaliza_conversa() from public;
grant execute on function public.municipio_normaliza_conversa() to anon;
grant execute on function public.municipio_normaliza_conversa() to authenticated;
grant execute on function public.municipio_normaliza_conversa() to service_role;
grant execute on function public.municipio_normaliza_conversa() to public;

revoke all on function public.municipio_oficial(v text) from public;
grant execute on function public.municipio_oficial(v text) to anon;
grant execute on function public.municipio_oficial(v text) to authenticated;
grant execute on function public.municipio_oficial(v text) to service_role;
grant execute on function public.municipio_oficial(v text) to public;

revoke all on function public.municipios_nao_reconhecidos() from public;
grant execute on function public.municipios_nao_reconhecidos() to anon;
grant execute on function public.municipios_nao_reconhecidos() to authenticated;
grant execute on function public.municipios_nao_reconhecidos() to service_role;
grant execute on function public.municipios_nao_reconhecidos() to public;

revoke all on function public.nome_lideranca_por_code(p_code text) from public;
grant execute on function public.nome_lideranca_por_code(p_code text) to anon;
grant execute on function public.nome_lideranca_por_code(p_code text) to authenticated;
grant execute on function public.nome_lideranca_por_code(p_code text) to service_role;
grant execute on function public.nome_lideranca_por_code(p_code text) to public;

revoke all on function public.obter_detalhe_municipio(p_candidato_id bigint, p_municipio text) from public;
grant execute on function public.obter_detalhe_municipio(p_candidato_id bigint, p_municipio text) to public;
grant execute on function public.obter_detalhe_municipio(p_candidato_id bigint, p_municipio text) to anon;
grant execute on function public.obter_detalhe_municipio(p_candidato_id bigint, p_municipio text) to authenticated;
grant execute on function public.obter_detalhe_municipio(p_candidato_id bigint, p_municipio text) to service_role;

revoke all on function public.obter_raio_x_candidato(p_candidato_id bigint) from public;
grant execute on function public.obter_raio_x_candidato(p_candidato_id bigint) to public;
grant execute on function public.obter_raio_x_candidato(p_candidato_id bigint) to anon;
grant execute on function public.obter_raio_x_candidato(p_candidato_id bigint) to authenticated;
grant execute on function public.obter_raio_x_candidato(p_candidato_id bigint) to service_role;

revoke all on function public.opcoes_metricas() from public;
grant execute on function public.opcoes_metricas() to anon;
grant execute on function public.opcoes_metricas() to authenticated;
grant execute on function public.opcoes_metricas() to service_role;

revoke all on function public.painel_territorio() from public;
grant execute on function public.painel_territorio() to anon;
grant execute on function public.painel_territorio() to authenticated;
grant execute on function public.painel_territorio() to service_role;
grant execute on function public.painel_territorio() to public;

revoke all on function public.papel_arruma_o_resto() from public;
grant execute on function public.papel_arruma_o_resto() to anon;
grant execute on function public.papel_arruma_o_resto() to authenticated;
grant execute on function public.papel_arruma_o_resto() to service_role;
grant execute on function public.papel_arruma_o_resto() to public;

revoke all on function public.perfil_admin() from public;
grant execute on function public.perfil_admin() to anon;
grant execute on function public.perfil_admin() to authenticated;
grant execute on function public.perfil_admin() to service_role;

revoke all on function public.perfil_atendimento() from public;
grant execute on function public.perfil_atendimento() to anon;
grant execute on function public.perfil_atendimento() to authenticated;
grant execute on function public.perfil_atendimento() to service_role;

revoke all on function public.perfil_ativo() from public;
grant execute on function public.perfil_ativo() to anon;
grant execute on function public.perfil_ativo() to authenticated;
grant execute on function public.perfil_ativo() to service_role;

revoke all on function public.perfil_equipe() from public;
grant execute on function public.perfil_equipe() to anon;
grant execute on function public.perfil_equipe() to authenticated;
grant execute on function public.perfil_equipe() to service_role;

revoke all on function public.perfil_supervisao() from public;
grant execute on function public.perfil_supervisao() to anon;
grant execute on function public.perfil_supervisao() to authenticated;
grant execute on function public.perfil_supervisao() to service_role;

revoke all on function public.pessoa_ja_conhecida(p_conversa bigint) from public;
grant execute on function public.pessoa_ja_conhecida(p_conversa bigint) to anon;
grant execute on function public.pessoa_ja_conhecida(p_conversa bigint) to authenticated;
grant execute on function public.pessoa_ja_conhecida(p_conversa bigint) to service_role;

revoke all on function public.placar_liderancas() from public;
grant execute on function public.placar_liderancas() to anon;
grant execute on function public.placar_liderancas() to authenticated;
grant execute on function public.placar_liderancas() to service_role;
grant execute on function public.placar_liderancas() to public;

revoke all on function public.placar_meta(p_eleicao integer) from public;
grant execute on function public.placar_meta(p_eleicao integer) to public;
grant execute on function public.placar_meta(p_eleicao integer) to anon;
grant execute on function public.placar_meta(p_eleicao integer) to authenticated;
grant execute on function public.placar_meta(p_eleicao integer) to service_role;

revoke all on function public.placar_qr() from public;
grant execute on function public.placar_qr() to anon;
grant execute on function public.placar_qr() to authenticated;
grant execute on function public.placar_qr() to service_role;
grant execute on function public.placar_qr() to public;

revoke all on function public.producao_do_dia(p_de date, p_ate date) from public;
grant execute on function public.producao_do_dia(p_de date, p_ate date) to authenticated;
grant execute on function public.producao_do_dia(p_de date, p_ate date) to service_role;

revoke all on function public.producao_janelas() from public;
grant execute on function public.producao_janelas() to authenticated;
grant execute on function public.producao_janelas() to service_role;

revoke all on function public.profiles_nasce_pendente() from public;
grant execute on function public.profiles_nasce_pendente() to anon;
grant execute on function public.profiles_nasce_pendente() to authenticated;
grant execute on function public.profiles_nasce_pendente() to service_role;
grant execute on function public.profiles_nasce_pendente() to public;

revoke all on function public.profiles_trava_privilegio() from public;
grant execute on function public.profiles_trava_privilegio() to anon;
grant execute on function public.profiles_trava_privilegio() to authenticated;
grant execute on function public.profiles_trava_privilegio() to service_role;
grant execute on function public.profiles_trava_privilegio() to public;

revoke all on function public.puxa_etiquetas_pendentes() from public;
grant execute on function public.puxa_etiquetas_pendentes() to anon;
grant execute on function public.puxa_etiquetas_pendentes() to authenticated;
grant execute on function public.puxa_etiquetas_pendentes() to service_role;
grant execute on function public.puxa_etiquetas_pendentes() to public;

revoke all on function public.receber_mensagem(p_telefone text, p_nome text, p_instancia text, p_wa_id text, p_direcao text, p_tipo text, p_texto text, p_resumo text, p_midia_url text, p_midia_mime text, p_duracao integer, p_status text, p_momento timestamp with time zone, p_bruto jsonb, p_municipio_sug text, p_bairro_sug text, p_indicou text) from public;
grant execute on function public.receber_mensagem(p_telefone text, p_nome text, p_instancia text, p_wa_id text, p_direcao text, p_tipo text, p_texto text, p_resumo text, p_midia_url text, p_midia_mime text, p_duracao integer, p_status text, p_momento timestamp with time zone, p_bruto jsonb, p_municipio_sug text, p_bairro_sug text, p_indicou text) to anon;
grant execute on function public.receber_mensagem(p_telefone text, p_nome text, p_instancia text, p_wa_id text, p_direcao text, p_tipo text, p_texto text, p_resumo text, p_midia_url text, p_midia_mime text, p_duracao integer, p_status text, p_momento timestamp with time zone, p_bruto jsonb, p_municipio_sug text, p_bairro_sug text, p_indicou text) to authenticated;
grant execute on function public.receber_mensagem(p_telefone text, p_nome text, p_instancia text, p_wa_id text, p_direcao text, p_tipo text, p_texto text, p_resumo text, p_midia_url text, p_midia_mime text, p_duracao integer, p_status text, p_momento timestamp with time zone, p_bruto jsonb, p_municipio_sug text, p_bairro_sug text, p_indicou text) to service_role;

revoke all on function public.registrar_contato_wa(p_code text) from public;
grant execute on function public.registrar_contato_wa(p_code text) to anon;
grant execute on function public.registrar_contato_wa(p_code text) to authenticated;
grant execute on function public.registrar_contato_wa(p_code text) to service_role;
grant execute on function public.registrar_contato_wa(p_code text) to public;

revoke all on function public.resumo_geral() from public;
grant execute on function public.resumo_geral() to anon;
grant execute on function public.resumo_geral() to authenticated;
grant execute on function public.resumo_geral() to service_role;
grant execute on function public.resumo_geral() to public;

revoke all on function public.sem_sessao() from public;
grant execute on function public.sem_sessao() to anon;
grant execute on function public.sem_sessao() to authenticated;
grant execute on function public.sem_sessao() to service_role;
grant execute on function public.sem_sessao() to public;

revoke all on function public.so_digitos(v text) from public;
grant execute on function public.so_digitos(v text) to anon;
grant execute on function public.so_digitos(v text) to authenticated;
grant execute on function public.so_digitos(v text) to service_role;
grant execute on function public.so_digitos(v text) to public;

revoke all on function public.supervisao_equipe() from public;
grant execute on function public.supervisao_equipe() to authenticated;
grant execute on function public.supervisao_equipe() to service_role;

revoke all on function public.supervisao_esquecidas(p_atendente uuid, p_horas integer) from public;
grant execute on function public.supervisao_esquecidas(p_atendente uuid, p_horas integer) to authenticated;
grant execute on function public.supervisao_esquecidas(p_atendente uuid, p_horas integer) to service_role;

revoke all on function public.supervisao_janelas() from public;
grant execute on function public.supervisao_janelas() to anon;
grant execute on function public.supervisao_janelas() to authenticated;
grant execute on function public.supervisao_janelas() to service_role;
grant execute on function public.supervisao_janelas() to public;

revoke all on function public.supervisao_lista(p_de timestamp with time zone, p_ate timestamp with time zone, p_limite integer, p_pulo integer) from public;
grant execute on function public.supervisao_lista(p_de timestamp with time zone, p_ate timestamp with time zone, p_limite integer, p_pulo integer) to authenticated;
grant execute on function public.supervisao_lista(p_de timestamp with time zone, p_ate timestamp with time zone, p_limite integer, p_pulo integer) to service_role;

revoke all on function public.supervisao_mover(p_conversas bigint[], p_para uuid, p_so_sem_resposta boolean) from public;
grant execute on function public.supervisao_mover(p_conversas bigint[], p_para uuid, p_so_sem_resposta boolean) to authenticated;
grant execute on function public.supervisao_mover(p_conversas bigint[], p_para uuid, p_so_sem_resposta boolean) to service_role;

revoke all on function public.supervisao_total(p_de timestamp with time zone, p_ate timestamp with time zone) from public;
grant execute on function public.supervisao_total(p_de timestamp with time zone, p_ate timestamp with time zone) to authenticated;
grant execute on function public.supervisao_total(p_de timestamp with time zone, p_ate timestamp with time zone) to service_role;

revoke all on function public.tag_alimenta_eixos() from public;
grant execute on function public.tag_alimenta_eixos() to anon;
grant execute on function public.tag_alimenta_eixos() to authenticated;
grant execute on function public.tag_alimenta_eixos() to service_role;
grant execute on function public.tag_alimenta_eixos() to public;

revoke all on function public.tag_do_whatsapp(p_nome text) from public;
grant execute on function public.tag_do_whatsapp(p_nome text) to anon;
grant execute on function public.tag_do_whatsapp(p_nome text) to authenticated;
grant execute on function public.tag_do_whatsapp(p_nome text) to service_role;
grant execute on function public.tag_do_whatsapp(p_nome text) to public;

revoke all on function public.trafego_funil(p_dias integer) from public;
grant execute on function public.trafego_funil(p_dias integer) to authenticated;
grant execute on function public.trafego_funil(p_dias integer) to service_role;

revoke all on function public.trafego_gravar(p jsonb) from public;
grant execute on function public.trafego_gravar(p jsonb) to authenticated;
grant execute on function public.trafego_gravar(p jsonb) to service_role;

revoke all on function public.trafego_registrar_erro(p_conta text, p_nome text, p_erro text) from public;
grant execute on function public.trafego_registrar_erro(p_conta text, p_nome text, p_erro text) to authenticated;
grant execute on function public.trafego_registrar_erro(p_conta text, p_nome text, p_erro text) to service_role;

revoke all on function public.transferir_conversa(p_conversa bigint, p_departamento bigint, p_para_atendente uuid, p_observacao text) from public;
grant execute on function public.transferir_conversa(p_conversa bigint, p_departamento bigint, p_para_atendente uuid, p_observacao text) to anon;
grant execute on function public.transferir_conversa(p_conversa bigint, p_departamento bigint, p_para_atendente uuid, p_observacao text) to authenticated;
grant execute on function public.transferir_conversa(p_conversa bigint, p_departamento bigint, p_para_atendente uuid, p_observacao text) to service_role;

revoke all on function public.unaccent_simples(t text) from public;
grant execute on function public.unaccent_simples(t text) to anon;
grant execute on function public.unaccent_simples(t text) to authenticated;
grant execute on function public.unaccent_simples(t text) to service_role;
grant execute on function public.unaccent_simples(t text) to public;

revoke all on function public.vincular_lideranca(p_codigo text, p_nome text) from public;
grant execute on function public.vincular_lideranca(p_codigo text, p_nome text) to anon;
grant execute on function public.vincular_lideranca(p_codigo text, p_nome text) to authenticated;
grant execute on function public.vincular_lideranca(p_codigo text, p_nome text) to service_role;
grant execute on function public.vincular_lideranca(p_codigo text, p_nome text) to public;

revoke all on function public.votos_por_bairro(p_municipio text, p_eleicao integer) from public;
grant execute on function public.votos_por_bairro(p_municipio text, p_eleicao integer) to public;
grant execute on function public.votos_por_bairro(p_municipio text, p_eleicao integer) to anon;
grant execute on function public.votos_por_bairro(p_municipio text, p_eleicao integer) to authenticated;
grant execute on function public.votos_por_bairro(p_municipio text, p_eleicao integer) to service_role;

revoke all on function public.votos_por_municipio(p_eleicao integer) from public;
grant execute on function public.votos_por_municipio(p_eleicao integer) to public;
grant execute on function public.votos_por_municipio(p_eleicao integer) to anon;
grant execute on function public.votos_por_municipio(p_eleicao integer) to authenticated;
grant execute on function public.votos_por_municipio(p_eleicao integer) to service_role;


-- ══════════════════════════════════════════════════════════════════════════
-- PERMISSÕES DE TABELA
-- ══════════════════════════════════════════════════════════════════════════
--
-- Quem fala com o banco pelo PostgREST é `anon` ou `authenticated`. Sem estas
-- linhas a instalação sobe e o aplicativo leva "permission denied" em tudo — e
-- no banco da Talita elas vieram de uma caixa marcada no painel, não de código.

grant delete, insert, references, select, trigger, truncate, update on public.atendentes to anon;

grant delete, insert, references, select, trigger, truncate, update on public.atendentes to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.atendentes to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.atendimentos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.atendimentos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.atendimentos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.atribuicoes to anon;

grant delete, insert, references, select, trigger, truncate, update on public.atribuicoes to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.atribuicoes to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.base_cache to anon;

grant delete, insert, references, select, trigger, truncate, update on public.base_cache to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.base_cache to service_role;

grant references, trigger, truncate on public.base_pessoas to anon;

grant references, trigger, truncate on public.base_pessoas to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.base_pessoas to service_role;

grant references, trigger, truncate on public.bases_externas to anon;

grant references, trigger, truncate on public.bases_externas to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.bases_externas to service_role;

grant references, trigger, truncate on public.bases_externas_pessoas to anon;

grant references, trigger, truncate on public.bases_externas_pessoas to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.bases_externas_pessoas to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.campanhas_trafego to anon;

grant delete, insert, references, select, trigger, truncate, update on public.campanhas_trafego to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.campanhas_trafego to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.candidato_votos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.candidato_votos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.candidato_votos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.candidatos_dobradinha to anon;

grant delete, insert, references, select, trigger, truncate, update on public.candidatos_dobradinha to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.candidatos_dobradinha to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.carga_atendentes to anon;

grant delete, insert, references, select, trigger, truncate, update on public.carga_atendentes to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.carga_atendentes to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.conexao_eventos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.conexao_eventos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.conexao_eventos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.conjuntos_trafego to anon;

grant delete, insert, references, select, trigger, truncate, update on public.conjuntos_trafego to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.conjuntos_trafego to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.conversa_tags to anon;

grant delete, insert, references, select, trigger, truncate, update on public.conversa_tags to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.conversa_tags to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.conversas to anon;

grant delete, insert, references, select, trigger, truncate, update on public.conversas to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.conversas to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.conversas_creditadas to anon;

grant delete, insert, references, select, trigger, truncate, update on public.conversas_creditadas to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.conversas_creditadas to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.criativos_trafego to anon;

grant delete, insert, references, select, trigger, truncate, update on public.criativos_trafego to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.criativos_trafego to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.ddd_municipio to anon;

grant delete, insert, references, select, trigger, truncate, update on public.ddd_municipio to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.ddd_municipio to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.demandas to anon;

grant delete, insert, references, select, trigger, truncate, update on public.demandas to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.demandas to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.departamento_membros to anon;

grant delete, insert, references, select, trigger, truncate, update on public.departamento_membros to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.departamento_membros to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.departamento_turnos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.departamento_turnos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.departamento_turnos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.departamentos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.departamentos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.departamentos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.departamentos_painel to anon;

grant delete, insert, references, select, trigger, truncate, update on public.departamentos_painel to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.departamentos_painel to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_candidatos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_candidatos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_candidatos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_votos_detalhe to anon;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_votos_detalhe to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_votos_detalhe to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_votos_municipio to anon;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_votos_municipio to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_votos_municipio to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_votos_zona to anon;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_votos_zona to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.eleicao_votos_zona to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.envios_material to anon;

grant delete, insert, references, select, trigger, truncate, update on public.envios_material to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.envios_material to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.estados_br to anon;

grant delete, insert, references, select, trigger, truncate, update on public.estados_br to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.estados_br to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.etiquetas_pendentes to anon;

grant delete, insert, references, select, trigger, truncate, update on public.etiquetas_pendentes to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.etiquetas_pendentes to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.exportacoes to anon;

grant delete, insert, references, select, trigger, truncate, update on public.exportacoes to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.exportacoes to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.fluxo_passos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.fluxo_passos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.fluxo_passos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.fluxo_saidas to anon;

grant delete, insert, references, select, trigger, truncate, update on public.fluxo_saidas to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.fluxo_saidas to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.fluxos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.fluxos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.fluxos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.kit_itens to anon;

grant delete, insert, references, select, trigger, truncate, update on public.kit_itens to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.kit_itens to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.kits to anon;

grant delete, insert, references, select, trigger, truncate, update on public.kits to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.kits to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.kits_prontos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.kits_prontos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.kits_prontos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.liderancas to anon;

grant delete, insert, references, select, trigger, truncate, update on public.liderancas to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.liderancas to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.link_leituras to anon;

grant delete, insert, references, select, trigger, truncate, update on public.link_leituras to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.link_leituras to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.link_lideres to anon;

grant delete, insert, references, select, trigger, truncate, update on public.link_lideres to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.link_lideres to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.links to anon;

grant delete, insert, references, select, trigger, truncate, update on public.links to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.links to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.materiais to anon;

grant delete, insert, references, select, trigger, truncate, update on public.materiais to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.materiais to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.membros_por_setor to anon;

grant delete, insert, references, select, trigger, truncate, update on public.membros_por_setor to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.membros_por_setor to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.mensagens to anon;

grant delete, insert, references, select, trigger, truncate, update on public.mensagens to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.mensagens to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.meta_municipio to anon;

grant delete, insert, references, select, trigger, truncate, update on public.meta_municipio to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.meta_municipio to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.metas_campanha to anon;

grant delete, insert, references, select, trigger, truncate, update on public.metas_campanha to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.metas_campanha to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.metricas_trafego to anon;

grant delete, insert, references, select, trigger, truncate, update on public.metricas_trafego to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.metricas_trafego to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.municipios_ba to anon;

grant delete, insert, references, select, trigger, truncate, update on public.municipios_ba to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.municipios_ba to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.municipios_br to anon;

grant delete, insert, references, select, trigger, truncate, update on public.municipios_br to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.municipios_br to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.numeros to anon;

grant delete, insert, references, select, trigger, truncate, update on public.numeros to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.numeros to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.numeros_painel to anon;

grant delete, insert, references, select, trigger, truncate, update on public.numeros_painel to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.numeros_painel to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.profiles to anon;

grant delete, insert, references, select, trigger, truncate, update on public.profiles to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.profiles to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.redes_fotos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.redes_fotos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.redes_fotos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.redes_perfis to anon;

grant delete, insert, references, select, trigger, truncate, update on public.redes_perfis to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.redes_perfis to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.redes_posts to anon;

grant delete, insert, references, select, trigger, truncate, update on public.redes_posts to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.redes_posts to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.registros_disparo to anon;

grant delete, insert, references, select, trigger, truncate, update on public.registros_disparo to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.registros_disparo to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.tags to anon;

grant delete, insert, references, select, trigger, truncate, update on public.tags to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.tags to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.trabalho_conversa to anon;

grant delete, insert, references, select, trigger, truncate, update on public.trabalho_conversa to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.trabalho_conversa to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.trafego_contas to anon;

grant delete, insert, references, select, trigger, truncate, update on public.trafego_contas to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.trafego_contas to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.trafego_sync to anon;

grant delete, insert, references, select, trigger, truncate, update on public.trafego_sync to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.trafego_sync to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.tse_candidatos to anon;

grant delete, insert, references, select, trigger, truncate, update on public.tse_candidatos to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.tse_candidatos to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.tse_eleicoes to anon;

grant delete, insert, references, select, trigger, truncate, update on public.tse_eleicoes to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.tse_eleicoes to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.tse_projecoes_2026 to anon;

grant delete, insert, references, select, trigger, truncate, update on public.tse_projecoes_2026 to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.tse_projecoes_2026 to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.tse_votos_municipio to anon;

grant delete, insert, references, select, trigger, truncate, update on public.tse_votos_municipio to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.tse_votos_municipio to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.votos_bairro to anon;

grant delete, insert, references, select, trigger, truncate, update on public.votos_bairro to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.votos_bairro to service_role;

grant delete, insert, references, select, trigger, truncate, update on public.votos_candidato to anon;

grant delete, insert, references, select, trigger, truncate, update on public.votos_candidato to authenticated;

grant delete, insert, references, select, trigger, truncate, update on public.votos_candidato to service_role;


-- ══════════════════════════════════════════════════════════════════════════
-- STORAGE
-- ══════════════════════════════════════════════════════════════════════════
--
-- Os baldes de arquivo e quem pode mexer neles. Os dois são PRIVADOS: áudio de
-- campanha e mídia de eleitor não ficam em endereço público, que qualquer um
-- acerta por tentativa.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audios', 'audios', false, 26214400, null)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('conversas', 'conversas', false, 26214400, null)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eleicao', 'eleicao', true, null, array['application/json']::text[])
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eleicoes-fotos', 'eleicoes-fotos', true, null, null)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('urna', 'urna', true, null, array['image/jpeg']::text[])
on conflict (id) do nothing;

drop policy if exists "audios escreve" on storage.objects;
create policy "audios escreve" on storage.objects
  as permissive
  for all to authenticated
  using (((bucket_id = 'audios'::text) AND ( SELECT perfil_supervisao() AS perfil_supervisao)))
  with check (((bucket_id = 'audios'::text) AND ( SELECT perfil_supervisao() AS perfil_supervisao)));

drop policy if exists "audios le" on storage.objects;
create policy "audios le" on storage.objects
  as permissive
  for select to authenticated
  using (((bucket_id = 'audios'::text) AND (( SELECT perfil_atendimento() AS perfil_atendimento) OR ( SELECT perfil_supervisao() AS perfil_supervisao))));

drop policy if exists "midia le" on storage.objects;
create policy "midia le" on storage.objects
  as permissive
  for select to authenticated
  using (((bucket_id = 'conversas'::text) AND perfil_atendimento()));


-- ══════════════════════════════════════════════════════════════════════════
-- TAREFAS AGENDADAS
-- ══════════════════════════════════════════════════════════════════════════
--
-- pg_cron. Mesmo nome substitui a tarefa, então reaplicar não duplica.

select cron.schedule('base-pre-calculada', '*/5 * * * *', 'select public.atualizar_base_cache(false)');

select cron.schedule('faxina-conversa-tags', '15 * * * *', 'vacuum (analyze) public.conversa_tags');

select cron.schedule('faxina-conversas', '10 * * * *', 'vacuum (analyze) public.conversas');

select cron.schedule('faxina-liderancas', '20 * * * *', 'vacuum (analyze) public.liderancas');

select cron.schedule('faxina-mensagens', '40 * * * *', 'vacuum (analyze) public.mensagens');

select cron.schedule('faxina-numeros', '25 * * * *', 'vacuum (analyze) public.numeros');
