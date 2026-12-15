-- Fecha as funções que qualquer visitante podia chamar sem login.
--
-- Revisão de segurança de 15/12/2026, antes dos anúncios. Medido no banco:
-- 45 funções SECURITY DEFINER (rodam com o poder do dono, passando por cima do
-- RLS) tinham EXECUTE para `anon`. Tirando os gatilhos, que não se chamam de
-- fora, sobraram 18 que NÃO conferem quem chama (e mais 9 que conferem,
-- mas aceitam qualquer conta comum até a 0065 — revisão da tarde) (sem auth.uid(), sem
-- perfil_*()). Qualquer um com a chave pública — que está no navegador de todo
-- visitante — podia, por /rest/v1/rpc/<função>:
--   · gravar mensagem e criar conversa  (receber_mensagem, conversa_do_telefone)
--   · mudar quem atende                 (atribuir_conversa)
--   · ler dados de uma pessoa           (pessoa_ja_conhecida)
--   · cadastrar lead, fundir contato, mexer em etiqueta e conexão do WhatsApp…
--
-- Nenhuma é usada pelo ManuFlow: o código só chama perfil_equipe e
-- obter_detalhe_municipio. São da plataforma de campanha (atendimento por
-- WhatsApp), de onde este banco nasceu. Quem precisar delas no futuro (um
-- webhook) usa a chave de serviço, que continua podendo.
--
-- O EXECUTE sai de PUBLIC também: função nasce com EXECUTE para PUBLIC no
-- Postgres, e anon herdaria por ali mesmo sem o grant direto.
--
-- NÃO entram aqui is_admin, perfil_* e minha_subarvore: as políticas de RLS os
-- chamam com o papel de quem consulta, e tirar o EXECUTE faria a consulta dar
-- erro em vez de voltar vazia.

do $$
declare
  f record;
begin
  for f in
    select p.oid::regprocedure as assinatura
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname in (
        'aplicar_pendentes', 'atribuir_conversa', 'audio_usado', 'cadastrar_lead_publico',
        'conversa_do_telefone', 'eleicao_cobertura', 'etiqueta_do_whatsapp', 'fundir_lid',
        'kit_usado', 'lider_por_code', 'lideranca_por_code', 'marcar_conexao',
        'material_pode_sair', 'material_saiu', 'nome_lideranca_por_code', 'pessoa_ja_conhecida',
        'receber_mensagem', 'registrar_contato_wa',
        -- as 9 abaixo conferem perfil_*() por dentro, mas toda conta comum
        -- conta como equipe até a 0065; e nenhuma é usada pelo ManuFlow.
        'assumir_conversa', 'cadastrar_manual', 'cadastros_de_hoje', 'conferir_telefone',
        'confirmar_cadastro', 'conta_de_lideranca', 'editar_cadastro', 'transferir_conversa',
        'vincular_lideranca'
      )
  loop
    execute format('revoke execute on function %s from public, anon, authenticated', f.assinatura);
    execute format('grant execute on function %s to service_role', f.assinatura);
  end loop;
end $$;

-- Conferência: nenhuma das 27 pode mais ser chamada por visitante nem por
-- usuário logado comum. Tem que voltar zero linhas.
select p.proname as ainda_aberta
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'aplicar_pendentes', 'atribuir_conversa', 'audio_usado', 'cadastrar_lead_publico',
    'conversa_do_telefone', 'eleicao_cobertura', 'etiqueta_do_whatsapp', 'fundir_lid',
    'kit_usado', 'lider_por_code', 'lideranca_por_code', 'marcar_conexao',
    'material_pode_sair', 'material_saiu', 'nome_lideranca_por_code', 'pessoa_ja_conhecida',
    'receber_mensagem', 'registrar_contato_wa',
    'assumir_conversa', 'cadastrar_manual', 'cadastros_de_hoje', 'conferir_telefone',
    'confirmar_cadastro', 'conta_de_lideranca', 'editar_cadastro', 'transferir_conversa',
    'vincular_lideranca'
  )
  and (has_function_privilege('anon', p.oid, 'EXECUTE') or has_function_privilege('authenticated', p.oid, 'EXECUTE'));
