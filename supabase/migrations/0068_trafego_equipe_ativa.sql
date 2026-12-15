-- Completa a 0065: as políticas "equipe ativa" do tráfego.
--
-- Aplicada a 0065 em 15/12/2026, a conferência dela devolveu 8 linhas em vez
-- de zero. A 0065 apertou as políticas "ler/criar/editar" do tráfego, mas cada
-- tabela tinha OUTRA política, "<tabela> equipe ativa", FOR ALL, com
-- perfil_ativo() — qualquer conta ativa. Políticas permissivas se somam (basta
-- uma deixar), então o aperto não valia nada: qualquer conta seguia lendo,
-- gravando e APAGANDO campanhas, conjuntos, criativos, metas, métricas e o
-- trafego_sync.
--
-- Agora valem só para a equipe (perfil_equipe() = admin ativo, desde a 0065).
--
-- redes_fotos, redes_posts e redes_perfis continuam com perfil_ativo() de
-- propósito: são o Instagram público dos políticos, mostrado na aba Perfil a
-- quem tem conta.

alter policy "campanhas_trafego equipe ativa" on public.campanhas_trafego
  using (public.perfil_equipe()) with check (public.perfil_equipe());
alter policy "conjuntos_trafego equipe ativa" on public.conjuntos_trafego
  using (public.perfil_equipe()) with check (public.perfil_equipe());
alter policy "criativos_trafego equipe ativa" on public.criativos_trafego
  using (public.perfil_equipe()) with check (public.perfil_equipe());
alter policy "metas_campanha equipe ativa" on public.metas_campanha
  using (public.perfil_equipe()) with check (public.perfil_equipe());
alter policy "metricas_trafego equipe ativa" on public.metricas_trafego
  using (public.perfil_equipe()) with check (public.perfil_equipe());
alter policy "trafego_sync equipe ativa" on public.trafego_sync
  using (public.perfil_equipe()) with check (public.perfil_equipe());

-- Conferência (a da 0065, corrigida para olhar também o with_check e para
-- deixar de fora as três tabelas de rede social). Tem que voltar zero linhas.
select tablename, policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and (qual ~ 'perfil_ativo\(\)' or with_check ~ 'perfil_ativo\(\)' or qual ~ '^\(auth\.uid\(\) IS NOT NULL\)$')
  and tablename not in ('redes_perfis', 'redes_fotos', 'redes_posts');
