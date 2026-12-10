"use client";

import { useEffect, useMemo, useState } from "react";
import { geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import type { Feature, Geometry } from "geojson";
import { ArrowRight } from "lucide-react";
import { chave } from "@/lib/eleicao";
import type { ResumoDisputa } from "@/lib/eleicao-arquivos";
import APELIDOS_MUNICIPIOS from "@/lib/municipios-apelidos.json";
import { MapaVotos, type PinturaMapa } from "@/components/estrategia/mapa-votos";
import { FotoUrna } from "@/components/estrategia/seletor-candidatos";
import type { CandidatoBusca } from "@/components/estrategia/painel-estrategia-eleitoral";
import { Carregando, SemDado, fmt, pct } from "./comum";
import { Ajuda } from "@/components/ui/ajuda";
import type { IdAjuda } from "@/lib/ajuda";

// O RESULTADO DA DISPUTA — o que a tela abre (identidade aprovada em 10/12/2026).
//
// Antes a tela abria direto no raio-x de um candidato, com "Brasil › BA"
// marcado e um estado escolhido ao acaso. Quem chegava queria saber primeiro
// quem ganhou: agora é isso que vem no topo — o vencedor, o duelo final, os
// números da disputa, o 1º turno inteiro e onde cada um venceu. O candidato
// vem depois, quando a pessoa escolhe um.
//
// Só cargo majoritário. A disputa é a do candidato aberto, e só é pedida de
// novo quando muda a disputa (não a cada candidato escolhido dentro dela).

type Cand = ResumoDisputa["primeiro"][number];

// Uma rampa por finalista, do placar apertado ao folgado. O 1º é o petróleo da
// marca; o 2º, laranja queimado (contraste forte com o petróleo, inclusive para
// daltonismo vermelho-verde); 3º e 4º só aparecem em disputa de turno único.
const RAMPAS = [
  ["#9cc5c3", "#3f8a88", "#004243"],
  ["#f2c9a4", "#de8a4a", "#c86419"],
  ["#b4c0cc", "#6b7f92", "#24394c"],
  ["#e6d6ac", "#bd9f58", "#8a6a2f"],
];
const forte = (i: number) => RAMPAS[i % RAMPAS.length][2];
/** Margem sobre o 2º colocado ali, em pontos: até 5, até 15, acima. */
const nivel = (margem: number) => (margem < 5 ? 0 : margem < 15 ? 1 : 2);

const CAIXA = "min-w-0 rounded-[20px] border border-tinta-200 bg-white p-5 sm:p-6";
const ROTULO = "text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-500";

export function ResumoDisputaEleicao({
  candidatoId,
  chaveDisputa,
  idAtual,
  onEscolher,
}: {
  /** Qualquer candidato da disputa: a API acha a disputa por ele. */
  candidatoId: number;
  /** Muda só quando muda a disputa (ano, unidade, cargo). */
  chaveDisputa: string;
  idAtual: number;
  onEscolher: (c: CandidatoBusca) => void;
}) {
  const [estado, setEstado] = useState<{ chave: string; dados: ResumoDisputa | null } | null>(null);

  useEffect(() => {
    let vivo = true;
    fetch(`/api/eleicao?candidatoId=${candidatoId}&disputa=1`)
      .then((r) => (r.ok ? r.json() : { dados: null }))
      .then((j) => vivo && setEstado({ chave: chaveDisputa, dados: j?.dados ?? null }))
      .catch(() => vivo && setEstado({ chave: chaveDisputa, dados: null }));
    return () => {
      vivo = false;
    };
    // O id muda a cada candidato escolhido; a disputa, não.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveDisputa]);

  const r = estado?.chave === chaveDisputa ? estado.dados : undefined;
  if (r === undefined)
    return (
      <div className="space-y-4">
        <div className="h-[260px] animate-pulse rounded-[24px] bg-tinta-100" />
        <div className={CAIXA}>
          <Carregando linhas={5} />
        </div>
      </div>
    );
  if (r === null) return null;
  if (!r.validos.primeiro)
    return (
      <SemDado>
        A votação desta disputa ainda não está nos dados abertos do TSE. Os candidatos aparecem abaixo, sem voto.
      </SemDado>
    );

  return <Resumo r={r} idAtual={idAtual} onEscolher={onEscolher} />;
}

function Resumo({ r, idAtual, onEscolher }: { r: ResumoDisputa; idAtual: number; onEscolher: (c: CandidatoBusca) => void }) {
  const doisTurnos = r.segundo.length >= 2;
  const final = doisTurnos ? r.segundo : r.primeiro;
  const validosFinal = doisTurnos ? r.validos.segundo : r.validos.primeiro;
  const eleitos = final.filter((c) => /^ELEITO/.test(c.situacao));
  const vencedor = eleitos[0] ?? final[0];
  const [a, b] = final;
  const pa = validosFinal ? (a.total_votos / validosFinal) * 100 : 0;
  const pb = b && validosFinal ? (b.total_votos / validosFinal) * 100 : 0;
  // No duelo, a barra divide só entre os dois (no turno único os outros somam).
  const fatiaA = b ? (a.total_votos / (a.total_votos + b.total_votos)) * 100 : 100;

  const cargo = r.cargo.toLowerCase();
  const titulos = r.primeiro.filter((c) => c.total_votos > 0).length;

  // Placar de regiões vencidas pelos finalistas.
  const vitorias = useMemo(() => {
    const v = r.finalistas.map(() => 0);
    for (const votos of Object.values(r.regioes?.votos ?? {})) {
      if (r.regioes?.nivel === "uf" && votos.every((x) => x === 0)) continue;
      const max = Math.max(...votos);
      if (max > 0) v[votos.indexOf(max)]++;
    }
    return v;
  }, [r]);
  const porId = new Map([...r.primeiro, ...r.segundo].map((c) => [c.id, c]));
  const finalistas = r.finalistas.map((id) => porId.get(id)).filter((c): c is Cand => !!c);
  const nomeRegiao = r.regioes?.nivel === "uf" ? "Estados" : "Municípios";

  return (
    <div className="space-y-4">
      {/* ── O VENCEDOR ───────────────────────────────────────────────────── */}
      <section className="relative overflow-hidden rounded-[24px] bg-[#004243] p-6 text-white sm:p-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <button type="button" onClick={() => onEscolher(vencedor)} className="flex min-w-0 items-center gap-5 text-left">
            <FotoUrna
              src={vencedor.foto_url}
              nome={vencedor.nome_urna}
              tamanho={104}
              className="border-[3px] border-[#c8f169] bg-white/10 text-white/70"
            />
            <span className="min-w-0">
              <span className="inline-flex rounded-full bg-[#c8f169] px-3 py-1 text-[12px] font-bold text-[#0f2a14]">
                {eleitos.length
                  ? `${eleitos.length > 1 ? "Eleitos" : "Eleito"} no ${doisTurnos ? "2º" : "1º"} turno`
                  : doisTurnos
                    ? "Mais votado no 2º turno"
                    : "Mais votado"}
              </span>
              <span className="mt-2 block break-words text-[clamp(34px,5.2vw,60px)] font-extrabold leading-[0.95] tracking-[-0.04em]">
                {vencedor.nome_urna}
              </span>
              <span className="mt-2 block text-[14px] text-white/75">
                {vencedor.partido_sigla} · {vencedor.numero} ·{" "}
                <b className="tabular font-semibold text-white">{fmt(vencedor.total_votos)}</b> votos
                {eleitos.length > 1 && <> · com {eleitos.slice(1).map((e) => e.nome_urna).join(", ")}</>}
              </span>
            </span>
          </button>

          {b && (
            <div className="w-full shrink-0 lg:w-[400px]">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">
                {doisTurnos ? "O 2º turno" : "Os dois mais votados"}
              </p>
              <div className="mt-3 flex items-end justify-between gap-3">
                <Duelista c={a} pct={pa} cor="text-white" />
                <span className="pb-2 text-[13px] font-semibold text-white/40">×</span>
                <Duelista c={b} pct={pb} cor="text-[#ffb779]" direita />
              </div>
              <div className="mt-3 flex h-2.5 overflow-hidden rounded-full bg-white/10">
                <span className="h-full bg-[#c8f169]" style={{ width: `${fatiaA}%` }} />
                <span className="h-full flex-1 bg-[#ffb779]" />
              </div>
              <p className="tabular mt-2 flex justify-between text-[12px] text-white/60">
                <span>{fmt(a.total_votos)}</span>
                <span>diferença de {fmt(a.total_votos - b.total_votos)}</span>
                <span>{fmt(b.total_votos)}</span>
              </p>
            </div>
          )}
        </div>
      </section>

      {/* ── OS NÚMEROS ───────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Numero rotulo="Votos válidos" valor={fmt(validosFinal)} nota={doisTurnos ? "no 2º turno" : "no 1º turno"} />
        <Numero
          rotulo="Diferença final"
          ajuda="diferenca"
          valor={b ? `${(pa - pb).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} p.p.` : "—"}
          nota={b ? `${fmt(a.total_votos - b.total_votos)} votos` : "candidato único"}
        />
        {r.regioes && finalistas.length >= 2 ? (
          <div className="min-w-0 rounded-[20px] border border-tinta-200 bg-white p-4 sm:p-5">
            <p className={ROTULO}>{nomeRegiao} vencidos</p>
            <p className="tabular mt-1.5 text-[21px] font-bold leading-none tracking-[-0.03em] text-tinta-900 sm:text-[26px]">
              {vitorias[0]} <span className="text-tinta-400">×</span> {vitorias[1]}
            </p>
            <div className="mt-3 flex h-1.5 overflow-hidden rounded-full bg-tinta-100">
              {vitorias.map((v, i) => (
                <span key={i} className="h-full" style={{ width: `${(v / Math.max(1, vitorias.reduce((s, x) => s + x, 0))) * 100}%`, background: forte(i) }} />
              ))}
            </div>
          </div>
        ) : (
          <Numero
            rotulo="Vencedor no 1º turno"
            valor={r.validos.primeiro ? pct((r.primeiro[0].total_votos / r.validos.primeiro) * 100) : "—"}
            nota={`${r.primeiro[0]?.nome_urna ?? ""}`}
          />
        )}
        <Numero rotulo="Candidatos" valor={String(titulos)} nota={`a ${cargo} · ${r.unidade.toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase())}`} />
      </div>

      {/* ── O 1º TURNO E O MAPA ──────────────────────────────────────────── */}
      <div className={`grid grid-cols-1 gap-4 ${r.regioes ? "xl:grid-cols-12" : ""}`}>
        <Tabela r={r} idAtual={idAtual} onEscolher={onEscolher} className={r.regioes ? "xl:col-span-7" : ""} />
        {r.regioes && finalistas.length >= 2 && (
          <div className={`${CAIXA} xl:col-span-5`}>
            <p className={`${ROTULO} flex items-center gap-1`}>
              {r.regioes.nivel === "uf" ? "Quem venceu em cada estado" : "Quem venceu em cada município"}
              <Ajuda id="mapa-vencedor" />
            </p>
            <p className="mt-1 text-[12.5px] text-tinta-500">
              {doisTurnos ? "No 2º turno" : "No 1º turno, entre os mais votados"} · cor mais forte, vitória mais folgada
            </p>
            <div className="mt-4">
              {r.regioes.nivel === "uf" ? (
                <MapaEstados votos={r.regioes.votos} nomes={finalistas.map((f) => f.nome_urna)} />
              ) : (
                <MapaMunicipios uf={r.regioes.uf} votos={r.regioes.votos} nomes={finalistas.map((f) => f.nome_urna)} />
              )}
            </div>
            {r.regioes.nivel === "uf" && <Legenda nomes={finalistas.map((f) => f.nome_urna)} />}
          </div>
        )}
      </div>
    </div>
  );
}

function Duelista({ c, pct: p, cor, direita }: { c: Cand; pct: number; cor: string; direita?: boolean }) {
  return (
    <span className={`flex min-w-0 items-center gap-2.5 ${direita ? "flex-row-reverse text-right" : ""}`}>
      <FotoUrna src={c.foto_url} nome={c.nome_urna} tamanho={44} className="border-white/30 bg-white/10 text-white/70" />
      <span className="min-w-0">
        <span className={`tabular block text-[30px] font-bold leading-none tracking-[-0.03em] ${cor}`}>{pct(p)}</span>
        <span className="mt-1 block truncate text-[12.5px] text-white/75">{c.nome_urna}</span>
      </span>
    </span>
  );
}

function Numero({ rotulo, valor, nota, ajuda }: { rotulo: string; valor: string; nota: string; ajuda?: IdAjuda }) {
  return (
    <div className="min-w-0 rounded-[20px] border border-tinta-200 bg-white p-4 sm:p-5">
      <p className={`${ROTULO} flex items-center gap-1`}>
        {rotulo}
        {ajuda && <Ajuda id={ajuda} />}
      </p>
      <p className="tabular mt-1.5 truncate text-[21px] font-bold leading-none tracking-[-0.03em] text-tinta-900 sm:text-[26px]">{valor}</p>
      <p className="mt-2 truncate text-[12.5px] text-tinta-500">{nota}</p>
    </div>
  );
}

// ── O 1º TURNO (OU O 2º) EM TABELA ─────────────────────────────────────────

function Tabela({
  r,
  idAtual,
  onEscolher,
  className,
}: {
  r: ResumoDisputa;
  idAtual: number;
  onEscolher: (c: CandidatoBusca) => void;
  className: string;
}) {
  const doisTurnos = r.segundo.length >= 2;
  const [turno, setTurno] = useState<1 | 2>(1);
  const [todos, setTodos] = useState(false);
  const lista = turno === 2 && doisTurnos ? r.segundo : r.primeiro;
  const validos = turno === 2 && doisTurnos ? r.validos.segundo : r.validos.primeiro;
  const maior = lista[0]?.total_votos || 1;
  const LIMITE = 6;
  const visiveis = todos ? lista : lista.slice(0, LIMITE);

  return (
    <div className={`${CAIXA} ${className}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className={ROTULO}>Resultado · {turno}º turno</p>
          <p className="mt-1 text-[12.5px] text-tinta-500">
            {fmt(validos)} votos válidos · clique num nome para ver o candidato
          </p>
        </div>
        {doisTurnos && (
          <div className="inline-flex rounded-full border border-tinta-200 bg-tinta-50 p-0.5" role="group" aria-label="Turno">
            {([1, 2] as const).map((t) => (
              <button
                key={t}
                type="button"
                aria-pressed={turno === t}
                onClick={() => setTurno(t)}
                className={`rounded-full px-3.5 py-1 text-[12px] font-semibold transition-colors ${
                  turno === t ? "bg-tinta-800 text-white" : "text-tinta-500 hover:text-tinta-900"
                }`}
              >
                {t}º turno
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="mt-4 divide-y divide-tinta-100">
        {visiveis.map((c, i) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onEscolher(c)}
            className={`group grid w-full grid-cols-[20px_40px_minmax(0,1fr)_auto] items-center gap-3 py-2.5 text-left transition-colors ${
              c.id === idAtual || c.segundo_turno?.id === idAtual ? "bg-tinta-50" : "hover:bg-tinta-50"
            } -mx-2 rounded-xl px-2`}
          >
            <span className="tabular text-[12px] font-semibold text-tinta-400">{i + 1}</span>
            <FotoUrna src={c.foto_url} nome={c.nome_urna} tamanho={40} />
            <span className="min-w-0">
              <span className="flex min-w-0 items-center gap-2">
                <span className="truncate text-[14px] font-semibold text-tinta-900 group-hover:underline">{c.nome_urna}</span>
                <span className="shrink-0 text-[12px] text-tinta-500">{c.partido_sigla}</span>
                {turno === 1 && c.situacao === "2º TURNO" && (
                  <span className="hidden shrink-0 rounded-full bg-[#c8f169]/50 px-2 py-0.5 text-[10.5px] font-semibold text-[#1d3b0c] sm:inline">
                    foi ao 2º turno
                  </span>
                )}
                {/^ELEITO/.test(c.situacao) && (
                  <span className="hidden shrink-0 rounded-full bg-[#c8f169]/50 px-2 py-0.5 text-[10.5px] font-semibold text-[#1d3b0c] sm:inline">
                    eleito
                  </span>
                )}
              </span>
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-tinta-100">
                <span
                  className="block h-full rounded-full bg-tema"
                  style={{ width: `${Math.max(1, (c.total_votos / maior) * 100)}%`, opacity: i === 0 ? 1 : 0.55 }}
                />
              </span>
            </span>
            <span className="text-right">
              <span className="tabular block text-[14px] font-bold text-tinta-900">{validos ? pct((c.total_votos / validos) * 100) : "—"}</span>
              <span className="tabular block text-[11.5px] text-tinta-500">{fmt(c.total_votos)}</span>
            </span>
          </button>
        ))}
      </div>

      {lista.length > LIMITE && (
        <button
          type="button"
          onClick={() => setTodos((v) => !v)}
          className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-tinta-800 px-4 py-2 text-[12.5px] font-semibold text-white transition-opacity hover:opacity-90"
        >
          {todos ? "Mostrar menos" : `Ver os ${lista.length} candidatos`} {!todos && <ArrowRight size={14} />}
        </button>
      )}
    </div>
  );
}

// ── MAPAS DE VENCEDOR ───────────────────────────────────────────────────────

/** Quem liderou ali, e por quantos pontos sobre o 2º entre os finalistas. */
function lider(votos: number[]) {
  const total = votos.reduce((s, x) => s + x, 0);
  if (!total) return null;
  const ordem = votos.map((v, i) => [v, i] as const).sort((a, b) => b[0] - a[0]);
  const margem = ((ordem[0][0] - (ordem[1]?.[0] ?? 0)) / total) * 100;
  return { i: ordem[0][1], margem, pct: (ordem[0][0] / total) * 100 };
}

function Legenda({ nomes }: { nomes: string[] }) {
  return (
    <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[12px] text-tinta-600">
      {nomes.map((n, i) => (
        <span key={n} className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full" style={{ background: forte(i) }} />
          {n}
        </span>
      ))}
    </div>
  );
}

type EstadoFeature = Feature<Geometry, { uf: string; nome: string }>;

function MapaEstados({ votos, nomes }: { votos: Record<string, number[]>; nomes: string[] }) {
  const [features, setFeatures] = useState<EstadoFeature[] | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; uf: string; nome: string } | null>(null);

  useEffect(() => {
    let vivo = true;
    fetch("/brasil-estados.json")
      .then((r) => r.json())
      .then((g) => vivo && setFeatures(g?.features ?? []))
      .catch(() => vivo && setFeatures([]));
    return () => {
      vivo = false;
    };
  }, []);

  const desenho = useMemo(() => {
    if (!features?.length) return null;
    const fc = { type: "FeatureCollection", features } as unknown as GeoPermissibleObjects;
    const p = geoPath(geoMercator().fitSize([560, 540], fc));
    return features.map((f) => ({ uf: f.properties.uf, nome: f.properties.nome, d: p(f as unknown as GeoPermissibleObjects) || "" }));
  }, [features]);

  if (!desenho) return <div className="h-[300px] animate-pulse rounded-2xl bg-tinta-100" />;

  const dica = tip ? lider(votos[tip.uf] ?? []) : null;
  return (
    <div className="relative">
      <svg viewBox="0 0 560 540" className="block h-auto w-full" role="img" aria-label="Vencedor em cada estado">
        {desenho.map((e) => {
          const l = lider(votos[e.uf] ?? []);
          return (
            <path
              key={e.uf}
              d={e.d}
              fill={l ? RAMPAS[l.i % RAMPAS.length][nivel(l.margem)] : "var(--tinta-100)"}
              stroke="var(--card)"
              strokeWidth={1.2}
              onMouseMove={(ev) => {
                const r = (ev.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setTip({ x: ev.clientX - r.left, y: ev.clientY - r.top, uf: e.uf, nome: e.nome });
              }}
              onMouseLeave={() => setTip(null)}
            />
          );
        })}
      </svg>
      {tip && dica && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg bg-tinta-900 px-2.5 py-1.5 text-[11.5px] text-tinta-50 shadow-lg [@media(hover:none)]:hidden"
          style={{ left: Math.min(tip.x + 12, 300), top: tip.y + 12 }}
        >
          <div className="font-bold">{tip.nome}</div>
          <div className="tabular text-tinta-300">
            {nomes[dica.i]} · {pct(dica.pct)} · +{dica.margem.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} p.p.
          </div>
        </div>
      )}
    </div>
  );
}

function MapaMunicipios({ uf, votos, nomes }: { uf: string; votos: Record<string, number[]>; nomes: string[] }) {
  const pintura = useMemo<PinturaMapa>(() => {
    // A malha às vezes usa o nome antigo da cidade: mesmo apelido do MapaVotos.
    const apelidos = (APELIDOS_MUNICIPIOS as Record<string, Record<string, string>>)[uf] ?? {};
    const porChave = new Map<string, number[]>();
    for (const [m, v] of Object.entries(votos)) {
      const k = chave(m);
      porChave.set(apelidos[k] ?? k, v);
    }
    return {
      cor: (k) => {
        const l = lider(porChave.get(k) ?? []);
        return l ? RAMPAS[l.i % RAMPAS.length][nivel(l.margem)] : null;
      },
      dica: (k) => {
        const l = lider(porChave.get(k) ?? []);
        return l ? `${nomes[l.i]} · ${pct(l.pct)} · +${l.margem.toLocaleString("pt-BR", { maximumFractionDigits: 1 })} p.p.` : "sem voto";
      },
      legenda: nomes.map((n, i) => ({ cor: forte(i), rotulo: n })),
    };
  }, [uf, votos, nomes]);
  return <MapaVotos uf={uf} votosPorMunicipio={{}} pintura={pintura} />;
}
