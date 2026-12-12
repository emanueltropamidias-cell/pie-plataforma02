"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDownRight, ArrowLeft, ArrowUpRight, TrendingUp } from "lucide-react";
import { chave } from "@/lib/eleicao";
import APELIDOS_MUNICIPIOS from "@/lib/municipios-apelidos.json";
import { carregarIndiceBairros, carregarMalhaBairros, unidadeDe, type MalhaSalvador } from "@/lib/bairros-salvador";
import { corDelta, cortesDelta, legendaDelta } from "@/lib/rampa-votos";
import { MapaVotos, type PinturaMapa } from "@/components/estrategia/mapa-votos";
import { BairrosSalvador } from "@/components/estrategia/bairros-salvador";
import { BuscaCandidato } from "@/components/estrategia/busca-candidato";
import { FotoUrna } from "@/components/estrategia/seletor-candidatos";
import type { CandidatoBusca, RaioXCandidato } from "@/components/estrategia/painel-estrategia-eleitoral";
import { CAIXA, Carregando, SemDado, Titulo, fmt, pct, useExtra } from "./comum";

// Evolução: onde o candidato ganhou e perdeu voto de uma eleição para a outra.
//
// Compara duas votações no mesmo território — a mesma pessoa em 2022 e 2026,
// ou dois candidatos do mesmo grupo — em três níveis: cidade (mapa do estado),
// bairro e local de votação. Os locais têm o mesmo código (zona + número) nos
// três anos, e é isso que deixa a comparação descer até a escola.
//
// MEDIDA: com o mesmo cargo, votos. Com cargos diferentes (vereador em 2024 e
// deputado em 2026), votos absolutos enganam — o deputado sempre "cresce" —, e
// a medida padrão passa a ser a fatia do eleitorado, em pontos percentuais.

type Medida = "votos" | "eleitorado";
type Local = {
  zona: number;
  nr?: number;
  local: string;
  bairro: string | null;
  votos: number;
  eleitores?: number | null;
};
type Linha = { nome: string; antes: number; depois: number; eleA: number; eleD: number };

const MUNICIPAIS = new Set(["VEREADOR", "PREFEITO", "VICE-PREFEITO"]);

/** Variação de uma linha na medida escolhida; null quando falta o eleitorado. */
function delta(l: Linha, medida: Medida) {
  if (medida === "votos") return l.depois - l.antes;
  // Zero voto é fatia zero, com ou sem eleitorado conhecido.
  if ((l.antes && !l.eleA) || (l.depois && !l.eleD)) return null;
  return ((l.depois ? l.depois / l.eleD : 0) - (l.antes ? l.antes / l.eleA : 0)) * 100;
}

function formatador(medida: Medida) {
  return (n: number) => {
    // Arredonda antes do sinal: -0,04 vira "0", e não "-0".
    const r = medida === "votos" ? Math.round(n) : Math.round(n * 10) / 10 || 0;
    const sinal = r > 0 ? "+" : "";
    return medida === "votos" ? `${sinal}${fmt(r)}` : `${sinal}${r.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} p.p.`;
  };
}
const semSinal = (medida: Medida) =>
  medida === "votos" ? (n: number) => fmt(Math.round(n)) : (n: number) => `${n.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} p.p.`;

export function AbaEvolucao({ raioX, ufMapa }: { raioX: RaioXCandidato; ufMapa: string }) {
  const c = raioX.candidato;
  const trajetoria = useExtra<(CandidatoBusca & { total_votos: number })[]>(c.id, "trajetoria");
  const outras = useMemo(() => (trajetoria ?? []).filter((x) => x.id !== c.id), [trajetoria, c.id]);
  const sugerida = useMemo(
    () => [...outras].reverse().find((x) => x.ano < c.ano && x.turno === 1) ?? outras.find((x) => x.turno === 1) ?? outras[0] ?? null,
    [outras, c.ano],
  );

  const [escolhida, setEscolhida] = useState<CandidatoBusca | null>(null);
  const alvo = escolhida ?? sugerida;
  const [outro, setOutro] = useState<{ id: number; r: RaioXCandidato | null } | null>(null);

  useEffect(() => {
    if (!alvo) return;
    let vivo = true;
    fetch(`/api/eleicao?${new URLSearchParams({ candidatoId: String(alvo.id), uf: ufMapa })}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((r) => vivo && setOutro({ id: alvo.id, r: r?.candidato ? r : null }))
      .catch(() => vivo && setOutro({ id: alvo.id, r: null }));
    return () => {
      vivo = false;
    };
  }, [alvo, ufMapa]);

  const r = alvo && outro?.id === alvo.id ? outro.r : undefined;

  return (
    <div className="space-y-4">
      <div className={CAIXA}>
        <Titulo
          icone={<TrendingUp size={13} />}
          ajuda="aba-evolucao"
          sobre={`Evolução em ${ufMapa}`}
          titulo={alvo ? `${c.nome_urna}: ${alvo.ano} × ${c.ano}` : `Com qual eleição comparar ${c.nome_urna}?`}
          nota="Onde ganhou e onde perdeu voto: por cidade, por bairro e por local de votação."
        />
        {outras.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {outras.map((x) => (
              <button
                key={x.id}
                onClick={() => setEscolhida(x)}
                className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-[12px] font-semibold transition ${
                  alvo?.id === x.id ? "border-tinta-800 bg-tinta-800 text-white" : "border-tinta-200 text-tinta-700 hover:bg-tinta-50"
                }`}
              >
                {x.ano} · {x.cargo.toLowerCase()}
                {x.turno === 2 ? " · 2º turno" : ""}
              </button>
            ))}
          </div>
        )}
        <p className="mb-2 text-[12px] text-tinta-500">
          {outras.length ? "Ou compare com outro candidato:" : "Não há outra candidatura desta pessoa nos dados. Compare com outro candidato:"}
        </p>
        <BuscaCandidato ufMapa={ufMapa} anoInicial={c.ano === 2024 ? 2024 : c.ano === 2022 ? 2026 : 2022} excluirId={c.id} onEscolher={setEscolhida} />
      </div>

      {trajetoria === undefined && !escolhida && (
        <div className={CAIXA}>
          <Carregando linhas={4} />
        </div>
      )}
      {alvo && r === undefined && (
        <div className={CAIXA}>
          <Carregando linhas={6} />
        </div>
      )}
      {alvo && r === null && (
        <div className={CAIXA}>
          <SemDado>Não consegui ler a votação de {alvo.nome_urna} em {alvo.ano}.</SemDado>
        </div>
      )}
      {r && <Evolucao atual={raioX} outro={r} uf={ufMapa} key={`${c.id}|${r.candidato.id}|${ufMapa}`} />}
    </div>
  );
}

function Evolucao({ atual, outro, uf }: { atual: RaioXCandidato; outro: RaioXCandidato; uf: string }) {
  // "Antes" é a eleição mais antiga; empate de ano, o outro candidato.
  const [antes, depois] =
    outro.candidato.ano < atual.candidato.ano ||
    (outro.candidato.ano === atual.candidato.ano && outro.candidato.turno <= atual.candidato.turno)
      ? [outro, atual]
      : [atual, outro];
  const mesmoCargo = antes.candidato.cargo === depois.candidato.cargo;
  const [medida, setMedida] = useState<Medida>(mesmoCargo ? "votos" : "eleitorado");
  const linhas = useMemo<Linha[]>(() => {
    const a = antes.votos_por_municipio;
    const d = depois.votos_por_municipio;
    // Cargo municipal num dos dois: só a cidade dele entra na conta.
    const nomes = MUNICIPAIS.has(depois.candidato.cargo)
      ? Object.keys(d)
      : MUNICIPAIS.has(antes.candidato.cargo)
        ? Object.keys(a)
        : [...new Set([...Object.keys(a), ...Object.keys(d)])];
    return nomes.map((m) => ({
      nome: m,
      antes: a[m] ?? 0,
      depois: d[m] ?? 0,
      eleA: antes.base_por_municipio?.[m]?.aptos ?? 0,
      eleD: depois.base_por_municipio?.[m]?.aptos ?? 0,
    }));
  }, [antes, depois]);
  // Cargo municipal: a comparação é de uma cidade só, e abre direto nela.
  const [cidade, setCidade] = useState<string | null>(() => (linhas.length === 1 ? linhas[0].nome : null));

  const comDelta = useMemo(
    () => linhas.map((l) => ({ ...l, d: delta(l, medida) })).filter((l): l is Linha & { d: number } => l.d !== null),
    [linhas, medida],
  );
  const cortes = useMemo(() => cortesDelta(comDelta.map((l) => l.d)), [comDelta]);
  const f = formatador(medida);

  const apelidos = (APELIDOS_MUNICIPIOS as Record<string, Record<string, string>>)[uf] ?? {};
  const chaveMalha = (m: string) => apelidos[chave(m)] ?? chave(m);
  const porChave = useMemo(() => new Map(comDelta.map((l) => [chaveMalha(l.nome), l])), [comDelta]); // eslint-disable-line react-hooks/exhaustive-deps

  const pintura: PinturaMapa = {
    cor: (k) => {
      const l = porChave.get(k);
      return l ? corDelta(l.d, cortes) : null;
    },
    dica: (k) => {
      const l = porChave.get(k);
      if (!l) return "sem voto nas duas eleições";
      return `${fmt(l.antes)} → ${fmt(l.depois)} votos · ${f(l.d)}`;
    },
    legenda: legendaDelta(cortes, semSinal(medida)),
  };

  const outroEstado = (x: CandidatoBusca) => (x.uf === "BR" ? null : x.uf);
  if (outroEstado(antes.candidato) && outroEstado(depois.candidato) && antes.candidato.uf !== depois.candidato.uf)
    return (
      <div className={CAIXA}>
        <SemDado>
          {antes.candidato.nome_urna} disputou em {antes.candidato.uf} e {depois.candidato.nome_urna} em {depois.candidato.uf}: os municípios não
          se comparam.
        </SemDado>
      </div>
    );

  const totA = linhas.reduce((s, l) => s + l.antes, 0);
  const totD = linhas.reduce((s, l) => s + l.depois, 0);
  const cresceu = comDelta.filter((l) => l.d > 0).length;
  const caiu = comDelta.filter((l) => l.d < 0).length;
  const ganhos = [...comDelta].filter((l) => l.d > 0).sort((x, y) => y.d - x.d).slice(0, 10);
  const perdas = [...comDelta].filter((l) => l.d < 0).sort((x, y) => x.d - y.d).slice(0, 10);

  const rotulo = (r: RaioXCandidato) => `${r.candidato.nome_urna} · ${r.candidato.cargo.toLowerCase()} ${r.candidato.ano}${r.candidato.turno === 2 ? " (2º turno)" : ""}`;

  const seletorMedida = (
    <div className="inline-flex rounded-xl border border-tinta-200 bg-tinta-50 p-1 text-[12px]">
      {(["votos", "eleitorado"] as const).map((m) => (
        <button
          key={m}
          onClick={() => setMedida(m)}
          className={`rounded-lg px-3 py-1.5 font-bold transition ${medida === m ? "bg-tinta-800 text-white" : "text-tinta-600"}`}
        >
          {m === "votos" ? "Votos" : "% do eleitorado"}
        </button>
      ))}
    </div>
  );

  if (cidade) {
    return (
      <EvolucaoCidade
        antes={antes}
        depois={depois}
        municipio={cidade}
        uf={uf}
        medida={medida}
        seletorMedida={seletorMedida}
        onVoltar={() => setCidade(null)}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Lado r={antes} total={totA} rotulo="Antes" />
        <Lado r={depois} total={totD} rotulo="Depois" />
        <Numero rotulo="Variação" valor={`${totD - totA > 0 ? "+" : ""}${fmt(totD - totA)}`} nota={totA ? `${totD > totA ? "+" : ""}${pct(((totD - totA) / totA) * 100, Math.abs(totD - totA) / totA < 0.01 ? 1 : 0)} em votos` : "sem voto antes"} />
        <Numero rotulo="Cidades" valor={`${cresceu} ↑ · ${caiu} ↓`} nota="cresceram · caíram" />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className={`${CAIXA} xl:col-span-7`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-[12px] text-tinta-500">
              {rotulo(antes)} → {rotulo(depois)}
              {!mesmoCargo && " · cargos diferentes: compare pela fatia do eleitorado."}
            </p>
            {seletorMedida}
          </div>
          <MapaVotos
            uf={uf}
            votosPorMunicipio={Object.fromEntries(linhas.map((l) => [l.nome, l.antes + l.depois]))}
            pintura={pintura}
            onAbrirMunicipio={(nome) => {
              const k = chave(nome);
              const achou = linhas.find((l) => chaveMalha(l.nome) === k || chave(l.nome) === k);
              if (achou) setCidade(achou.nome);
            }}
          />
          <p className="mt-2 text-[11.5px] text-tinta-500">Clique numa cidade para ver por bairro e por local de votação.</p>
        </div>
        <div className={`${CAIXA} xl:col-span-5`}>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-1">
            <ListaDelta titulo="Onde mais cresceu" linhas={ganhos} f={f} positivo onAbrir={setCidade} />
            <ListaDelta titulo="Onde mais perdeu" linhas={perdas} f={f} onAbrir={setCidade} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Uma cidade por dentro: bairros (no mapa, quando há malha) e locais de votação. */
function EvolucaoCidade({
  antes,
  depois,
  municipio,
  uf,
  medida,
  seletorMedida,
  onVoltar,
}: {
  antes: RaioXCandidato;
  depois: RaioXCandidato;
  municipio: string;
  uf: string;
  medida: Medida;
  seletorMedida: ReactNode;
  onVoltar: () => void;
}) {
  const [dados, setDados] = useState<{ a: Local[]; d: Local[] } | null | undefined>(undefined);
  const [malha, setMalha] = useState<{ url: string; m: MalhaSalvador } | null>(null);

  useEffect(() => {
    let vivo = true;
    const ler = (id: number) =>
      fetch(`/api/eleicao?${new URLSearchParams({ candidatoId: String(id), municipio, uf })}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => (j?.locais ?? []) as Local[]);
    Promise.all([ler(antes.candidato.id), ler(depois.candidato.id)])
      .then(([a, d]) => vivo && setDados({ a, d }))
      .catch(() => vivo && setDados(null));
    carregarIndiceBairros()
      .then((ind) => {
        const url = ind[uf]?.[municipio];
        if (url) return carregarMalhaBairros(url).then((m) => vivo && setMalha({ url, m }));
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [antes.candidato.id, depois.candidato.id, municipio, uf]);

  // Junta os locais das duas eleições pelo código (zona + número).
  const locais = useMemo(() => {
    if (!dados) return [];
    const m = new Map<string, Linha & { bairro: string | null; k: string }>();
    const k = (l: Local) => `${l.zona}_${l.nr ?? l.local}`;
    for (const [lista, lado] of [[dados.a, "a"], [dados.d, "d"]] as const) {
      for (const l of lista) {
        const kk = k(l);
        const x = m.get(kk) ?? { k: kk, nome: l.local, bairro: l.bairro, antes: 0, depois: 0, eleA: 0, eleD: 0 };
        if (lado === "a") {
          x.antes += l.votos;
          x.eleA = l.eleitores ?? 0;
        } else {
          x.depois += l.votos;
          x.eleD = l.eleitores ?? 0;
          x.nome = l.local;
        }
        m.set(kk, x);
      }
    }
    // O TSE só traz o eleitorado do local onde o candidato teve voto. Local que
    // ele zerou num dos anos fica com o eleitorado do outro ano: muda pouco de
    // uma eleição para a outra, e sem isso o bairro teria o denominador menor.
    for (const x of m.values()) {
      if (!x.eleA) x.eleA = x.eleD;
      if (!x.eleD) x.eleD = x.eleA;
    }
    return [...m.values()];
  }, [dados]);

  // Bairro de cada local: pelo desenho (coordenada) quando há malha; senão, o do TSE.
  const bairros = useMemo(() => {
    const soma = new Map<string, Linha>();
    for (const l of locais) {
      const nome = malha?.m.locais?.[l.k] ?? l.bairro;
      if (!nome) continue;
      const b = soma.get(nome) ?? { nome, antes: 0, depois: 0, eleA: 0, eleD: 0 };
      b.antes += l.antes;
      b.depois += l.depois;
      b.eleA += l.eleA;
      b.eleD += l.eleD;
      soma.set(nome, b);
    }
    return [...soma.values()];
  }, [locais, malha]);

  const f = formatador(medida);
  const comD = <T extends Linha>(xs: T[]) =>
    xs.map((x) => ({ ...x, d: delta(x, medida) })).filter((x): x is T & { d: number } => x.d !== null);
  const bD = comD(bairros);
  const lD = comD(locais);
  const cortes = cortesDelta(bD.map((b) => b.d));
  const un = unidadeDe(malha?.m);
  const totA = locais.reduce((s, l) => s + l.antes, 0);
  const totD = locais.reduce((s, l) => s + l.depois, 0);

  return (
    <div className="space-y-4">
      <div className={`${CAIXA} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex min-w-0 items-center gap-3">
          <button
            onClick={onVoltar}
            className="flex shrink-0 items-center gap-2 rounded-xl border border-tinta-200 bg-tinta-50 px-3 py-2 text-[12.5px] font-bold text-tinta-700 hover:bg-tinta-100"
          >
            <ArrowLeft size={16} /> {uf}
          </button>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-500">
              {antes.candidato.ano} → {depois.candidato.ano}
            </p>
            <h2 className="text-[17px] font-bold leading-tight text-tinta-900">
              <span className="block truncate">{municipio}</span>
              <span className="block text-[13.5px] font-semibold tabular-nums text-tinta-600">
                {fmt(totA)} → {fmt(totD)} votos
              </span>
            </h2>
          </div>
        </div>
        {seletorMedida}
      </div>

      {dados === undefined && (
        <div className={CAIXA}>
          <Carregando linhas={6} />
        </div>
      )}
      {dados === null && (
        <div className={CAIXA}>
          <SemDado>Não consegui ler os locais de votação desta cidade.</SemDado>
        </div>
      )}
      {dados && !locais.length && (
        <div className={CAIXA}>
          <SemDado>O detalhe por local de votação desta cidade ainda não foi gerado.</SemDado>
        </div>
      )}

      {dados && locais.length > 0 && (
        <>
          {malha && bD.length > 0 && (
            <div className={CAIXA}>
              <Titulo
                sobre={`Por ${un.um}`}
                titulo={`Onde ganhou e perdeu em ${municipio}`}
                nota={`Soma dos locais de votação de cada ${un.um}. Toque num ${un.um} para ver o número.`}
              />
              <BairrosSalvador
                key={medida}
                url={malha.url}
                bairros={bD.map((b) => ({ nome: b.nome, votos: b.d }))}
                pintura={{
                  cor: (v) => corDelta(v, cortes),
                  legenda: legendaDelta(cortes, semSinal(medida)),
                  formatar: f,
                  titulo: `${antes.candidato.ano} → ${depois.candidato.ano}`,
                  rodape: `${bD.filter((b) => b.d > 0).length} ${un.varios} cresceram e ${bD.filter((b) => b.d < 0).length} caíram.`,
                }}
              />
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <div className={CAIXA}>
              <Titulo sobre={un.varios} titulo={`Por ${un.um}`} />
              <div className="grid gap-5 sm:grid-cols-2">
                <ListaDelta titulo="Cresceu" linhas={[...bD].filter((x) => x.d > 0).sort((x, y) => y.d - x.d).slice(0, 12)} f={f} positivo />
                <ListaDelta titulo="Caiu" linhas={[...bD].filter((x) => x.d < 0).sort((x, y) => x.d - y.d).slice(0, 12)} f={f} />
              </div>
            </div>
            <div className={CAIXA}>
              <Titulo sobre="Locais de votação" titulo={`${locais.length} locais`} />
              <div className="grid gap-5 sm:grid-cols-2">
                <ListaDelta titulo="Cresceu" linhas={[...lD].filter((x) => x.d > 0).sort((x, y) => y.d - x.d).slice(0, 12)} f={f} positivo />
                <ListaDelta titulo="Caiu" linhas={[...lD].filter((x) => x.d < 0).sort((x, y) => x.d - y.d).slice(0, 12)} f={f} />
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function Lado({ r, total, rotulo }: { r: RaioXCandidato; total: number; rotulo: string }) {
  const c = r.candidato;
  return (
    <div className="min-w-0 rounded-[20px] border border-tinta-200 bg-white p-4">
      <p className="text-[10.5px] font-bold uppercase tracking-wider text-tinta-500">
        {rotulo} · {c.ano}
      </p>
      <div className="mt-1.5 flex min-w-0 items-center gap-2">
        <FotoUrna src={c.foto_url} nome={c.nome_urna} tamanho={32} />
        <span className="min-w-0">
          <span className="block truncate text-[12.5px] font-bold text-tinta-900">{c.nome_urna}</span>
          <span className="block truncate text-[10.5px] text-tinta-500">
            {c.partido_sigla} · {c.cargo.toLowerCase()}
          </span>
        </span>
      </div>
      <p className="tabular mt-2 text-xl font-extrabold text-tinta-900">{fmt(total)}</p>
    </div>
  );
}

function Numero({ rotulo, valor, nota }: { rotulo: string; valor: string; nota: string }) {
  return (
    <div className="min-w-0 rounded-[20px] border border-tinta-200 bg-white p-4">
      <p className="text-[10.5px] font-bold uppercase tracking-wider text-tinta-500">{rotulo}</p>
      <p className="tabular mt-2 text-xl font-extrabold text-tinta-900">{valor}</p>
      <p className="text-[11px] text-tinta-500">{nota}</p>
    </div>
  );
}

function ListaDelta({
  titulo,
  linhas,
  f,
  positivo,
  onAbrir,
}: {
  titulo: string;
  linhas: (Linha & { d: number })[];
  f: (n: number) => string;
  positivo?: boolean;
  onAbrir?: (nome: string) => void;
}) {
  const tom = positivo ? "text-[#11665a]" : "text-[#a8322a]";
  return (
    <div className="min-w-0">
      <p className={`mb-2 flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider ${tom}`}>
        {positivo ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
        {titulo}
      </p>
      {linhas.length === 0 && <p className="text-[12px] text-tinta-500">Nenhum.</p>}
      <div className="max-h-[360px] space-y-1.5 overflow-y-auto overscroll-contain pr-1">
        {linhas.map((l, i) => {
          const conteudo = (
            <>
              <span className="min-w-0 flex-1 truncate text-left text-tinta-800" title={l.nome}>
                {l.nome}
              </span>
              <span className="tabular shrink-0 text-tinta-500">
                {fmt(l.antes)} → {fmt(l.depois)}
              </span>
              <span className={`tabular w-[72px] shrink-0 text-right font-bold ${tom}`}>{f(l.d)}</span>
            </>
          );
          return onAbrir ? (
            <button key={`${l.nome}-${i}`} onClick={() => onAbrir(l.nome)} className="flex w-full min-w-0 items-center gap-2 rounded-md text-[12px] hover:bg-tinta-50">
              {conteudo}
            </button>
          ) : (
            <div key={`${l.nome}-${i}`} className="flex min-w-0 items-center gap-2 text-[12px]">
              {conteudo}
            </div>
          );
        })}
      </div>
    </div>
  );
}
