"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { ondeDisputa } from "@/lib/eleicao";
import { FotoUrna } from "@/components/estrategia/seletor-candidatos";
import type { CandidatoBusca } from "@/components/estrategia/painel-estrategia-eleitoral";

/**
 * Ano + busca de qualquer candidato com voto no estado do mapa (o presidente
 * entra junto, do índice "BR"). Usada pelas abas Comparar e Evolução.
 */
export function BuscaCandidato({
  ufMapa,
  anoInicial,
  excluirId,
  onEscolher,
}: {
  ufMapa: string;
  anoInicial: number;
  excluirId: number;
  onEscolher: (c: CandidatoBusca) => void;
}) {
  const [busca, setBusca] = useState("");
  const [ano, setAno] = useState(anoInicial);
  const [sugestoes, setSugestoes] = useState<CandidatoBusca[]>([]);
  const [buscou, setBuscou] = useState("");

  useEffect(() => {
    if (busca.trim().length < 2) return;
    const t = setTimeout(async () => {
      const p = new URLSearchParams({ q: busca.trim(), ano: String(ano), uf: ufMapa, exato: "1" });
      try {
        const j = await (await fetch(`/api/eleicao?${p}`)).json();
        const daqui: CandidatoBusca[] = j.candidatos ?? [];
        const br =
          ano % 4 === 2
            ? (await (await fetch(`/api/eleicao?${new URLSearchParams({ q: busca.trim(), ano: String(ano), uf: "BR", exato: "1" })}`)).json())
                .candidatos ?? []
            : [];
        setSugestoes([...br, ...daqui].filter((c) => c.id !== excluirId).slice(0, 12));
        setBuscou(`${busca.trim()}|${ano}`);
      } catch {
        setSugestoes([]);
        setBuscou(`${busca.trim()}|${ano}`);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [busca, ano, ufMapa, excluirId]);

  return (
    <div className="flex flex-1 flex-col gap-2 sm:flex-row">
      <div className="grid grid-cols-3 rounded-xl border border-tinta-200 bg-tinta-50 p-1 text-[12px] sm:inline-flex">
        {[2022, 2024, 2026].map((x) => (
          <button
            key={x}
            onClick={() => setAno(x)}
            className={`rounded-lg px-3 py-1.5 font-bold transition ${ano === x ? "bg-tinta-800 text-white" : "text-tinta-600"}`}
          >
            {x}
          </button>
        ))}
      </div>
      <div className="relative flex-1">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-tinta-400" />
        <input
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Nome, número ou partido…"
          className="h-10 w-full rounded-xl border border-tinta-200 bg-white pl-9 pr-3 text-[13px] outline-none focus:border-tema"
        />
        {busca.trim().length >= 2 && sugestoes.length === 0 && buscou === `${busca.trim()}|${ano}` && (
          <div className="absolute left-0 right-0 top-11 z-40 rounded-xl border border-tinta-200 bg-white p-3 text-[12.5px] text-tinta-600 shadow-xl">
            Ninguém encontrado em {ano}. Experimente outro ano acima.
          </div>
        )}
        {busca.trim().length >= 2 && sugestoes.length > 0 && (
          <div className="absolute left-0 right-0 top-11 z-40 max-h-72 overflow-y-auto rounded-xl border border-tinta-200 bg-white p-1.5 shadow-xl">
            {sugestoes.map((c) => (
              <button
                key={c.id}
                onClick={() => {
                  setBusca("");
                  setSugestoes([]);
                  onEscolher(c);
                }}
                className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-tinta-50"
              >
                <FotoUrna src={c.foto_url} nome={c.nome_urna} tamanho={36} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[12.5px] font-bold text-tinta-900">{c.nome_urna}</span>
                  <span className="block truncate text-[11px] text-tinta-500">
                    {c.partido_sigla} · {c.cargo.toLowerCase()} · {ondeDisputa(c)} · {c.ano}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
