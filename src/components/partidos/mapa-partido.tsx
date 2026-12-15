"use client";

import { useState } from "react";
import { MapaBrasil } from "@/components/estrategia/mapa-brasil";

// Onde o partido elege: o mapa do Brasil pintado pelo número de eleitos, com a
// troca entre a última eleição geral e a última municipal.

export function MapaPartido({
  nome,
  geral,
  municipal,
  anoGeral,
  anoMunicipal,
}: {
  nome: string;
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
