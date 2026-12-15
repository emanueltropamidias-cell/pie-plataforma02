"use client";

import { useState } from "react";
import { MapaBrasil } from "@/components/estrategia/mapa-brasil";

// Onde o partido elege: o mapa do Brasil pintado pelo número de eleitos, com a
// troca entre a última eleição geral e a última municipal. Pintado na cor do
// próprio partido, suavizada (pedido do Emanuel em 15/12/2026): misturada com
// branco, do bem claro até 85% da cor, para não gritar.

const MISTURA = [0.16, 0.34, 0.52, 0.7, 0.85];

function misturar(hex: string, forca: number) {
  const n = parseInt(hex.replace("#", ""), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(255 + (v - 255) * forca));
  return "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("");
}

export function rampaDoPartido(cor: string) {
  return MISTURA.map((f) => misturar(cor, f));
}

export function MapaPartido({
  nome,
  cor,
  geral,
  municipal,
  anoGeral,
  anoMunicipal,
}: {
  nome: string;
  cor: string;
  geral: Record<string, number>;
  municipal: Record<string, number>;
  anoGeral: number;
  anoMunicipal: number;
}) {
  const [qual, setQual] = useState<"geral" | "municipal">("municipal");
  const dados = qual === "geral" ? geral : municipal;
  const ano = qual === "geral" ? anoGeral : anoMunicipal;
  return (
    <div className="space-y-3">
      <div className="inline-flex rounded-xl border border-tinta-200 bg-tinta-50 p-1 text-[12.5px]">
        {(
          [
            ["municipal", `Prefeitos e vereadores (${anoMunicipal})`],
            ["geral", `Deputados, senadores e governadores (${anoGeral})`],
          ] as const
        ).map(([k, r]) => (
          <button
            key={k}
            type="button"
            onClick={() => setQual(k)}
            className={`rounded-lg px-3 py-1.5 font-bold transition ${qual === k ? "bg-tinta-800 text-white" : "text-tinta-600 hover:bg-white"}`}
          >
            {r}
          </button>
        ))}
      </div>
      <MapaBrasil
        key={qual}
        votosPorUf={dados}
        rampa={rampaDoPartido(cor)}
        corBarra={misturar(cor, 0.78)}
        textos={{
          titulo: `Onde o ${nome} elegeu em ${ano}`,
          dica: "Quanto mais escuro, mais eleitos no estado.",
          unidade: "eleitos",
          ranking: "Estados com mais eleitos",
          vazio: `Nenhum eleito em ${ano}.`,
        }}
      />
    </div>
  );
}
