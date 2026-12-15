"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { rotuloPartido, slugPartido, type Partido } from "@/lib/partidos";
import { BolinhaPartido } from "@/components/partidos/bolinha";

// A porta da vitrine (pedido do Emanuel em 15/12/2026): a busca no mesmo
// formato da área Perfil dos políticos e, embaixo, uma bolinha com a logo de
// cada partido para a pessoa escolher. A busca só filtra as bolinhas: por
// nome, sigla ou número, sem ligar para acento ou maiúscula.

const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function EscolhaPartido({ ativos, extintos }: { ativos: Partido[]; extintos: Partido[] }) {
  const [q, setQ] = useState("");
  const [antigos, setAntigos] = useState(false);
  const termo = sem(q.trim());

  const lista = useMemo(() => {
    const base = [...ativos].sort((a, b) => a.numero - b.numero);
    const todos = antigos ? [...base, ...[...extintos].sort((a, b) => a.numero - b.numero)] : base;
    if (!termo) return todos;
    return todos.filter((p) => String(p.numero).startsWith(termo) || sem(p.sigla).includes(termo) || sem(p.nome).includes(termo));
  }, [ativos, extintos, antigos, termo]);

  return (
    <div className="rounded-[20px] border border-tinta-200 bg-white p-5 sm:p-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-500">Ache o partido</p>
      <h2 className="mt-1 text-[18px] font-extrabold tracking-tight text-tinta-900">Qual partido você quer conhecer?</h2>
      <p className="mt-0.5 text-[12.5px] text-tinta-500">
        Digite o nome, a sigla ou o número, ou escolha uma logo abaixo. Cada partido mostra onde fica entre esquerda e direita, quantos eleitos tem,
        o estatuto e de onde veio.
      </p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-tinta-400" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ex.: PT, Republicanos, 22, Partido Novo…"
            className="h-12 w-full rounded-xl border border-tinta-200 bg-white pl-10 pr-3 text-[14.5px] outline-none focus:border-tema"
            aria-label="Buscar partido"
          />
        </div>
        <div className="grid grid-cols-2 rounded-xl border border-tinta-200 bg-tinta-50 p-1 text-[12.5px] sm:inline-flex">
          {(
            [
              [false, `Em atividade (${ativos.length})`],
              [true, "Incluir os extintos"],
            ] as const
          ).map(([v, r]) => (
            <button
              key={r}
              type="button"
              onClick={() => setAntigos(v)}
              className={`rounded-lg px-3.5 py-2 font-bold transition ${antigos === v ? "bg-tinta-800 text-white" : "text-tinta-600"}`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {lista.length ? (
        <ul className="mt-5 grid grid-cols-3 gap-x-2 gap-y-4 min-[420px]:grid-cols-4 sm:grid-cols-6 lg:grid-cols-8 xl:grid-cols-10">
          {lista.map((p) => (
            <li key={p.sigla} className="min-w-0">
              <Link
                href={`/partidos/${slugPartido(p)}`}
                title={p.nome}
                className="group flex flex-col items-center gap-1.5 rounded-xl px-1 py-2 text-center transition hover:bg-tinta-50"
              >
                <span className={`transition group-hover:scale-105 ${p.virou ? "opacity-60 grayscale-[40%]" : ""}`}>
                  <BolinhaPartido p={p} tamanho={60} />
                </span>
                <span className="w-full truncate text-[12px] font-bold leading-tight text-tinta-800">{rotuloPartido(p)}</span>
                <span className="-mt-1 text-[11px] tabular text-tinta-400">{p.virou ? "extinto" : `nº ${p.numero}`}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-xl bg-tinta-50 px-4 py-3 text-[13px] text-tinta-600">
          Nenhum partido com “{q.trim()}”.{" "}
          {!antigos && (
            <button type="button" onClick={() => setAntigos(true)} className="font-bold text-tema underline underline-offset-2">
              Procurar também nos que deixaram de existir
            </button>
          )}
        </p>
      )}
    </div>
  );
}
