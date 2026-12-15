"use client";

import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Building2, Info, MapPin, School, Search } from "lucide-react";
import { Indicador } from "@/components/ui/pagina";
import { BairrosSalvador } from "@/components/estrategia/bairros-salvador";
import { avisoSemMalha, avisoUnidade, CAPITAIS_SEM_MALHA, carregarIndiceBairros, carregarMalhaBairros, somarPorBairro, unidadeDe, type MalhaSalvador } from "@/lib/bairros-salvador";
import { MapaLocais } from "@/components/estrategia/mapa-locais";
import { chave } from "@/lib/eleicao";
import { Barra, pct } from "@/components/estrategia/comum";

// Camada 3 — o município, para o candidato que estiver aberto.
//
// Tudo sai do banco por candidato (`obter_detalhe_municipio`):
//
//   zonas   toda cidade, todo candidato (votacao_candidato_munzona do TSE)
//   locais  só cidades-foco, com o bairro de cada local (votacao_secao +
//           cadastro de locais, scripts/importar-tse-locais.mjs)

//
// Desde 22/10/2026 a cidade traz também o eleitorado (aptos, comparecimento,
// abstenção, brancos e nulos do cargo) e o perfil de quem vota ali — e as
// zonas mostram a fatia dos eleitores de cada uma, não só o voto absoluto.

type Cidade = {
  apuracao: {
    aptos: number;
    cargos: { cargo: string; turno: number; comparecimento: number; validos: number; brancos: number; nulos: number }[];
  } | null;
  perfil: {
    total: number;
    genero: Record<string, number>;
    idade: { rotulo: string; n: number }[];
    escolaridade: { rotulo: string; n: number }[];
  } | null;
};

type Detalhe = {
  zonas: { zona: number; votos: number; aptos: number | null }[];
  /** null = cidade sem detalhe por local importado. */
  locais:
    | {
        zona: number;
        nr?: number;
        local: string;
        bairro: string | null;
        votos: number;
        endereco?: string | null;
        lat?: number | null;
        lon?: number | null;
        eleitores?: number | null;
      }[]
    | null;
  tem_detalhe: boolean;
};

export function DetalheMunicipioEstrategia({
  municipio,
  municipioNoBanco,
  candidatoId,
  ano,
  uf,
  votosMunicipio,
  totalVotosCandidato,
  nomeCandidato,
  posicaoRanking,
  cargo,
  turno,
  onVoltarEstado,
}: {
  municipio: string;
  /** O nome como o TSE grava ("SALVADOR"), que é a chave no banco. */
  municipioNoBanco: string | null;
  candidatoId: number;
  ano: number;
  uf: string;
  votosMunicipio: number;
  totalVotosCandidato: number;
  nomeCandidato: string;
  posicaoRanking?: number;
  cargo: string;
  turno: number;
  onVoltarEstado: () => void;
}) {
  const [detalhe, setDetalhe] = useState<{ chave: string; dados: Detalhe | null } | null>(null);
  const [buscaLocal, setBuscaLocal] = useState("");
  const [buscaBairro, setBuscaBairro] = useState("");
  const chaveAtual = `${candidatoId}_${municipioNoBanco}`;
  const carregando = detalhe?.chave !== chaveAtual;
  const dados = carregando ? null : detalhe?.dados;

  useEffect(() => {
    if (!municipioNoBanco) return;
    let vivo = true;
    const q = new URLSearchParams({ candidatoId: String(candidatoId), municipio: municipioNoBanco, uf });
    fetch(`/api/eleicao?${q}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Detalhe | null) => vivo && setDetalhe({ chave: chaveAtual, dados: d }))
      .catch(() => vivo && setDetalhe({ chave: chaveAtual, dados: null }));
    return () => {
      vivo = false;
    };
  }, [candidatoId, municipioNoBanco, chaveAtual, uf]);

  const [cidade, setCidade] = useState<{ chave: string; dados: Cidade | null } | null>(null);
  const chaveCidade = `${ano}|${uf}|${municipioNoBanco}`;
  useEffect(() => {
    if (!municipioNoBanco) return;
    let vivo = true;
    fetch(`/api/eleicao?${new URLSearchParams({ cidade: municipioNoBanco, ano: String(ano), uf })}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: Cidade | null) => vivo && setCidade({ chave: chaveCidade, dados: d }))
      .catch(() => vivo && setCidade({ chave: chaveCidade, dados: null }));
    return () => {
      vivo = false;
    };
  }, [municipioNoBanco, ano, uf, chaveCidade]);
  const dadosCidade = cidade?.chave === chaveCidade ? cidade.dados : null;
  const ap = dadosCidade?.apuracao ?? null;
  const doCargo = ap?.cargos.find((x) => x.cargo === cargo && x.turno === turno) ?? null;
  const perfil = dadosCidade?.perfil ?? null;

  // Mapa de bairros: Salvador e as capitais com malha do IBGE (public/bairros/indice.json).
  const [malhaBairros, setMalhaBairros] = useState<{ chave: string; url: string; malha: MalhaSalvador } | null>(null);
  const chaveMalha = `${uf}|${municipioNoBanco}`;
  useEffect(() => {
    if (!municipioNoBanco) return;
    let vivo = true;
    carregarIndiceBairros()
      .then((ind) => {
        const url = ind[uf]?.[municipioNoBanco];
        if (!url) return null;
        return carregarMalhaBairros(url).then((malha) => vivo && setMalhaBairros({ chave: chaveMalha, url, malha }));
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [uf, municipioNoBanco, chaveMalha]);
  const malha = malhaBairros?.chave === chaveMalha ? malhaBairros : null;
  const un = unidadeDe(malha?.malha);
  const pctTotal = totalVotosCandidato > 0 ? (votosMunicipio / totalVotosCandidato) * 100 : 0;

  // Bairro = soma dos locais de votação que ficam nele (pelo desenho, quando há malha).
  const bairros = useMemo(() => {
    if (!dados?.locais) return null;
    return somarPorBairro(malha?.malha ?? null, dados.locais);
  }, [dados, malha]);

  const zonas = dados?.zonas ?? [];
  const maiorZona = zonas[0]?.votos || 1;
  // Listas inteiras, em caixa com rolagem e busca: cidade grande tem centenas de locais.
  const maiorLocal = dados?.locais?.[0]?.votos || 1;
  const locais = useMemo(() => {
    const q = sem(buscaLocal);
    const todos = dados?.locais ?? [];
    if (!q) return todos;
    return todos.filter((l) => sem(`${l.local} ${l.bairro ?? ""} ${l.endereco ?? ""} zona ${l.zona}`).includes(q));
  }, [dados, buscaLocal]);
  const bairrosVistos = useMemo(() => {
    const q = sem(buscaBairro);
    return q ? (bairros ?? []).filter((b) => sem(b.nome).includes(q)) : (bairros ?? []);
  }, [bairros, buscaBairro]);

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* ── BARRA SUPERIOR DE AÇÃO E NAVEGAÇÃO ───────────────────────── */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-tinta-200 bg-white p-4 shadow-sm">
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={onVoltarEstado}
            aria-label={`Voltar para ${uf}`}
            className="flex shrink-0 items-center gap-2 rounded-xl border border-tinta-200 bg-tinta-50 px-3 py-2 text-[12.5px] font-bold text-tinta-700 transition hover:bg-tinta-100 sm:px-3.5"
          >
            <ArrowLeft size={16} />
            <span className="hidden sm:inline">Voltar para {uf}</span>
            <span className="sm:hidden">{uf}</span>
          </button>
          <div className="min-w-0">
            <span className="block truncate text-[10.5px] font-bold uppercase tracking-wider text-tema">
              Camada 3 · {nomeCandidato} em {ano}
            </span>
            <h2 className="break-words text-lg font-extrabold text-tinta-900 sm:text-xl">
              {municipio} ({uf})
            </h2>
          </div>
        </div>

      </div>

      {/* ── INDICADORES DO MUNICÍPIO ───────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Indicador
          rotulo={`Votos em ${municipio}`}
          valor={votosMunicipio.toLocaleString("pt-BR")}
          contexto={`votos oficiais de ${nomeCandidato} em ${ano}`}
          destaque
        />
        <Indicador
          rotulo="Peso na Votação"
          valor={`${pctTotal.toFixed(1)}%`}
          contexto="do total recebido pelo candidato"
        />
        <Indicador
          rotulo="Posição no Ranking"
          valor={posicaoRanking ? `${posicaoRanking}º lugar` : "—"}
          contexto="entre as cidades onde teve voto"
        />
        <Indicador
          rotulo="Do eleitorado"
          valor={ap?.aptos ? pct((votosMunicipio / ap.aptos) * 100, 2) : "—"}
          contexto={ap?.aptos ? `${ap.aptos.toLocaleString("pt-BR")} eleitores aptos` : "eleitorado ainda não importado"}
        />
      </div>

      {/* ── O ELEITORADO DA CIDADE ──────────────────────────────────── */}
      {(ap || perfil) && (
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          <div className="min-w-0 rounded-2xl border border-tinta-200 bg-white p-4 shadow-sm sm:p-5">
            <h3 className="text-sm font-bold text-tinta-900">Eleitorado e comparecimento</h3>
            <p className="text-[12px] text-tinta-500">
              {cargo.toLowerCase()} · {turno}º turno · {ano}
            </p>
            {ap ? (
              <div className="mt-3 grid grid-cols-2 gap-2.5">
                <MiniDado rotulo="Eleitores aptos" valor={ap.aptos.toLocaleString("pt-BR")} />
                <MiniDado
                  rotulo="Comparecimento"
                  valor={doCargo ? pct((doCargo.comparecimento / ap.aptos) * 100) : "—"}
                  nota={doCargo ? `${doCargo.comparecimento.toLocaleString("pt-BR")} eleitores` : undefined}
                />
                <MiniDado
                  rotulo="Abstenção"
                  valor={doCargo ? pct(((ap.aptos - doCargo.comparecimento) / ap.aptos) * 100) : "—"}
                  nota={doCargo ? `${(ap.aptos - doCargo.comparecimento).toLocaleString("pt-BR")} não votaram` : undefined}
                />
                <MiniDado
                  rotulo={`Fatia de ${nomeCandidato.split(" ")[0]}`}
                  valor={doCargo?.validos ? pct((votosMunicipio / doCargo.validos) * 100) : "—"}
                  nota="dos votos válidos do cargo"
                />
                {doCargo && (
                  <p className="col-span-2 text-[11px] text-tinta-500">
                    Brancos {doCargo.brancos.toLocaleString("pt-BR")} · nulos {doCargo.nulos.toLocaleString("pt-BR")} · válidos{" "}
                    {doCargo.validos.toLocaleString("pt-BR")}
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-3 text-[12.5px] text-tinta-500">Comparecimento desta eleição ainda não importado.</p>
            )}
          </div>

          <div className="min-w-0 rounded-2xl border border-tinta-200 bg-white p-4 shadow-sm sm:p-5">
            <h3 className="text-sm font-bold text-tinta-900">Quem vota em {municipio}</h3>
            <p className="text-[12px] text-tinta-500">Perfil do eleitorado no cadastro do TSE ({ano})</p>
            {perfil ? (
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap gap-3 text-[12px] text-tinta-700">
                  {Object.entries(perfil.genero)
                    .sort((a, b) => b[1] - a[1])
                    .map(([g, n]) => (
                      <span key={g}>
                        <b className="tabular">{pct((n / perfil.total) * 100, 0)}</b> {g.toLowerCase()}
                      </span>
                    ))}
                </div>
                <Distribuicao titulo="Idade" itens={perfil.idade} total={perfil.total} />
                <Distribuicao titulo="Escolaridade" itens={perfil.escolaridade} total={perfil.total} />
              </div>
            ) : (
              <p className="mt-3 text-[12.5px] text-tinta-500">Perfil do eleitorado ainda não importado.</p>
            )}
          </div>
        </div>
      )}

      {carregando && (
        <div className="rounded-2xl border border-tinta-200 bg-white p-6 text-[13px] text-tinta-400 shadow-sm">
          Carregando zonas e locais de votação…
        </div>
      )}

      {/* ── MAPA: BAIRROS (SALVADOR) OU LOCAIS DE VOTAÇÃO (QUALQUER CIDADE) ── */}
      {!carregando && !!dados?.locais?.length && (
        <div className="min-w-0 rounded-[20px] border border-tinta-200 bg-white p-4 sm:p-6">
          <div className="mb-4">
            <h3 className="text-base font-bold text-tinta-900">
              {malha && bairros ? `Votos por ${un.um} em ${municipio}` : `Locais de votação em ${municipio}`}
            </h3>
            <p className="text-[12px] text-tinta-500">
              {malha && bairros
                ? malha.malha.locais ? `Soma dos locais de votação de cada ${un.um}, pelo endereço de cada local na malha do IBGE (Censo 2022).` : "Soma dos locais de votação de cada bairro, pelo cadastro de locais do TSE."
                : `Os ${dados.locais.length} locais onde ${nomeCandidato} teve voto, nas coordenadas do cadastro do TSE.`}{" "}
              Aproxime com o scroll ou os botões.
            </p>
            {(() => {
              const capital = CAPITAIS_SEM_MALHA[uf];
              const texto =
                malha && bairros
                  ? avisoUnidade(malha.malha, municipio)
                  : capital && chave(capital) === chave(municipio)
                    ? avisoSemMalha(capital)
                    : null;
              return texto ? (
                <p className="mt-3 flex items-start gap-2 rounded-xl bg-tinta-50 px-3 py-2.5 text-[12px] leading-relaxed text-tinta-600 ring-1 ring-tinta-200">
                  <Info size={15} className="mt-0.5 shrink-0 text-tinta-400" />
                  {texto}
                </p>
              ) : null;
            })()}
          </div>
          {malha && bairros ? (
            <BairrosSalvador bairros={bairros} locais={dados.locais} url={malha.url} ano={ano} />
          ) : (
            <MapaLocais uf={uf} municipio={municipioNoBanco ?? municipio} locais={dados.locais.map((l) => ({ ...l, lat: l.lat ?? null, lon: l.lon ?? null, eleitores: l.eleitores ?? null }))} />
          )}
        </div>
      )}

      {/* ── BAIRROS EM LISTA (TODA CIDADE COM DETALHE POR LOCAL) ─────────── */}
      {!carregando && bairros && bairros.length > 1 && (
        <div className="min-w-0 rounded-[20px] border border-tinta-200 bg-white p-4 sm:p-6">
          <h3 className="flex items-center gap-2 text-sm font-bold text-tinta-900">
            <MapPin size={15} className="text-tema" /> Votos por {un.um}
          </h3>
          <div className="mt-0.5 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] text-tinta-500">
              {bairros.length} {un.varios} com voto · soma dos locais de votação de cada {un.um}
              {malha?.malha.locais ? ", pelo endereço do local na malha do IBGE." : ", pelo bairro do cadastro do TSE."}
            </p>
            <BuscaLista valor={buscaBairro} onMudar={setBuscaBairro} placeholder={`Buscar ${un.um}…`} />
          </div>
          <div className="mt-3 grid max-h-[340px] grid-cols-1 gap-x-8 gap-y-1.5 overflow-y-auto overscroll-contain pr-2 md:grid-cols-2">
            {bairrosVistos.length === 0 && <p className="text-[12px] text-tinta-400">Nenhum bairro com esse nome.</p>}
            {bairrosVistos.map((b) => (
              <div key={b.nome} className="flex min-w-0 items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-[12px] font-semibold text-tinta-700" title={b.nome}>
                  {b.nome}
                </span>
                <span className="h-2.5 w-20 shrink-0 rounded bg-tinta-100 sm:w-28">
                  <span className="block h-full rounded bg-tema" style={{ width: `${Math.max(3, (b.votos / (bairros[0]?.votos || 1)) * 100)}%` }} />
                </span>
                <span className="tabular w-14 shrink-0 text-right text-[12px] font-bold text-tinta-900">{b.votos.toLocaleString("pt-BR")}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!carregando && (
        <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
          {/* ── ZONAS ELEITORAIS ─────────────────────────────────────── */}
          <div className="min-w-0 rounded-2xl border border-tinta-200 bg-white p-4 shadow-sm sm:p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-tinta-900">
              <MapPin size={15} className="text-tema" /> Zonas eleitorais
              {!!zonas.length && <span className="font-normal text-tinta-400">· {zonas.length}</span>}
            </h3>
            {zonas.length ? (
              <div className="mt-3 max-h-[420px] space-y-1.5 overflow-y-auto overscroll-contain pr-2">
                {zonas.map((z) => (
                  <div key={z.zona} className="flex items-center gap-3">
                    <span className="w-14 shrink-0 text-[11.5px] font-semibold text-tinta-600 sm:w-16">Zona {z.zona}</span>
                    <span className="h-3 flex-1 rounded bg-tinta-100">
                      <span
                        className="block h-full rounded bg-tema"
                        style={{ width: `${Math.max(2, (z.votos / maiorZona) * 100)}%` }}
                      />
                    </span>
                    <span className="tabular w-16 shrink-0 text-right text-[12px] font-bold text-tinta-900 sm:w-20">
                      {z.votos.toLocaleString("pt-BR")}
                      {z.aptos ? (
                        <span className="block text-[10.5px] font-medium text-tinta-500">{pct((z.votos / z.aptos) * 100, 2)} dos eleitores</span>
                      ) : null}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-[12.5px] text-tinta-500">Sem voto registrado nesta cidade.</p>
            )}
          </div>

          {/* ── LOCAIS DE VOTAÇÃO ────────────────────────────────────── */}
          <div className="min-w-0 rounded-2xl border border-tinta-200 bg-white p-4 shadow-sm sm:p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-tinta-900">
              <School size={15} className="text-tema" /> Locais de votação
              {!!dados?.locais?.length && <span className="font-normal text-tinta-400">· {dados.locais.length}</span>}
            </h3>
            {dados?.locais === null || dados?.locais === undefined ? (
              <div className="mt-3 flex items-start gap-3 rounded-xl bg-tinta-50 p-3.5 text-[12px] text-tinta-600">
                <Building2 size={18} className="mt-0.5 shrink-0 text-tinta-400" />
                <span>
                  {dados?.tem_detalhe
                    ? "Este candidato não teve voto em nenhum local de votação desta cidade."
                    : "O detalhe por local de votação deste estado ainda não foi gerado. As zonas ao lado valem para todas as cidades."}
                </span>
              </div>
            ) : (
              <>
              <div className="mt-3">
                <BuscaLista valor={buscaLocal} onMudar={setBuscaLocal} placeholder="Buscar escola, bairro ou zona…" />
              </div>
              <div className="mt-3 max-h-[420px] space-y-1.5 overflow-y-auto overscroll-contain pr-2">
                {locais.length === 0 && <p className="text-[12px] text-tinta-400">Nenhum local encontrado.</p>}
                {locais.map((l) => (
                  <div key={`${l.zona}_${l.nr ?? l.local}`} className="flex items-center gap-3">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[11.5px] font-semibold text-tinta-700" title={l.local}>
                        {l.local}
                      </span>
                      <span className="block truncate text-[10.5px] text-tinta-400" title={l.endereco ?? undefined}>
                        {l.bairro ?? "bairro não informado"} · zona {l.zona}
                        {l.eleitores ? ` · ${pct((l.votos / l.eleitores) * 100, 1)} dos ${l.eleitores.toLocaleString("pt-BR")} eleitores` : ""}
                      </span>
                    </span>
                    <span className="h-2.5 w-14 shrink-0 rounded bg-tinta-100 sm:w-24">
                      <span
                        className="block h-full rounded bg-tema"
                        style={{ width: `${Math.max(3, (l.votos / maiorLocal) * 100)}%` }}
                      />
                    </span>
                    <span className="tabular w-14 shrink-0 text-right text-[12px] font-bold text-tinta-900">
                      {l.votos.toLocaleString("pt-BR")}
                    </span>
                  </div>
                ))}
              </div>
              </>
            )}
          </div>
        </div>
      )}

    </div>
  );
}

/** Busca sem acento nem caixa. */
function sem(t: string) {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
}

function BuscaLista({ valor, onMudar, placeholder }: { valor: string; onMudar: (v: string) => void; placeholder: string }) {
  return (
    <div className="relative w-full sm:w-64">
      <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-tinta-400" />
      <input
        value={valor}
        onChange={(e) => onMudar(e.target.value)}
        placeholder={placeholder}
        className="h-9 w-full rounded-full border border-tinta-200 bg-white pl-8 pr-3 text-[12.5px] outline-none focus:border-tema"
      />
    </div>
  );
}

function MiniDado({ rotulo, valor, nota }: { rotulo: string; valor: string; nota?: string }) {
  return (
    <div className="rounded-xl border border-tinta-200 p-3">
      <p className="text-[10px] font-bold uppercase tracking-wider text-tinta-500">{rotulo}</p>
      <p className="tabular mt-0.5 text-lg font-extrabold text-tinta-900">{valor}</p>
      {nota && <p className="text-[10.5px] text-tinta-500">{nota}</p>}
    </div>
  );
}

function Distribuicao({ titulo, itens, total }: { titulo: string; itens: { rotulo: string; n: number }[]; total: number }) {
  const maior = Math.max(...itens.map((i) => i.n), 1);
  return (
    <div>
      <p className="mb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-tinta-500">{titulo}</p>
      <div className="space-y-1">
        {itens.map((i) => (
          <div key={i.rotulo} className="flex items-center gap-2 text-[11.5px]">
            <span className="w-24 shrink-0 text-tinta-600">{i.rotulo}</span>
            <span className="flex-1"><Barra valor={i.n} maximo={maior} /></span>
            <span className="tabular w-12 shrink-0 text-right font-semibold text-tinta-800">{total ? pct((i.n / total) * 100, 0) : "—"}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
