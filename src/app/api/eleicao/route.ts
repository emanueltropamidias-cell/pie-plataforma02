import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { nomeDeArquivo, planilha } from "@/lib/planilha";
import {
  aleatorio,
  buscarCandidatos,
  destaque,
  listarCandidatos,
  raioX,
  zonasNaCidade,
  decodificarId,
  ANOS_ELEICAO,
  aptosPorZona,
  apuracaoDaCidade,
  contasDe,
  fichaDe,
  partidoNoEstado,
  perfilDoEleitorado,
  perfilDoEstado,
  perfilPoliticoDe,
  redesDe,
  buscarNoBrasil,
  redesDeVarios,
  quocienteDe,
  trajetoriaDe, anterioresDe, resumoDisputa, locaisNaCidade } from "@/lib/eleicao-arquivos";

// ============================================================================
// API DE DADOS ELEITORAIS (TSE, BRASIL INTEIRO)
// ============================================================================
//
// Lê dos arquivos prontos no Storage (src/lib/eleicao-arquivos.ts), não mais
// das tabelas — o país não cabe no Postgres gratuito.
//
//   ?q=alden&ano=2022&uf=BA[&cargo=…][&exato=1]   busca
//   ?candidatoId=<id>[&uf=MG]                     raio-x (uf = mapa do presidente)
//   ?candidatoId=<id>&municipio=SALVADOR          camada municipal
//     &todos=1   inclui os locais onde o candidato zerou (aba Oportunidades)
//   ?destaque=1&ano=2024&uf=MG[&cargo=…]          o mais votado
//   ?aleatorio=1&ano=2024&uf=MG[&cargo=…][&partido=…]   um qualquer do estado
//   ?lista=1&ano=2022&uf=SP[&cargo][&partido][&resultado][&q][&pagina][&formato=csv]   seletor de candidatos (ou planilha)
//   ?candidatoId=<id>&extra=quociente|contas|trajetoria|anteriores|ficha   abas do painel
//   ?cidade=SALVADOR&ano=2022&uf=BA                apuração e perfil do eleitorado
//   ?partido_estado=1&ano&uf&cargo&sigla[&turno]   aba Partido
//
// O detalhe por LOCAL de votação (bairro) continua no banco, só para as
// cidades-foco: é pequeno e tem consulta própria.
// ────────────────────────────────────────────────────────────────────────────

export async function GET(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erro: "Não autorizado" }, { status: 401 });

  const sp = new URL(request.url).searchParams;
  const idParam = sp.get("candidatoId");
  const id = idParam ? Number(idParam) : NaN;
  const ano = parseInt(sp.get("ano") ?? "2022", 10);
  const uf = sp.get("uf")?.trim().toUpperCase() || null;
  const cargoParam = sp.get("cargo")?.trim().toUpperCase();
  const cargo = cargoParam && cargoParam !== "TODOS" ? cargoParam : null;
  const municipio = sp.get("municipio")?.trim();

  // Abas do painel: cada uma pede só o que vai desenhar.
  const extra = sp.get("extra");
  if (Number.isFinite(id) && extra) {
    const leitor = { quociente: quocienteDe, contas: contasDe, trajetoria: trajetoriaDe, anteriores: anterioresDe, ficha: fichaDe, perfil: perfilPoliticoDe, redes: redesDe }[extra];
    if (!leitor) return NextResponse.json({ erro: "extra desconhecido" }, { status: 400 });
    return NextResponse.json({ dados: await leitor(id) });
  }

  // O resultado da disputa do candidato: vencedor, turnos e mapa.
  if (Number.isFinite(id) && sp.get("disputa") === "1") {
    return NextResponse.json({ dados: await resumoDisputa(id) });
  }

  // Um partido num cargo do estado: votos por cidade e ranking dos partidos.
  const siglaPartido = sp.get("sigla")?.trim();
  if (sp.get("partido_estado") === "1" && uf && cargoParam && siglaPartido) {
    const turno = parseInt(sp.get("turno") ?? "1", 10) || 1;
    return NextResponse.json({ dados: await partidoNoEstado(ano, uf, cargoParam, turno, siglaPartido) });
  }

  // O perfil do eleitorado de todas as cidades do estado (aba Eleitorado).
  if (sp.get("perfil_estado") === "1" && uf) {
    return NextResponse.json({ dados: await perfilDoEstado(ano, uf) });
  }

  // A cidade, sem candidato: comparecimento por cargo e perfil do eleitorado.
  const cidade = sp.get("cidade")?.trim();
  if (cidade && uf) {
    const [apuracao, perfil] = await Promise.all([apuracaoDaCidade(ano, uf, cidade), perfilDoEleitorado(ano, uf, cidade)]);
    return NextResponse.json({ apuracao, perfil });
  }

  // Camada municipal: zonas do arquivo; locais (com bairro) do banco.
  if (Number.isFinite(id) && municipio) {
    const zonas = await zonasNaCidade(id, municipio);
    const { ano: anoC, chave, uf: ufC } = decodificarId(id);
    const ufCidade = ufC === "BR" ? (uf ?? "BA") : ufC;
    const aptosZona = await aptosPorZona(anoC, ufCidade, municipio);
    // Locais de votação dos arquivos (todas as cidades geradas); sem arquivo,
    // cai no detalhe antigo do banco (só Salvador).
    const locaisArq = await locaisNaCidade(id, municipio, ufCidade, sp.get("todos") === "1");
    if (locaisArq)
      return NextResponse.json({
        zonas: zonas.map((z) => ({ ...z, aptos: aptosZona?.[String(z.zona)] ?? null })),
        locais: locaisArq,
        tem_detalhe: true,
      });
    const { data: cand } = await supabase
      .from("eleicao_candidatos")
      .select("id")
      .eq("ano", anoC)
      .eq("sq_candidato", String(Math.floor(chave / 10)))
      .eq("turno", chave % 10)
      .maybeSingle();
    const { data: det } = cand
      ? await supabase.rpc("obter_detalhe_municipio", { p_candidato_id: cand.id, p_municipio: municipio })
      : { data: null };
    return NextResponse.json({
      zonas: zonas.map((z) => ({ ...z, aptos: aptosZona?.[String(z.zona)] ?? null })),
      locais: det?.locais ?? null,
      tem_detalhe: det?.tem_detalhe ?? false,
    });
  }

  const partidoParam = sp.get("partido")?.trim(); // sem maiúscula: a sigla do TSE é "PC do B"
  const partido = partidoParam && partidoParam !== "TODOS" ? partidoParam : null;

  if (sp.get("lista") === "1" && uf) {
    const resultado = (["eleito", "segundo", "suplente", "nao"] as const).find((r) => r === sp.get("resultado")) ?? null;
    const csv = sp.get("formato") === "csv";
    const lista = await listarCandidatos({
      ano,
      uf,
      cargo,
      partido,
      resultado,
      q: sp.get("q"),
      pagina: csv ? 0 : parseInt(sp.get("pagina") ?? "0", 10) || 0,
      // A planilha leva a lista filtrada inteira, não a página da tela.
      porPagina: csv ? 200_000 : undefined,
    });
    if (!csv) return NextResponse.json(lista);
    const texto = planilha(
      ["Nome de urna", "Nome completo", "Número", "Partido", "Cargo", "Onde disputou", "UF", "Ano", "Votos (1º turno)", "Resultado", "Votos (2º turno)", "Resultado final"],
      lista.candidatos.map((c) => [
        c.nome_urna,
        c.nome_completo,
        c.numero,
        c.partido_sigla,
        c.cargo,
        c.nm_ue,
        c.uf,
        c.ano,
        c.total_votos,
        c.situacao,
        c.segundo_turno?.votos ?? null,
        c.segundo_turno?.situacao ?? c.situacao,
      ]),
    );
    return new Response(texto, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${nomeDeArquivo("candidatos", ano, uf, cargo ?? "todos", partido ?? "", resultado ?? "")}"`,
        "Cache-Control": "no-store",
      },
    });
  }

  if (sp.get("aleatorio") === "1" && uf) {
    const idAleatorio = await aleatorio(ano, uf, cargo, partido);
    if (!idAleatorio) return NextResponse.json({ candidato: null });
    return NextResponse.json(await raioX(idAleatorio, uf));
  }

  if (sp.get("destaque") === "1" && uf) {
    const idDestaque = await destaque(ano, uf, cargo, partido);
    if (!idDestaque) return NextResponse.json({ candidato: null });
    return NextResponse.json(await raioX(idDestaque, uf));
  }

  if (Number.isFinite(id)) {
    const r = await raioX(id, uf);
    return r ? NextResponse.json(r) : NextResponse.json({ erro: "Candidato não encontrado" }, { status: 404 });
  }

  const q = sp.get("q")?.trim() ?? "";
  if (!q || !uf) return NextResponse.json({ candidatos: [] });

  // Brasil inteiro (busca da área Redes): só 2022 e 2026, ver buscarNoBrasil.
  if (uf === "TODOS") {
    if (ano === 2024) return NextResponse.json({ candidatos: [], aviso: "Em 2024, escolha o estado." });
    const candidatos = await buscarNoBrasil(q, ano);
    return NextResponse.json({ candidatos, redes: sp.get("redes") === "1" ? await redesDeVarios(candidatos.map((c) => c.id)) : undefined });
  }

  const candidatos = await buscarCandidatos({ q, ano, uf, cargo });
  if (candidatos.length || sp.get("exato") === "1")
    return NextResponse.json({ candidatos, redes: sp.get("redes") === "1" ? await redesDeVarios(candidatos.map((c) => c.id)) : undefined });

  // Não achou com os filtros: tenta as outras eleições do mesmo estado (ex.:
  // "Capitão Alden" digitado com 2024 selecionado).
  for (const outro of ANOS_ELEICAO.filter((a) => a !== ano).reverse()) {
    const achados = await buscarCandidatos({ q, ano: outro, uf });
    if (achados.length)
      return NextResponse.json({
        candidatos: achados,
        aviso: "Candidatos encontrados em outras eleições ou cargos disponíveis.",
      });
  }
  return NextResponse.json({ candidatos: [] });
}
