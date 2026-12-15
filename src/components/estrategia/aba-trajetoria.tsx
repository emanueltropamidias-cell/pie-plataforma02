"use client";

import { useMemo } from "react";
import { ArrowUpRight, History, TrendingUp } from "lucide-react";
import { ondeDisputa } from "@/lib/eleicao";
import type { CandidaturaAnterior } from "@/lib/historia-candidato";
import { FotoUrna } from "@/components/estrategia/seletor-candidatos";
import type { CandidatoBusca, RaioXCandidato } from "@/components/estrategia/painel-estrategia-eleitoral";
import { CAIXA, Carregando, SemDado, SeloResultado, Titulo, fmt, useExtra } from "./comum";

// O mesmo político em 2022, 2024 e 2026, e antes disso (2010 a 2020) pelo
// registro de candidatura, sem votos: quem já teve mandato não some.
//
// A ligação é pelo título de eleitor, que o TSE publica nos três anos (o CPF
// some em 2024). Nome igual não liga ninguém: há dezenas de "JOSÉ DA SILVA".
//
// Onde ganhou e perdeu voto entre duas candidaturas fica na aba Evolução.

type Candidato = CandidatoBusca & { total_votos: number };

export function AbaTrajetoria({
  raioX,
  onEscolher,
  onAbrirEvolucao,
}: {
  raioX: RaioXCandidato;
  onEscolher: (c: CandidatoBusca) => void;
  onAbrirEvolucao: () => void;
}) {
  const c = raioX.candidato;
  const lista = useExtra<Candidato[]>(c.id, "trajetoria");
  const antigas = useExtra<CandidaturaAnterior[]>(c.id, "anteriores") ?? [];
  // Uma linha por ano: o 2º turno entra como detalhe do 1º.
  const porAno = useMemo(() => (lista ?? []).filter((x) => x.turno === 1 || !(lista ?? []).some((y) => y.ano === x.ano && y.turno === 1 && y.cargo === x.cargo)), [lista]);

  if (lista === undefined) return <div className={CAIXA}><Carregando linhas={4} /></div>;
  if (lista === null)
    return (
      <div className={CAIXA}>
        <SemDado>A ligação entre candidaturas de anos diferentes ainda não foi gerada para {c.ano} em {c.uf}.</SemDado>
      </div>
    );

  const maior = Math.max(...porAno.map((x) => x.total_votos), 1);

  return (
    <div className="grid gap-4 xl:grid-cols-12">
      <div className={`${CAIXA} xl:col-span-5`}>
        <Titulo
          icone={<History size={13} />}
          ajuda="aba-trajetoria" sobre="Trajetória"
          titulo={porAno.length + antigas.length > 1 ? `${porAno.length + antigas.length} eleições disputadas` : "Primeira eleição desde 2010"}
          nota="Candidaturas desde 2010 ligadas pelo título de eleitor. Antes de 2022, só o registro do TSE, sem votos."
        />
        <ol className="relative space-y-2 border-l border-tinta-200 pl-4">
          {porAno.map((x) => (
            <li key={x.id} className="relative">
              <span className={`absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-full ${x.id === c.id ? "bg-tema" : "bg-tinta-300"}`} />
              <button
                onClick={() => onEscolher(x)}
                className={`flex w-full min-w-0 items-center gap-3 rounded-xl border p-2.5 text-left transition ${x.id === c.id ? "border-tema bg-tinta-100" : "border-tinta-200 hover:bg-tinta-50"}`}
              >
                <FotoUrna src={x.foto_url} nome={x.nome_urna} tamanho={44} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold text-tinta-500">{x.ano} · {x.cargo.toLowerCase()} · {ondeDisputa(x)}</span>
                  <span className="block truncate text-[12.5px] font-bold text-tinta-900">{x.nome_urna} <span className="font-medium text-tinta-500">({x.partido_sigla})</span></span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <SeloResultado situacao={x.situacao} segundo={x.segundo_turno} />
                    {lista.some((y) => y.ano === x.ano && y.turno === 2 && y.cargo === x.cargo) && (
                      <span className="text-[10.5px] font-semibold text-tinta-500">teve 2º turno</span>
                    )}
                  </span>
                  <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-tinta-100">
                    <span className="block h-full rounded-full bg-tema" style={{ width: `${Math.max(2, (x.total_votos / maior) * 100)}%` }} />
                  </span>
                </span>
                <span className="tabular shrink-0 text-[13px] font-extrabold text-tinta-900">{fmt(x.total_votos)}</span>
              </button>
            </li>
          ))}
          {antigas.map((x) => (
            <li key={`${x.ano}${x.cargo}${x.ue}`} className="relative">
              <span className="absolute -left-[21px] top-4 h-2.5 w-2.5 rounded-full border border-tinta-300 bg-white" />
              <div className="flex min-w-0 items-center gap-3 rounded-xl border border-dashed border-tinta-200 p-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold text-tinta-500">
                    {x.ano} · {x.cargo.toLowerCase()} · {x.ue && x.ue !== x.uf ? `${x.ue} (${x.uf})` : x.uf}
                  </span>
                  <span className="block truncate text-[12.5px] font-bold text-tinta-900">{x.partido}</span>
                  <span className="mt-1 flex flex-wrap items-center gap-1.5">
                    <SeloResultado situacao={x.situacao} />
                    {x.segundoTurno && <span className="text-[10.5px] font-semibold text-tinta-500">teve 2º turno</span>}
                  </span>
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-tinta-400">sem votos nos dados</span>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="xl:col-span-7">
        <div className={CAIXA}>
          <Titulo icone={<TrendingUp size={13} />} sobre="Evolução" titulo="Onde ganhou e onde perdeu voto" />
          <p className="mb-4 text-[13px] leading-relaxed text-tinta-700">
            {porAno.length > 1
              ? `Compare ${c.nome_urna} com qualquer uma destas candidaturas no mapa: cidade a cidade, bairro a bairro e local de votação a local de votação.`
              : `Não há outra candidatura desta pessoa nos dados, mas dá para comparar ${c.nome_urna} com qualquer outro candidato.`}
          </p>
          <button
            onClick={onAbrirEvolucao}
            className="inline-flex items-center gap-2 rounded-full bg-tema px-4 py-2 text-[13px] font-bold text-white transition hover:opacity-90"
          >
            Abrir a aba Evolução <ArrowUpRight size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
