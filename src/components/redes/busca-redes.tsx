"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, MapPinned, Search } from "lucide-react";
import UFS from "@/lib/ufs.json";
import { ondeDisputa } from "@/lib/eleicao";
import type { LinkRede } from "@/lib/redes/links";
import type { CandidatoBusca } from "@/components/estrategia/painel-estrategia-eleitoral";
import { FotoUrna } from "@/components/estrategia/seletor-candidatos";
import { SeloResultado } from "@/components/estrategia/comum";
import { LinksRedes } from "@/components/redes/links-redes";
import { fmt } from "@/lib/formato";

// Ache o político e as redes dele: um nome, e cada resultado já mostra os @
// clicáveis e leva para o "Quem é" (página pública do candidato).
//
// 2022 e 2026 buscam no Brasil inteiro. 2024 (vereador e prefeito, 460 mil
// candidaturas) pede o estado: o índice nacional não cabe numa busca rápida.
//
// A mesma busca serve à área Perfil dos políticos (destino "perfil"): aí o
// botão de cada resultado abre o perfil completo dentro da plataforma.

type Resultado = { candidatos: (CandidatoBusca & { total_votos: number })[]; redes?: Record<number, LinkRede[]>; aviso?: string };

const TEXTO = {
  redes: { titulo: "Quem é, e onde está nas redes", sub: "Digite o nome. Cada resultado traz as redes que a pessoa declarou ao TSE, com link direto.", botao: "Quem é" },
  perfil: { titulo: "De quem você quer ver o perfil?", sub: "Digite o nome. Abra o perfil para ver a história, as redes e como a pessoa se compara com quem disputou.", botao: "Ver perfil" },
};

export function BuscaRedes({ destino = "redes" }: { destino?: "redes" | "perfil" }) {
  const texto = TEXTO[destino];
  const [q, setQ] = useState("");
  const [ano, setAno] = useState(2026);
  const [uf, setUf] = useState("TODOS");
  const [res, setRes] = useState<{ chave: string; dados: Resultado } | null>(null);
  const ufEfetiva = ano === 2024 && uf === "TODOS" ? null : uf;
  const chave = `${q.trim()}|${ano}|${ufEfetiva}`;

  useEffect(() => {
    if (q.trim().length < 3 || !ufEfetiva) return;
    let vivo = true;
    const t = setTimeout(() => {
      fetch(`/api/eleicao?${new URLSearchParams({ q: q.trim(), ano: String(ano), uf: ufEfetiva, exato: "1", redes: "1" })}`)
        .then((r) => (r.ok ? r.json() : { candidatos: [] }))
        .then((j) => vivo && setRes({ chave, dados: j as Resultado }))
        .catch(() => vivo && setRes({ chave, dados: { candidatos: [] } }));
    }, 300);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
  }, [q, ano, ufEfetiva, chave]);

  const atual = res?.chave === chave ? res.dados : null;
  const carregando = q.trim().length >= 3 && !!ufEfetiva && !atual;

  return (
    <div className="space-y-4">
      <div className="rounded-[20px] border border-tinta-200 bg-white p-5 sm:p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-500">Ache o político</p>
        <h2 className="mt-1 text-[18px] font-extrabold tracking-tight text-tinta-900">{texto.titulo}</h2>
        <p className="mt-0.5 text-[12.5px] text-tinta-500">
          {texto.sub}
        </p>
        <div className="mt-4 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-tinta-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Ex.: Talita Oliveira, Nikolas, Erika Hilton…"
              className="h-12 w-full rounded-xl border border-tinta-200 bg-white pl-10 pr-3 text-[14.5px] outline-none focus:border-tema"
              autoFocus
            />
          </div>
          <div className="grid grid-cols-3 rounded-xl border border-tinta-200 bg-tinta-50 p-1 text-[12.5px] sm:inline-flex">
            {[2026, 2024, 2022].map((x) => (
              <button
                key={x}
                onClick={() => setAno(x)}
                className={`rounded-lg px-3.5 py-2 font-bold transition ${ano === x ? "bg-tinta-800 text-white" : "text-tinta-600"}`}
              >
                {x}
              </button>
            ))}
          </div>
          <select
            value={uf}
            onChange={(e) => setUf(e.target.value)}
            className="h-12 rounded-xl border border-tinta-200 bg-white px-3 text-[13px] font-semibold text-tinta-700 outline-none focus:border-tema"
            aria-label="Estado"
          >
            <option value="TODOS">{ano === 2024 ? "Escolha o estado" : "Brasil inteiro"}</option>
            {(UFS as { uf: string; nome: string }[]).map((u) => (
              <option key={u.uf} value={u.uf}>
                {u.nome}
              </option>
            ))}
          </select>
        </div>
        {ano === 2024 && !ufEfetiva && (
          <p className="mt-2 text-[12px] text-amber-700">Em 2024 (vereadores e prefeitos) são 460 mil candidaturas: escolha o estado para buscar.</p>
        )}
      </div>

      {carregando && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-[20px] bg-tinta-100" />
          ))}
        </div>
      )}

      {atual && !atual.candidatos.length && (
        <p className="rounded-[20px] border border-tinta-200 bg-white px-5 py-4 text-[13px] text-tinta-600">
          Ninguém com esse nome em {ano}
          {ufEfetiva && ufEfetiva !== "TODOS" ? ` em ${ufEfetiva}` : ""}. Experimente outro ano.
        </p>
      )}

      {atual && atual.candidatos.length > 0 && (
        <ul className="space-y-2.5">
          {atual.candidatos.map((c) => {
            const redes = atual.redes?.[c.id];
            return (
              <li key={c.id} className="rounded-[20px] border border-tinta-200 bg-white p-4 sm:p-5">
                <div className="flex min-w-0 items-start gap-3.5">
                  <FotoUrna src={c.foto_url} nome={c.nome_urna} tamanho={56} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-[15.5px] font-extrabold text-tinta-900">{c.nome_urna}</p>
                      <SeloResultado situacao={c.situacao} segundo={c.segundo_turno} />
                    </div>
                    <p className="mt-0.5 text-[12.5px] text-tinta-500">
                      {c.cargo.toLowerCase()} · {ondeDisputa(c)} · {c.partido_sigla} · {c.ano} · {fmt(c.total_votos)} votos
                    </p>
                    <div className="mt-2.5">
                      {redes === undefined ? (
                        <p className="text-[12px] text-tinta-400">Redes desta eleição ainda não importadas.</p>
                      ) : redes.length ? (
                        <LinksRedes links={redes} compacto />
                      ) : (
                        <p className="text-[12px] text-tinta-400">Não declarou rede social no registro.</p>
                      )}
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Link
                        href={destino === "perfil" ? `/estrategia/perfil?c=${c.id}` : `/candidato/${c.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-tema px-3 py-1.5 text-[12.5px] font-bold text-white"
                      >
                        {texto.botao} <ArrowRight size={14} />
                      </Link>
                      <Link
                        href={`/estrategia?c=${c.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-tinta-200 px-3 py-1.5 text-[12.5px] font-bold text-tinta-700 hover:bg-tinta-50"
                      >
                        <MapPinned size={14} /> Votos no mapa
                      </Link>
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
