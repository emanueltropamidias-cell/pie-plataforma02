"use client";

import { useEffect, useMemo, useState } from "react";
import { geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import type { Feature, Geometry } from "geojson";
import { RAMPA_VOTOS } from "@/lib/rampa-votos";
import { ChevronRight } from "lucide-react";

// A votação de um candidato nacional (presidente), estado a estado.
//
// ── REESCRITO EM 10/12/2026 ─────────────────────────────────────────────────
//
// Era um painel de "inteligência geopolítica": macrorregiões em cinco cores
// saturadas, bancadas federais e eleitorado digitados à mão, cartões de
// Congresso e uma dica de navegação. Nada disso falava do candidato aberto, e
// os números à mão envelheciam. Agora é só o voto dele: mapa de calor em
// petróleo (a cor da marca) e a lista dos estados, os dois clicáveis para
// descer ao mapa municipal.

type EstadoFeature = Feature<Geometry, { uf: string; nome: string; regiao: string }>;

const W = 600;
const H = 580;

// A rampa única do voto (src/lib/rampa-votos.ts): 5 classes por quintil dos estados com voto.
const RAMPA_PADRAO = RAMPA_VOTOS;

/** Texto branco ou escuro, conforme o fundo (rampa de partido amarelo precisa de texto escuro). */
function textoSobre(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const lum = (0.299 * ((n >> 16) & 255) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  return lum < 0.6 ? "#ffffff" : "#3b3a35";
}

const fmt = (n: number) => n.toLocaleString("pt-BR");

export function MapaBrasil({
  ufAtiva,
  votosPorUf,
  ufsComDados,
  onSelecionarUf,
  textos,
  rampa,
  corBarra,
}: {
  ufAtiva?: string;
  votosPorUf?: Record<string, number>;
  ufsComDados?: string[];
  onSelecionarUf?: (uf: string) => void;
  /** Para contar outra coisa que não voto (a aba Partidos conta eleitos). */
  textos?: { titulo: string; dica: string; unidade: string; ranking: string; vazio: string };
  /** 5 cores do claro ao escuro; sem ela, a rampa do voto. A aba Partidos usa a cor do partido. */
  rampa?: readonly string[];
  /** Cor das barras do ranking; sem ela, a cor da marca. */
  corBarra?: string;
}) {
  const RAMPA = rampa && rampa.length === 5 ? rampa : RAMPA_PADRAO;
  const t = textos ?? {
    titulo: "Votos em cada estado",
    dica: "Clique num estado para ver cidade por cidade.",
    unidade: "votos",
    ranking: "Onde teve mais voto",
    vazio: "Sem votos por estado nesta eleição.",
  };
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

  const votos = useMemo(() => votosPorUf ?? {}, [votosPorUf]);
  const total = useMemo(() => Object.values(votos).reduce((s, v) => s + v, 0), [votos]);

  // Cortes pelos quintis dos estados com voto: em votos absolutos, São Paulo
  // sozinho levaria a cor mais escura e o resto do país ficaria claro igual.
  const cortes = useMemo(() => {
    const v = Object.values(votos).filter((x) => x > 0).sort((a, b) => a - b);
    if (!v.length) return [];
    return [0.2, 0.4, 0.6, 0.8].map((p) => v[Math.min(v.length - 1, Math.floor(p * v.length))]);
  }, [votos]);
  const classe = (n: number) => {
    let i = 0;
    while (i < cortes.length && n > cortes[i]) i++;
    return i;
  };

  const desenho = useMemo(() => {
    if (!features?.length) return null;
    const fc = { type: "FeatureCollection", features } as unknown as GeoPermissibleObjects;
    const p = geoPath(geoMercator().fitSize([W, H], fc));
    return features.map((f) => {
      const [cx, cy] = p.centroid(f as unknown as GeoPermissibleObjects);
      return { uf: f.properties.uf, nome: f.properties.nome, d: p(f as unknown as GeoPermissibleObjects) || "", cx, cy };
    });
  }, [features]);

  const nomes = useMemo(() => new Map((desenho ?? []).map((e) => [e.uf, e.nome])), [desenho]);
  const ranking = useMemo(
    () =>
      Object.entries(votos)
        .filter(([uf, v]) => v > 0 && nomes.has(uf))
        .sort((a, b) => b[1] - a[1]),
    [votos, nomes],
  );
  const maior = ranking[0]?.[1] ?? 1;
  const semDados = (uf: string) => !!ufsComDados && !ufsComDados.includes(uf);

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      <div className="relative min-w-0 rounded-[20px] border border-tinta-200 bg-white p-4 sm:p-6 xl:col-span-8">
        <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-500">Brasil · por estado</p>
            <h3 className="mt-1 text-[17px] font-bold tracking-[-0.02em] text-tinta-900">{t.titulo}</h3>
            <p className="mt-0.5 text-[12.5px] text-tinta-500">{t.dica}</p>
          </div>
          {cortes.length > 0 && (
            <div className="flex items-center gap-1.5 text-[11px] text-tinta-500">
              menos
              {RAMPA.map((c) => (
                <span key={c} className="h-2.5 w-5 rounded-sm" style={{ background: c }} />
              ))}
              mais
            </div>
          )}
        </div>

        {!desenho ? (
          <div className="h-[360px] animate-pulse rounded-2xl bg-tinta-100" />
        ) : (
          <div className="relative mx-auto max-w-[600px]">
            <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label="Votos por estado">
              {desenho.map((e) => {
                const ativo = e.uf === ufAtiva;
                const v = votos[e.uf] ?? 0;
                // Estado sem arquivo nesta eleição: cinza e sem clique.
                const bloqueado = semDados(e.uf);
                return (
                  <path
                    key={e.uf}
                    d={e.d}
                    fill={bloqueado || !v ? "var(--tinta-100)" : RAMPA[classe(v)]}
                    stroke={ativo ? "var(--tinta-900)" : "var(--card)"}
                    strokeWidth={ativo ? 2.2 : 1.2}
                    className={bloqueado ? "cursor-not-allowed" : "cursor-pointer transition-opacity hover:opacity-85"}
                    onClick={() => !bloqueado && onSelecionarUf?.(e.uf)}
                    onMouseMove={(ev) => {
                      const r = (ev.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                      setTip({ x: ev.clientX - r.left, y: ev.clientY - r.top, uf: e.uf, nome: e.nome });
                    }}
                    onMouseLeave={() => setTip(null)}
                  />
                );
              })}
              <g className="pointer-events-none select-none">
                {desenho.map((e) => (
                  <text
                    key={e.uf}
                    x={e.cx}
                    y={e.cy}
                    textAnchor="middle"
                    dominantBaseline="central"
                    className="text-[10px] font-semibold"
                    fill={(votos[e.uf] ?? 0) > 0 ? textoSobre(RAMPA[classe(votos[e.uf] ?? 0)]) : "#3b3a35"}
                  >
                    {e.uf}
                  </text>
                ))}
              </g>
            </svg>
            {tip && (
              <div
                className="pointer-events-none absolute z-10 rounded-lg bg-tinta-900 px-2.5 py-1.5 text-[11.5px] text-tinta-50 shadow-lg [@media(hover:none)]:hidden"
                style={{ left: Math.min(tip.x + 12, 420), top: tip.y + 12 }}
              >
                <div className="font-bold">{tip.nome}</div>
                <div className="tabular text-tinta-300">
                  {fmt(votos[tip.uf] ?? 0)} {t.unidade}
                  {total
                    ? ` · ${(((votos[tip.uf] ?? 0) / total) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% do total`
                    : ""}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="min-w-0 rounded-[20px] border border-tinta-200 bg-white p-5 xl:col-span-4">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-500">{t.ranking}</p>
        <div className="mt-3 space-y-0.5">
          {ranking.slice(0, 10).map(([uf, v], i) => (
            <button
              key={uf}
              type="button"
              onClick={() => onSelecionarUf?.(uf)}
              className="group flex w-full flex-col gap-1.5 rounded-xl p-2 text-left transition hover:bg-tinta-50"
            >
              <span className="flex min-w-0 items-center justify-between gap-2 text-[13px]">
                <span className="flex min-w-0 items-center gap-2 font-semibold text-tinta-800">
                  <span className="tabular w-4 shrink-0 text-[11px] text-tinta-400">{i + 1}</span>
                  <span className="truncate group-hover:underline">{nomes.get(uf)}</span>
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <span className="tabular font-bold text-tinta-900">{fmt(v)}</span>
                  <ChevronRight size={13} className="text-tinta-300 group-hover:text-tinta-600" />
                </span>
              </span>
              <span className="block h-1.5 overflow-hidden rounded-full bg-tinta-100">
                <span className={`block h-full rounded-full ${corBarra ? "" : "bg-tema"}`} style={{ width: `${(v / maior) * 100}%`, background: corBarra }} />
              </span>
            </button>
          ))}
          {!ranking.length && <p className="text-[12.5px] text-tinta-500">{t.vazio}</p>}
        </div>
      </div>
    </div>
  );
}
