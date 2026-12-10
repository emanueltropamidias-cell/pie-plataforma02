"use client";

import { useEffect, useMemo, useState } from "react";
import { geoMercator, geoPath, type GeoPermissibleObjects } from "d3-geo";
import type { Feature, Geometry } from "geojson";
import { chave } from "@/lib/eleicao";
import APELIDOS_MUNICIPIOS from "@/lib/municipios-apelidos.json";
import { ControlesZoom } from "./bairros-salvador";
import { RAMPA_VOTOS } from "@/lib/rampa-votos";
import { useZoom } from "./usar-zoom";

// Os locais de votação da cidade como pontos sobre o contorno do município
// (10/12/2026). Serve para QUALQUER cidade: o contorno vem da malha do estado
// e a posição de cada local, das coordenadas que o TSE publica no cadastro de
// locais. Salvador continua com o mapa de bairros (bairros-salvador.tsx);
// capital que ganhar malha de bairros passa a usar a mesma peça.
//
// O tamanho do ponto é proporcional à raiz dos votos (a ÁREA cresce com o
// voto, não o raio — senão o local com o dobro de votos parece quatro vezes
// maior). A cor segue a fatia dos eleitores do local que votou no candidato.

export type LocalNoMapa = {
  zona: number;
  local: string;
  bairro: string | null;
  lat: number | null;
  lon: number | null;
  eleitores: number | null;
  votos: number;
};

type MunFeature = Feature<Geometry, { name?: string; nome?: string }>;

const W = 800;
const H = 640;
// As quatro faixas mais fortes da rampa única: a mais clara some sobre o fundo.
const RAMPA = RAMPA_VOTOS.slice(1);

export function MapaLocais({ uf, municipio, locais }: { uf: string; municipio: string; locais: LocalNoMapa[] }) {
  const [contorno, setContorno] = useState<{ chave: string; f: MunFeature | null } | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; l: LocalNoMapa } | null>(null);
  const zoom = useZoom(W, H);
  const { ref, arrastando, arrastar, transform, escala } = zoom;
  const alvo = `${uf}|${municipio}`;

  useEffect(() => {
    let vivo = true;
    const url = uf === "BA" ? "/bahia-municipios.json" : `/malhas/${uf.toLowerCase()}-municipios.json`;
    const apelidos = (APELIDOS_MUNICIPIOS as Record<string, Record<string, string>>)[uf] ?? {};
    const k = chave(municipio);
    const procurado = apelidos[k] ?? k;
    fetch(url)
      .then((r) => r.json())
      .then((g) => {
        const f = ((g?.features ?? []) as MunFeature[]).find((x) => chave(x.properties?.name || x.properties?.nome || "") === procurado) ?? null;
        if (vivo) setContorno({ chave: alvo, f });
      })
      .catch(() => vivo && setContorno({ chave: alvo, f: null }));
    return () => {
      vivo = false;
    };
  }, [uf, municipio, alvo]);

  const comPonto = useMemo(() => locais.filter((l) => l.lat !== null && l.lon !== null), [locais]);

  const desenho = useMemo(() => {
    const f = contorno?.chave === alvo ? contorno.f : null;
    if (!comPonto.length) return null;
    // Enquadra pelos locais, e não pelo município: a zona rural é grande e
    // vazia, e o voto ficava espremido num canto. O contorno aparece em volta.
    const pontos = {
      type: "MultiPoint",
      coordinates: comPonto.map((l) => [l.lon as number, l.lat as number]),
    } as unknown as GeoPermissibleObjects;
    const proj = geoMercator().fitExtent(
      [
        [24, 24],
        [W - 24, H - 24],
      ],
      pontos,
    );
    const maior = Math.max(...comPonto.map((l) => l.votos), 1);
    const fatias = comPonto.map((l) => (l.eleitores ? l.votos / l.eleitores : 0)).sort((a, b) => a - b);
    const q = (p: number) => fatias[Math.min(fatias.length - 1, Math.floor(p * fatias.length))] ?? 0;
    const cortes = [q(0.25), q(0.5), q(0.75)];
    const pts = comPonto
      .map((l) => {
        const [x, y] = proj([l.lon as number, l.lat as number]) ?? [0, 0];
        const fatia = l.eleitores ? l.votos / l.eleitores : 0;
        let c = 0;
        while (c < cortes.length && fatia > cortes[c]) c++;
        return { l, x, y, r: 3 + Math.sqrt(l.votos / maior) * 16, cor: RAMPA[c] };
      })
      // Os maiores por baixo, para os pequenos continuarem clicáveis.
      .sort((a, b) => b.r - a.r);
    return { d: f ? geoPath(proj)(f as unknown as GeoPermissibleObjects) || "" : "", pts };
  }, [contorno, alvo, comPonto]);

  if (!comPonto.length)
    return <p className="rounded-xl bg-tinta-50 p-4 text-[12.5px] text-tinta-500">O TSE não publicou as coordenadas dos locais desta cidade.</p>;
  if (!desenho || contorno?.chave !== alvo) return <div className="h-[360px] animate-pulse rounded-2xl bg-tinta-100" />;

  return (
    <div className="relative overflow-hidden rounded-2xl bg-tinta-50">
      <ControlesZoom zoom={zoom} />
      <svg
        ref={ref}
        viewBox={`0 0 ${W} ${H}`}
        className={`block h-auto w-full touch-none select-none ${arrastando ? "cursor-grabbing" : "cursor-grab"}`}
        role="img"
        aria-label={`Locais de votação em ${municipio}`}
        {...arrastar}
      >
        <g transform={transform}>
          {desenho.d && <path d={desenho.d} fill="var(--card)" stroke="var(--tinta-300)" strokeWidth={escala(1.2)} />}
          {desenho.pts.map((p) => (
            <circle
              key={`${p.l.zona}_${p.l.local}`}
              cx={p.x}
              cy={p.y}
              r={escala(p.r)}
              fill={p.cor}
              fillOpacity={0.82}
              stroke="#ffffff"
              strokeWidth={escala(1)}
              onMouseMove={(e) => {
                const r = (e.currentTarget.ownerSVGElement as SVGSVGElement).getBoundingClientRect();
                setTip({ x: e.clientX - r.left, y: e.clientY - r.top, l: p.l });
              }}
              onMouseLeave={() => setTip(null)}
            />
          ))}
        </g>
      </svg>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-xl bg-white/90 px-3 py-2 text-[11px] text-tinta-600">
        <span className="font-semibold text-tinta-800">Tamanho</span> = votos · <span className="font-semibold text-tinta-800">cor</span> = fatia dos
        eleitores do local
      </div>
      {tip && (
        <div
          className="pointer-events-none absolute z-10 max-w-[280px] rounded-lg bg-tinta-900 px-2.5 py-1.5 text-[11.5px] text-tinta-50 shadow-lg [@media(hover:none)]:hidden"
          style={{ left: Math.min(tip.x + 12, 480), top: tip.y + 12 }}
        >
          <div className="font-bold">{tip.l.local}</div>
          <div className="text-tinta-300">
            {tip.l.bairro ?? "bairro não informado"} · zona {tip.l.zona}
          </div>
          <div className="tabular text-tinta-100">
            {tip.l.votos.toLocaleString("pt-BR")} votos
            {tip.l.eleitores ? ` · ${((tip.l.votos / tip.l.eleitores) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}% dos ${tip.l.eleitores.toLocaleString("pt-BR")} eleitores` : ""}
          </div>
        </div>
      )}
    </div>
  );
}
