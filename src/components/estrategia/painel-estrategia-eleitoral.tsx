"use client";

import { useState, useEffect, useRef, useTransition } from "react";
import Link from "next/link";
import {
  Search,
  Check,
  Sparkles,
  Map as IconeMapa,
  Scale,
  GitCompare,
  History,
  Wallet,
  ExternalLink,
  Download,
  Flag,
} from "lucide-react";
import { MapaBrasil } from "@/components/estrategia/mapa-brasil";
import { MapaVotos, type BaseCidade, type MedidaMapa } from "@/components/estrategia/mapa-votos";
import { DetalheMunicipioEstrategia } from "@/components/estrategia/detalhe-municipio-estrategia";
import { AbaEleicao } from "@/components/estrategia/aba-eleicao";
import { AbaComparar } from "@/components/estrategia/aba-comparar";
import { AbaTrajetoria } from "@/components/estrategia/aba-trajetoria";
import { AbaGastos } from "@/components/estrategia/aba-gastos";
import { AbaPerguntar } from "@/components/estrategia/aba-perguntar";
import { AbaPartido } from "@/components/estrategia/aba-partido";
import { SeloResultado, fmt, pct } from "@/components/estrategia/comum";
import { CARGOS_PROPORCIONAIS, chave, fotoDoCandidato, ondeDisputa } from "@/lib/eleicao";
import { municipiosDaUf } from "@/lib/estados";
import { nomeDeArquivo, planilha } from "@/lib/planilha";
import { UF_INICIAL } from "@/lib/site";
import UFS from "@/lib/ufs.json";
import APELIDOS_MUNICIPIOS from "@/lib/municipios-apelidos.json";
import { ResumoDisputaEleicao } from "@/components/estrategia/resumo-disputa";
import { FotoUrna, ROTULO_RESULTADO, SeletorCandidatos, type ContagemResultados } from "@/components/estrategia/seletor-candidatos";

// Central de Estratégia: os dados do TSE de 2022, 2024 e 2026, Brasil inteiro.
//
// ── SÓ DADOS PÚBLICOS (10/12/2026) ──────────────────────────────────────────
//
// Tudo aqui vem dos dados abertos do TSE e vale igual para qualquer pessoa.

export interface CandidatoBusca {
  id: number;
  ano: number;
  turno: number;
  uf: string;
  cargo: string;
  numero: number;
  sq_candidato: string | null;
  nm_ue?: string | null;
  nome_urna: string;
  nome_completo: string;
  partido_sigla: string;
  situacao: string;
  foto_url: string | null;
  /** Quem disputou o 2º turno: o resultado final e os votos da 2ª volta. */
  segundo_turno?: { id: number; situacao: string; votos: number } | null;
}

export interface RaioXCandidato {
  candidato: CandidatoBusca & {
    total_votos: number;
    municipios_com_voto: number;
  };
  votos_por_municipio: Record<string, number>;
  /** Total por estado — o presidente tem voto em todos. */
  votos_por_uf?: Record<string, number>;
  top_municipios: Array<{
    municipio: string;
    votos: number;
    codigo_tse: string;
  }>;
  /** Eleitores e válidos do cargo por município (null = ainda não importado). */
  base_por_municipio?: Record<string, BaseCidade> | null;
  totais_unidade?: BaseCidade | null;
}

export interface CoberturaEleicao {
  ano: number;
  uf: string;
  candidaturas: number;
  municipios: number;
}

const ESTADOS_BR = [{ uf: "BR", nome: "Brasil (Visão Nacional)" }, ...UFS];
const ANOS = [2026, 2024, 2022];
const MUNICIPAIS = new Set(["PREFEITO", "VEREADOR"]);

type Aba = "mapa" | "eleicao" | "partido" | "comparar" | "trajetoria" | "gastos" | "perguntar";

const ABAS: { id: Aba; rotulo: string; icone: typeof IconeMapa }[] = [
  { id: "mapa", rotulo: "Votos", icone: IconeMapa },
  { id: "eleicao", rotulo: "Eleição", icone: Scale },
  { id: "partido", rotulo: "Partido", icone: Flag },
  { id: "comparar", rotulo: "Comparar", icone: GitCompare },
  { id: "trajetoria", rotulo: "Trajetória", icone: History },
  { id: "gastos", rotulo: "Gastos", icone: Wallet },
  { id: "perguntar", rotulo: "Perguntar", icone: Sparkles },
];

const MEDIDAS: { id: MedidaMapa; rotulo: string }[] = [
  { id: "votos", rotulo: "Votos" },
  { id: "eleitorado", rotulo: "% eleitorado" },
  { id: "validos", rotulo: "% válidos" },
];

// Seletor sem moldura, dentro da pílula de filtros ("em Bahia", "para Governador").
const SELECT = "h-10 min-w-0 flex-1 cursor-pointer bg-transparent text-[12.5px] font-semibold text-tinta-900 outline-none sm:h-9 sm:flex-none";
const SELECT_LISTA =
  "h-10 min-w-0 flex-1 rounded-full border border-tinta-200 bg-white px-3 text-[12.5px] font-semibold text-tinta-700 outline-none transition hover:border-tinta-300 focus:border-tema sm:h-9 sm:flex-none";

// "Eleições na Bahia", "no Rio de Janeiro", "em São Paulo".
const PREPOSICAO: Record<string, string> = Object.fromEntries([
  ...["BA", "PB"].map((u) => [u, "na"]),
  ...["BR", "AC", "AP", "AM", "CE", "DF", "ES", "MA", "MT", "MS", "PA", "PR", "PI", "RJ", "RN", "RS", "TO"].map((u) => [u, "no"]),
]);

export function PainelEstrategiaEleitoral({
  candidatoInicial,
  cobertura,
  abaInicial,
}: {
  candidatoInicial: RaioXCandidato;
  cobertura?: CoberturaEleicao[] | null;
  /** `?aba=quociente` no endereço abre direto na aba (link para mandar). */
  abaInicial?: string;
}) {
  const [raioX, setRaioX] = useState<RaioXCandidato>(candidatoInicial);
  // Escolher alguém no resumo da disputa leva a tela até o candidato.
  const refCandidato = useRef<HTMLElement>(null);

  // Filtros
  const [anoFiltro, setAnoFiltro] = useState<number>(raioX.candidato.ano || 2022);
  const [cargoFiltro, setCargoFiltro] = useState<string>("TODOS");
  const [ufFiltro, setUfFiltro] = useState<string>(raioX.candidato.uf || "BA");
  const [partidoFiltro, setPartidoFiltro] = useState<string>("TODOS");

  // Cargos e partidos que EXISTEM no estado e eleição abertos, vindos do
  // seletor de candidatos. Antes eram 30 partidos escritos à mão.
  const [opcoes, setOpcoes] = useState<{
    cargos: { valor: string; n: number }[];
    partidos: { valor: string; n: number }[];
    resultados: ContagemResultados;
  }>({
    cargos: [],
    partidos: [],
    resultados: { eleito: 0, segundo: 0, suplente: 0, nao: 0 },
  });
  // Filtro da lista de candidatos por resultado (eleitos, suplentes…).
  const [resultadoFiltro, setResultadoFiltro] = useState<string>("TODOS");

  // Camadas de navegação e abas
  // Prefeito e vereador abrem na própria cidade: o mapa do estado teria uma
  // cidade pintada e o resto vazio.
  const cidadeDe = (r: RaioXCandidato) => (MUNICIPAIS.has(r.candidato.cargo) ? (Object.keys(r.votos_por_municipio)[0] ?? null) : null);
  const [camada, setCamada] = useState<"brasil" | "estado" | "municipio">(
    raioX.candidato.uf === "BR" ? "brasil" : cidadeDe(raioX) ? "municipio" : "estado",
  );
  const [municipioSelecionado, setMunicipioSelecionado] = useState<string | null>(cidadeDe(raioX));
  const [aba, setAba] = useState<Aba>(() => {
    const a = abaInicial === "quociente" || abaInicial === "disputa" ? "eleicao" : abaInicial;
    return ABAS.some((x) => x.id === a) ? (a as Aba) : "mapa";
  });
  const [medida, setMedida] = useState<MedidaMapa>("votos");

  // Busca e autocomplete
  const [busca, setBusca] = useState("");
  const [sugestoesBrutas, setSugestoes] = useState<CandidatoBusca[]>([]);
  const [menuAberto, setMenuAberto] = useState(false);
  const [, startTransition] = useTransition();
  const sugestoes = busca.trim().length >= 2 ? sugestoesBrutas : [];


  // Cobertura do TSE
  const semCobertura = !cobertura;
  const ufsDeAno = (a: number) =>
    semCobertura ? UFS.map((u) => u.uf) : cobertura.filter((c) => c.ano === a).map((c) => c.uf);
  const ufsDoAno = ufsDeAno(anoFiltro);

  // Cargos: os que existem no estado/eleição (do seletor); enquanto ele não
  // responde, a lista padrão do tipo de eleição.
  const opcoesCargos =
    anoFiltro % 4 === 0
      ? [
          { valor: "TODOS", rotulo: "Todos os Cargos Municipais" },
          { valor: "PREFEITO", rotulo: "Prefeito" },
          { valor: "VEREADOR", rotulo: "Vereador" },
        ]
      : [
          { valor: "TODOS", rotulo: "Todos os Cargos Gerais" },
          { valor: "DEPUTADO ESTADUAL", rotulo: "Deputado Estadual" },
          { valor: "DEPUTADO FEDERAL", rotulo: "Deputado Federal" },
          { valor: "SENADOR", rotulo: "Senador" },
          { valor: "GOVERNADOR", rotulo: "Governador" },
          { valor: "PRESIDENTE", rotulo: "Presidente" },
        ];
  const rotuloCargo = (c: string) => c.charAt(0) + c.slice(1).toLowerCase();
  const cargosDaTela = opcoes.cargos.length
    ? [
        { valor: "TODOS", rotulo: "Todos os cargos" },
        ...opcoes.cargos.map((c) => ({ valor: c.valor, rotulo: `${rotuloCargo(c.valor)} (${c.n})` })),
      ]
    : opcoesCargos;

  // Busca inteligente via API
  useEffect(() => {
    if (!busca || busca.trim().length < 2) return;
    const timer = setTimeout(async () => {
      try {
        const urlParams = new URLSearchParams({ q: busca.trim(), ano: String(anoFiltro), uf: ufFiltro });
        if (cargoFiltro !== "TODOS") urlParams.set("cargo", cargoFiltro);
        const res = await fetch(`/api/eleicao?${urlParams.toString()}`);
        const data = await res.json();
        let list: CandidatoBusca[] = data.candidatos || [];
        if (partidoFiltro !== "TODOS") list = list.filter((c) => c.partido_sigla?.toUpperCase() === partidoFiltro);
        setSugestoes(list);
        setMenuAberto(true);
      } catch (err) {
        console.error("Erro ao buscar candidatos:", err);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [busca, anoFiltro, ufFiltro, cargoFiltro, partidoFiltro]);

  async function selecionarCandidato(cand: CandidatoBusca) {
    setMenuAberto(false);
    setBusca("");
    try {
      const p = new URLSearchParams({ candidatoId: String(cand.id) });
      // Presidente: o mapa segue no estado aberto.
      if (cand.uf === "BR" && ufFiltro !== "BR") p.set("uf", ufFiltro);
      const res = await fetch(`/api/eleicao?${p}`);
      abrirRaioX(await res.json(), undefined, cand.uf === "BR" ? ufFiltro : undefined);
      refCandidato.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (err) {
      console.error("Erro ao carregar raio-x do candidato:", err);
    }
  }

  function abrirRaioX(data: RaioXCandidato | null, camadaDestino?: "brasil" | "estado", ufMapa?: string) {
    if (!data?.candidato) return;
    startTransition(() => {
      setRaioX(data);
      setAnoFiltro(data.candidato.ano);
      // Presidente é do "BR", mas o mapa estadual precisa de um estado.
      setUfFiltro(ufMapa ?? data.candidato.uf);
      setCargoFiltro(data.candidato.cargo);
      const cidade = cidadeDe(data);
      setCamada(cidade ? "municipio" : (camadaDestino ?? (data.candidato.cargo === "PRESIDENTE" && !ufMapa ? "brasil" : "estado")));
      setMunicipioSelecionado(cidade);
    });
    // A URL guarda o candidato aberto: dá para mandar o link para alguém.
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("c", String(data.candidato.id));
      window.history.replaceState(null, "", url);
    } catch {
      /* sem window (render no servidor) */
    }
  }

  // O mais votado do estado aberto, na eleição (e cargo/partido) do filtro.
  // Trocar de estado, ano, cargo ou partido abre quem ganhou ali — antes abria
  // um candidato sorteado, e quem chegava na tela caía num desconhecido.
  async function abrirDestaque(o: { ano: number; uf: string; cargo: string; partido?: string }) {
    const d = new URLSearchParams({ destaque: "1", ano: String(o.ano), uf: o.uf });
    if (o.cargo !== "TODOS") d.set("cargo", o.cargo);
    if (o.partido && o.partido !== "TODOS") d.set("partido", o.partido);
    try {
      const r = await (await fetch(`/api/eleicao?${d}`)).json();
      if (r?.candidato) return abrirRaioX(r, o.uf === "BR" ? "brasil" : "estado", o.uf === "BR" ? undefined : o.uf);
      // O cargo pedido não existe ali (ex.: governador em 2024): qualquer um.
      if (o.cargo !== "TODOS" || o.partido) return abrirDestaque({ ano: o.ano, uf: o.uf, cargo: "TODOS" });
    } catch (err) {
      console.error("Erro ao abrir o mais votado:", err);
    }
  }

  function trocarEleicao(novoAno: number, novoCargo: string) {
    if (novoAno !== anoFiltro) setResultadoFiltro("TODOS");
    setAnoFiltro(novoAno);
    setCargoFiltro(novoCargo);
    const uf = ufsDeAno(novoAno).includes(ufFiltro) || ufFiltro === "BR" ? ufFiltro : UF_INICIAL;
    // Presidente escolhido dentro de um estado: o mais votado do Brasil, com o
    // mapa no estado aberto (a API busca no índice nacional).
    return abrirDestaque({ ano: novoAno, uf, cargo: novoCargo, partido: partidoFiltro });
  }

  function trocarPartido(partido: string) {
    setPartidoFiltro(partido);
    if (partido !== "TODOS" && raioX.candidato.partido_sigla !== partido)
      abrirDestaque({ ano: anoFiltro, uf: ufFiltro, cargo: cargoFiltro, partido });
  }

  function transitarParaEstado(uf: string) {
    setMunicipioSelecionado(null);
    setPartidoFiltro("TODOS");
    if (uf === "BR") {
      setCamada("brasil");
      return abrirDestaque({ ano: anoFiltro, uf: "BR", cargo: "TODOS" });
    }
    setUfFiltro(uf);
    setCamada("estado");
    // Presidente aberto: ver o mesmo presidente no estado clicado.
    if (raioX.candidato.uf === "BR") {
      return fetch(`/api/eleicao?candidatoId=${raioX.candidato.id}&uf=${uf}`)
        .then((r) => r.json())
        .then((r) => abrirRaioX(r, "estado", uf))
        .catch(() => undefined);
    }
    const cargo = cargoFiltro === "PRESIDENTE" ? "TODOS" : cargoFiltro;
    return abrirDestaque({ ano: anoFiltro, uf, cargo });
  }

  function transitarParaMunicipio(mun: string) {
    setMunicipioSelecionado(mun);
    setCamada("municipio");
    setAba("mapa");
  }

  // O estado que o mapa mostra: o do candidato, ou o escolhido para o presidente.
  const ufMapa = raioX.candidato.uf === "BR" ? (ufFiltro === "BR" ? UF_INICIAL : ufFiltro) : raioX.candidato.uf;

  const APELIDOS_UF = (APELIDOS_MUNICIPIOS as Record<string, Record<string, string>>)[ufMapa] ?? {};

  // O mapa manda o nome como está na malha ("Salvador"); os votos vêm com o
  // nome do TSE ("SALVADOR"). Comparar literal abria a cidade com zero votos.
  const municipioNoBanco = municipioSelecionado
    ? (Object.keys({ ...(raioX.base_por_municipio ?? {}), ...raioX.votos_por_municipio }).find((m) => {
        const k = chave(m);
        const alvo = chave(municipioSelecionado);
        return k === alvo || APELIDOS_UF[k] === alvo; // malha com nome antigo
      }) ?? municipioSelecionado.toUpperCase())
    : null;

  const posicaoNoRanking = municipioNoBanco
    ? Object.entries(raioX.votos_por_municipio)
        .sort((a, b) => b[1] - a[1])
        .findIndex(([m]) => m === municipioNoBanco) + 1 || undefined
    : undefined;

  // ── Cálculos do candidato ativo (no estado do mapa) ──────────────────────
  const c = raioX.candidato;
  const municipal = MUNICIPAIS.has(c.cargo);
  const votosNoMapa = Object.values(raioX.votos_por_municipio).reduce((s, v) => s + v, 0);
  const totalVotos = c.uf === "BR" ? votosNoMapa : c.total_votos || 0;
  const cidadesComVoto = Object.values(raioX.votos_por_municipio).filter((v) => v > 0).length;
  const top10 = raioX.top_municipios.slice(0, 10);
  const top5 = top10.slice(0, 5);
  const votosTop10 = top10.reduce((s, m) => s + m.votos, 0);
  const concentracao = votosNoMapa > 0 ? (votosTop10 / votosNoMapa) * 100 : 0;
  const maiorVotoTopo = top5[0]?.votos || 1;
  const municipiosDaUfMapa = municipiosDaUf(ufMapa);
  const presenca = municipiosDaUfMapa ? (cidadesComVoto / municipiosDaUfMapa) * 100 : null;
  const tot = raioX.totais_unidade ?? null;
  const pctValidos = tot?.validos ? (votosNoMapa / tot.validos) * 100 : null;
  const pctEleitorado = tot?.aptos ? (votosNoMapa / tot.aptos) * 100 : null;
  const base = raioX.base_por_municipio ?? null;


  // A votação do candidato aberto, cidade a cidade, em planilha.
  function baixarVotosPorCidade() {
    const linhas = Object.entries(raioX.votos_por_municipio)
      .sort((a, b) => b[1] - a[1])
      .map(([m, v]) => {
        const b = base?.[m];
        return [
          m,
          v,
          votosNoMapa ? +((v / votosNoMapa) * 100).toFixed(2) : null,
          b?.aptos ?? null,
          b?.aptos ? +((v / b.aptos) * 100).toFixed(2) : null,
          b?.validos ?? null,
          b?.validos ? +((v / b.validos) * 100).toFixed(2) : null,
        ];
      });
    const texto = planilha(
      ["Município", "Votos", "% da votação do candidato", "Eleitores aptos", "% do eleitorado", "Votos válidos do cargo", "% dos válidos"],
      linhas,
    );
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([texto], { type: "text/csv;charset=utf-8" }));
    a.download = nomeDeArquivo("votos", c.nome_urna, c.cargo, c.ano, ufMapa);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  // A disputa do candidato aberto (majoritário): o resumo só recarrega quando
  // ela muda, não a cada candidato escolhido dentro dela.
  const majoritario = !CARGOS_PROPORCIONAIS.has(c.cargo);
  const chaveDisputa = `${c.ano}|${c.uf}|${c.cargo}|${c.nm_ue}`;
  const nomeLugar = ufFiltro === "BR" ? "Brasil" : (UFS.find((u) => u.uf === ufFiltro)?.nome ?? ufFiltro);

  return (
    <div className="space-y-5">
      {/* ── 1. TÍTULO E FILTROS ─────────────────────────────────────────── */}
      <header className="flex flex-col gap-4 2xl:flex-row 2xl:items-end 2xl:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-tinta-500">Dados eleitorais · fonte TSE</p>
          <h1 className="mt-1.5 text-[32px] font-bold leading-[1.05] tracking-[-0.035em] text-tinta-900 sm:text-[40px]">
            Eleições {PREPOSICAO[ufFiltro] ?? "em"} {nomeLugar}
          </h1>
        </div>

        {/* No celular cada controle ocupa a linha inteira: lado a lado, os 16px
            que o celular força nos campos cortavam o texto dos seletores. */}
        <div className="grid grid-cols-1 gap-1.5 rounded-[18px] border border-tinta-200 bg-white p-1.5 sm:flex sm:w-fit sm:flex-wrap sm:items-center sm:rounded-full">
          <div className="grid grid-cols-3 gap-0.5 rounded-full bg-tinta-50 p-0.5 sm:inline-flex" role="group" aria-label="Ano da eleição">
            {ANOS.map((ano) => (
              <button
                key={ano}
                type="button"
                aria-pressed={anoFiltro === ano}
                onClick={() => trocarEleicao(ano, "TODOS")}
                className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-semibold transition-colors ${
                  anoFiltro === ano ? "bg-tema text-white" : "text-tinta-500 hover:text-tinta-900"
                }`}
              >
                {ano}
              </button>
            ))}
          </div>

          <label className="flex min-w-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] text-tinta-500">
            em
            <select value={ufFiltro} onChange={(e) => transitarParaEstado(e.target.value)} className={SELECT}>
              {ESTADOS_BR.map((e) => (
                <option key={e.uf} value={e.uf}>
                  {e.uf === "BR" ? "Brasil" : e.nome}
                </option>
              ))}
            </select>
          </label>

          <label className="flex min-w-0 items-center gap-1.5 rounded-full px-3 text-[12.5px] text-tinta-500">
            para
            <select
              value={cargosDaTela.some((o) => o.valor === cargoFiltro) ? cargoFiltro : "TODOS"}
              onChange={(e) => trocarEleicao(anoFiltro, e.target.value)}
              className={SELECT}
            >
              {cargosDaTela.map((o) => (
                <option key={o.valor} value={o.valor}>
                  {o.rotulo}
                </option>
              ))}
            </select>
          </label>

          <div className="relative w-full sm:w-60">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-tinta-400" />
            <input
              type="text"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              onFocus={() => sugestoes.length > 0 && setMenuAberto(true)}
              placeholder="Buscar candidato"
              className="h-10 w-full rounded-full bg-tinta-50 pl-8 pr-3 text-[12.5px] outline-none transition focus:bg-tinta-100 sm:h-9"
            />
            {menuAberto && sugestoes.length > 0 && (
              <div className="absolute right-0 top-11 z-50 max-h-80 w-full min-w-[300px] overflow-y-auto rounded-2xl border border-tinta-200 bg-white p-1.5 shadow-[0_16px_40px_rgba(22,32,31,0.14)]">
                {sugestoes.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => selecionarCandidato(s)}
                    className="flex w-full items-center gap-3 rounded-xl p-2 text-left transition hover:bg-tinta-50"
                  >
                    <FotoUrna src={fotoDoCandidato(s)} nome={s.nome_urna} tamanho={40} />
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <span className="truncate text-[13px] font-semibold text-tinta-900">{s.nome_urna}</span>
                        <span className="shrink-0 text-[11px] text-tinta-500">
                          {s.partido_sigla} · {s.numero}
                        </span>
                      </div>
                      <span className="block truncate text-[11.5px] text-tinta-500">
                        {s.cargo.toLowerCase()} · {ondeDisputa(s)} · {s.ano}
                      </span>
                    </div>
                    {s.id === c.id && <Check size={14} className="shrink-0 text-tema" />}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── 2. O RESULTADO DA DISPUTA (só majoritário) ──────────────────── */}
      {majoritario && (
        <ResumoDisputaEleicao candidatoId={c.id} chaveDisputa={chaveDisputa} idAtual={c.id} onEscolher={selecionarCandidato} />
      )}

      {/* ── 3. O CANDIDATO ABERTO ───────────────────────────────────────── */}
      <section ref={refCandidato} className="scroll-mt-4 space-y-4">
        <div className="flex flex-col gap-4 rounded-[20px] border border-tinta-200 bg-white p-5 sm:p-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <FotoUrna key={c.id} src={fotoDoCandidato(c)} nome={c.nome_urna} tamanho={72} />
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-500">
                {c.cargo.toLowerCase()} · {ondeDisputa(c)} · {c.ano}
                {c.turno === 2 ? " · 2º turno" : ""}
              </p>
              <h2 className="mt-1 break-words text-[24px] font-bold leading-tight tracking-[-0.03em] text-tinta-900 sm:text-[28px]">
                {c.nome_urna}
              </h2>
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12.5px] text-tinta-500">
                <span className="font-semibold text-tinta-700">
                  {c.partido_sigla} · {c.numero}
                </span>
                <SeloResultado situacao={c.situacao} segundo={c.segundo_turno} />
                <span>
                  <b className="tabular font-semibold text-tinta-900">{fmt(c.total_votos)}</b> votos
                  {c.uf === "BR" ? " no Brasil" : ""}
                  {c.segundo_turno && (
                    <>
                      {" "}no 1º turno e <b className="tabular font-semibold text-tinta-900">{fmt(c.segundo_turno.votos)}</b> no 2º
                    </>
                  )}
                  {pctValidos !== null && c.uf !== "BR" && (
                    <>
                      {" "}· <b className="font-semibold text-tinta-900">{pct(pctValidos)}</b> dos válidos
                    </>
                  )}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {/* Troca de turno. O id do 1º turno é o do 2º menos um (o turno é o
                último dígito — src/lib/eleicao-arquivos.ts, codificarId). */}
            {(c.segundo_turno || c.turno === 2) && (
              <div className="inline-flex rounded-full border border-tinta-200 bg-tinta-50 p-0.5" role="group" aria-label="Turno">
                {[1, 2].map((t) => {
                  const ativo = c.turno === t;
                  const alvo = t === 1 ? (c.turno === 2 ? c.id - 1 : c.id) : (c.segundo_turno?.id ?? c.id);
                  return (
                    <button
                      key={t}
                      type="button"
                      aria-pressed={ativo}
                      disabled={ativo}
                      onClick={() => selecionarCandidato({ ...c, id: alvo })}
                      className={`rounded-full px-3.5 py-1 text-[12px] font-semibold transition-colors ${
                        ativo ? "bg-tinta-800 text-white" : "text-tinta-500 hover:text-tinta-900"
                      }`}
                    >
                      {t}º turno
                    </button>
                  );
                })}
              </div>
            )}
            <Link
              href={`/candidato/${c.id}`}
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full border border-tinta-200 px-3.5 py-1.5 text-[12px] font-semibold text-tinta-700 transition-colors hover:border-tinta-300 hover:text-tinta-900"
            >
              Página pública <ExternalLink size={12} />
            </Link>
          </div>
        </div>

        <nav className="flex gap-1 overflow-x-auto rounded-full border border-tinta-200 bg-white p-1" aria-label="Análises do candidato">
          {ABAS.map(({ id, rotulo, icone: Icone }) => (
            <button
              key={id}
              onClick={() => {
                setAba(id);
                try {
                  const url = new URL(window.location.href);
                  url.searchParams.set("aba", id);
                  window.history.replaceState(null, "", url);
                } catch {
                  /* sem window */
                }
              }}
              aria-current={aba === id ? "page" : undefined}
              className={`flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2 text-[13px] font-semibold transition-colors ${
                aba === id ? "bg-tinta-800 text-white" : "text-tinta-500 hover:bg-tinta-50 hover:text-tinta-900"
              }`}
            >
              <Icone size={14} />
              {id === "eleicao" ? (CARGOS_PROPORCIONAIS.has(c.cargo) ? "Quociente" : "Disputa") : rotulo}
            </button>
          ))}
        </nav>

        {aba === "eleicao" && <AbaEleicao key={c.id} raioX={raioX} onEscolher={selecionarCandidato} ufMapa={ufMapa} />}
        {aba === "partido" && <AbaPartido key={`${c.id}|${ufMapa}`} raioX={raioX} ufMapa={ufMapa} onAbrirMunicipio={transitarParaMunicipio} />}
        {aba === "comparar" && <AbaComparar key={`${c.id}|${ufMapa}`} raioX={raioX} ufMapa={ufMapa} />}
        {aba === "trajetoria" && <AbaTrajetoria key={c.id} raioX={raioX} onEscolher={selecionarCandidato} />}
        {aba === "gastos" && <AbaGastos key={c.id} raioX={raioX} />}
        {aba === "perguntar" && <AbaPerguntar raioX={raioX} />}

        {/* MAPA DO CANDIDATO: BRASIL → ESTADO → MUNICÍPIO */}
        {aba === "mapa" &&
          (camada === "brasil" ? (
            <MapaBrasil
              ufAtiva={ufMapa}
              votosPorUf={raioX.votos_por_uf ?? { [c.uf]: c.total_votos }}
              ufsComDados={ufsDoAno}
              onSelecionarUf={transitarParaEstado}
            />
          ) : camada === "municipio" && municipioSelecionado ? (
            <DetalheMunicipioEstrategia
              municipio={municipioSelecionado}
              municipioNoBanco={municipioNoBanco}
              candidatoId={c.id}
              ano={c.ano}
              uf={ufMapa}
              votosMunicipio={municipioNoBanco ? raioX.votos_por_municipio[municipioNoBanco] || 0 : 0}
              posicaoRanking={posicaoNoRanking}
              totalVotosCandidato={votosNoMapa}
              nomeCandidato={c.nome_urna}
              cargo={c.cargo}
              turno={c.turno}
              onVoltarEstado={() => setCamada("estado")}
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
              <div className="min-w-0 rounded-[20px] border border-tinta-200 bg-white p-4 xl:col-span-8 sm:p-6">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-500">
                      {municipal ? `${c.nm_ue} · ${c.ano}` : `${ufMapa} · ${c.ano}`}
                    </p>
                    <h3 className="mt-1 text-[17px] font-bold tracking-[-0.02em] text-tinta-900">
                      {medida === "votos" ? "Votos" : medida === "eleitorado" ? "Fatia do eleitorado" : "Fatia dos votos válidos"} por município
                    </h3>
                    {c.uf === "BR" && (
                      <button
                        type="button"
                        onClick={() => setCamada("brasil")}
                        className="mt-1 text-[12px] font-semibold text-tema hover:underline"
                      >
                        ← Ver o Brasil inteiro
                      </button>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={baixarVotosPorCidade}
                      title="Baixar os votos por cidade em planilha (abre no Excel)"
                      className="flex items-center gap-1.5 rounded-full border border-tinta-200 px-3 py-1.5 text-[12px] font-semibold text-tinta-600 transition hover:bg-tinta-50"
                    >
                      <Download size={13} /> Planilha
                    </button>
                    <div className="grid grid-cols-3 rounded-full border border-tinta-200 bg-tinta-50 p-0.5 text-[12px]" role="group" aria-label="Medida do mapa">
                      {MEDIDAS.map((m) => (
                        <button
                          key={m.id}
                          onClick={() => setMedida(m.id)}
                          disabled={m.id !== "votos" && !base}
                          title={m.id !== "votos" && !base ? "Eleitorado desta eleição ainda não importado" : undefined}
                          className={`rounded-full px-3 py-1 font-semibold transition disabled:opacity-40 ${
                            medida === m.id ? "bg-tinta-800 text-white" : "text-tinta-500 hover:text-tinta-900"
                          }`}
                        >
                          {m.rotulo}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                <MapaVotos
                  uf={ufMapa}
                  votosPorMunicipio={raioX.votos_por_municipio}
                  base={base}
                  medida={medida}
                  ano={c.ano}
                  onAbrirMunicipio={transitarParaMunicipio}
                />
              </div>

              {/* NÚMEROS E REDUTOS */}
              <div className="min-w-0 space-y-4 xl:col-span-4">
                <div className="grid grid-cols-2 gap-3">
                  <Metrica rotulo="Votos" valor={fmt(totalVotos)} nota={c.uf === "BR" ? `em ${ufMapa}` : `em ${cidadesComVoto} ${cidadesComVoto === 1 ? "cidade" : "cidades"}`} />
                  <Metrica
                    rotulo="Dos válidos"
                    valor={pctValidos !== null ? pct(pctValidos) : "—"}
                    nota={pctValidos !== null ? (municipal ? `do cargo em ${c.nm_ue}` : `do cargo em ${ufMapa}`) : "eleitorado não importado"}
                  />
                  {municipal ? (
                    <Metrica
                      rotulo="Do eleitorado"
                      valor={pctEleitorado !== null ? pct(pctEleitorado, 2) : "—"}
                      nota={tot?.aptos ? `${fmt(tot.aptos)} eleitores aptos` : "eleitorado não importado"}
                    />
                  ) : (
                    <Metrica rotulo="Concentração" valor={pct(concentracao, 0)} nota="nos 10 maiores municípios" />
                  )}
                  {municipal ? (
                    <Metrica
                      rotulo="Comparecimento"
                      valor={tot?.aptos ? pct((tot.comparecimento / tot.aptos) * 100) : "—"}
                      nota="dos eleitores aptos votaram"
                    />
                  ) : (
                    <Metrica
                      rotulo="Presença"
                      valor={presenca !== null ? pct(presenca, 0) : "—"}
                      nota={`${cidadesComVoto} de ${municipiosDaUfMapa} municípios de ${ufMapa}`}
                    />
                  )}
                </div>

                <div className="rounded-[20px] border border-tinta-200 bg-white p-5">
                  <div className="mb-3 flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-500">
                      {municipal ? "Zonas e cidade" : "Principais redutos"}
                    </p>
                    <span className="text-[11px] text-tinta-400">Top 5</span>
                  </div>
                  <div className="space-y-1">
                    {top5.map((m, i) => {
                      const b = base?.[m.municipio];
                      return (
                        <button
                          key={m.municipio}
                          onClick={() => transitarParaMunicipio(m.municipio)}
                          className="group flex w-full flex-col gap-1.5 rounded-xl p-2 text-left transition hover:bg-tinta-50"
                        >
                          <div className="flex min-w-0 items-center justify-between text-[13px]">
                            <span className="flex min-w-0 items-center gap-2 font-semibold text-tinta-800">
                              <span className="tabular shrink-0 text-[11px] text-tinta-400">{i + 1}</span>
                              <span className="truncate group-hover:underline">{m.municipio}</span>
                            </span>
                            <span className="shrink-0 pl-2 text-right">
                              <span className="tabular block font-bold text-tinta-900">{fmt(m.votos)}</span>
                              {b?.aptos ? <span className="block text-[10.5px] text-tinta-500">{pct((m.votos / b.aptos) * 100, 2)} do eleitorado</span> : null}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-tinta-100">
                            <div className="h-full rounded-full bg-tema" style={{ width: `${(m.votos / maiorVotoTopo) * 100}%` }} />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          ))}
      </section>

      {/* ── 4. TODOS OS CANDIDATOS, COM PARTIDO E RESULTADO ─────────────── */}
      <SeletorCandidatos
        ano={anoFiltro}
        uf={ufFiltro}
        cargo={cargoFiltro}
        partido={partidoFiltro}
        resultado={resultadoFiltro}
        idAtual={c.id}
        onEscolher={selecionarCandidato}
        onOpcoes={setOpcoes}
        filtros={
          <>
            <select value={partidoFiltro} onChange={(e) => trocarPartido(e.target.value)} className={SELECT_LISTA} aria-label="Partido">
              <option value="TODOS">Todos os partidos ({opcoes.partidos.length})</option>
              {[...opcoes.partidos]
                .sort((a, b) => a.valor.localeCompare(b.valor, "pt-BR"))
                .map((p) => (
                  <option key={p.valor} value={p.valor}>
                    {p.valor} ({p.n})
                  </option>
                ))}
            </select>
            <select value={resultadoFiltro} onChange={(e) => setResultadoFiltro(e.target.value)} className={SELECT_LISTA} aria-label="Resultado">
              <option value="TODOS">Todos os resultados</option>
              {(Object.keys(ROTULO_RESULTADO) as (keyof ContagemResultados)[])
                .filter((r) => opcoes.resultados[r] > 0 || resultadoFiltro === r)
                .map((r) => (
                  <option key={r} value={r}>
                    {ROTULO_RESULTADO[r]} ({opcoes.resultados[r]})
                  </option>
                ))}
            </select>
          </>
        }
      />
    </div>
  );
}

function Metrica({ rotulo, valor, nota }: { rotulo: string; valor: string; nota: string }) {
  return (
    <div className="min-w-0 rounded-[20px] border border-tinta-200 bg-white p-4">
      <p className="text-[10.5px] font-semibold uppercase tracking-[0.12em] text-tinta-500">{rotulo}</p>
      <p className="tabular mt-1.5 truncate text-[22px] font-bold leading-none tracking-[-0.03em] text-tinta-900">{valor}</p>
      <p className="mt-1.5 text-[11.5px] text-tinta-500">{nota}</p>
    </div>
  );
}
