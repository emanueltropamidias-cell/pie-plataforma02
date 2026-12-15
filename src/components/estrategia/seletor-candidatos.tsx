"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, ChevronDown, Download, Search, Users } from "lucide-react";
import { cn } from "@/lib/utils";
import { ondeDisputa } from "@/lib/eleicao";
import type { CandidatoBusca } from "@/components/estrategia/painel-estrategia-eleitoral";

// Escolher o candidato pela lista, e não só pela busca.
//
// Mostra todos os candidatos do estado na eleição, cargo e partido escolhidos,
// do mais votado ao menos, com a foto de urna. Escolher um partido no filtro
// já lista os candidatos dele — sem precisar digitar nada.

export type ContagemResultados = { eleito: number; segundo: number; suplente: number; nao: number };

type Lista = {
  total: number;
  cargos: { valor: string; n: number }[];
  partidos: { valor: string; n: number }[];
  resultados: ContagemResultados;
  candidatos: (CandidatoBusca & { total_votos: number })[];
};

/** Foto de urna com reserva: falhou, mostra as iniciais — nunca imagem quebrada. */
export function FotoUrna({
  src,
  nome,
  tamanho,
  className,
}: {
  src: string | null;
  nome: string;
  tamanho: number;
  className?: string;
}) {
  // Uma segunda tentativa antes de desistir: a foto vem do TSE, e um tropeço
  // de rede não pode virar "candidato sem foto".
  const [tentativa, setTentativa] = useState<{ src: string | null; n: number }>({ src, n: 0 });
  const n = tentativa.src === src ? tentativa.n : 0;
  const falhou = n >= 2 ? src : null;
  const atual = src && n === 1 ? `${src}${src.includes("?") ? "&" : "?"}r=1` : src;
  const iniciais = nome
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0])
    .join("");
  return (
    <span
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-slate-200 bg-slate-100 font-bold text-slate-400",
        className
      )}
      style={{ width: tamanho, height: tamanho, fontSize: Math.max(9, tamanho / 3.2) }}
    >
      {src && falhou !== src ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={atual!}
          alt={nome}
          loading="lazy"
          referrerPolicy="origin"
          className="h-full w-full object-cover object-top text-transparent"
          onError={() =>
            setTimeout(() => setTentativa({ src, n: n + 1 }), n === 0 ? 800 : 0)
          }
        />
      ) : (
        iniciais
      )}
    </span>
  );
}

export const ROTULO_RESULTADO: Record<string, string> = {
  eleito: "Eleitos",
  segundo: "Foram ao 2º turno",
  suplente: "Suplentes",
  nao: "Não eleitos",
};

export function SeletorCandidatos({
  ano,
  uf,
  cargo,
  partido,
  resultado = "TODOS",
  idAtual,
  onEscolher,
  onOpcoes,
  filtros,
}: {
  ano: number;
  uf: string;
  cargo: string;
  partido: string;
  /** "eleito" | "segundo" | "suplente" | "nao" | "TODOS" */
  resultado?: string;
  idAtual: number;
  onEscolher: (c: CandidatoBusca) => void;
  /** Cargos e partidos que existem neste estado e eleição — alimentam os filtros. */
  onOpcoes?: (o: { cargos: Lista["cargos"]; partidos: Lista["partidos"]; resultados: ContagemResultados }) => void;
  /** Filtros de partido e resultado, que moram junto da lista (10/12/2026). */
  filtros?: ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const [q, setQ] = useState("");
  const [pagina, setPagina] = useState(0);
  const [lista, setLista] = useState<{ chave: string; dados: Lista } | null>(null);
  const [extras, setExtras] = useState<Lista["candidatos"]>([]);

  const chave = `${ano}|${uf}|${cargo}|${partido}|${resultado}|${q}`;
  const carregando = lista?.chave !== chave;

  useEffect(() => {
    let vivo = true;
    const t = setTimeout(async () => {
      const p = new URLSearchParams({ lista: "1", ano: String(ano), uf });
      if (cargo !== "TODOS") p.set("cargo", cargo);
      if (partido !== "TODOS") p.set("partido", partido);
      if (resultado !== "TODOS") p.set("resultado", resultado);
      if (q.trim()) p.set("q", q.trim());
      try {
        const r = await fetch(`/api/eleicao?${p}`);
        // Resposta de erro ({ erro: "Não autorizado" }, sessão vencida) vem sem
        // as listas, e `cargos.length` lá no painel derrubava a tela inteira.
        const bruto: Partial<Lista> = r.ok ? await r.json() : {};
        const dados: Lista = {
          total: bruto.total ?? 0,
          cargos: bruto.cargos ?? [],
          partidos: bruto.partidos ?? [],
          resultados: bruto.resultados ?? { eleito: 0, segundo: 0, suplente: 0, nao: 0 },
          candidatos: bruto.candidatos ?? [],
        };
        if (!vivo) return;
        setLista({ chave, dados });
        setExtras([]);
        setPagina(0);
        onOpcoes?.({ cargos: dados.cargos, partidos: dados.partidos, resultados: dados.resultados });
      } catch {
        if (vivo)
          setLista({ chave, dados: { total: 0, cargos: [], partidos: [], resultados: { eleito: 0, segundo: 0, suplente: 0, nao: 0 }, candidatos: [] } });
      }
    }, 200);
    return () => {
      vivo = false;
      clearTimeout(t);
    };
    // onOpcoes muda a cada render do pai; a lista só depende dos filtros.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chave, ano, uf, cargo, partido, resultado, q]);

  async function maisCandidatos() {
    const p = new URLSearchParams({ lista: "1", ano: String(ano), uf, pagina: String(pagina + 1) });
    if (cargo !== "TODOS") p.set("cargo", cargo);
    if (partido !== "TODOS") p.set("partido", partido);
    if (resultado !== "TODOS") p.set("resultado", resultado);
    if (q.trim()) p.set("q", q.trim());
    const dados: Lista = await (await fetch(`/api/eleicao?${p}`)).json();
    setExtras((e) => [...e, ...(dados.candidatos ?? [])]);
    setPagina((n) => n + 1);
  }

  const candidatos = carregando ? [] : [...(lista?.dados.candidatos ?? []), ...extras];
  const total = lista?.dados.total ?? 0;
  const visiveis = aberto ? candidatos : candidatos.slice(0, 8);

  return (
    <section className="rounded-[20px] border border-tinta-200 bg-white p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-500">
            <Users size={13} /> Todos os candidatos
          </span>
          <h2 className="text-[15px] font-extrabold text-slate-900 sm:text-base">
            {carregando ? "Carregando…" : `${total.toLocaleString("pt-BR")} candidatos`}{" "}
            <span className="font-medium text-slate-500">
              · {uf === "BR" ? "Brasil" : uf} · {ano}
              {cargo !== "TODOS" ? ` · ${cargo.toLowerCase()}` : ""}
              {partido !== "TODOS" ? ` · ${partido}` : ""}
              {resultado !== "TODOS" ? ` · ${ROTULO_RESULTADO[resultado]?.toLowerCase() ?? resultado}` : ""}
            </span>
          </h2>
        </div>
        <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
          {filtros}
          <div className="relative w-full sm:w-64">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Filtrar por nome, número ou cidade"
              className="h-10 w-full rounded-full border border-tinta-200 bg-tinta-50 pl-8 pr-3 text-[12.5px] outline-none transition focus:border-tema focus:bg-white sm:h-9"
            />
          </div>
          {/* A lista inteira com os filtros da tela, não só a página carregada. */}
          <a
            href={`/api/eleicao?${(() => {
              const p = new URLSearchParams({ lista: "1", ano: String(ano), uf, formato: "csv" });
              if (cargo !== "TODOS") p.set("cargo", cargo);
              if (partido !== "TODOS") p.set("partido", partido);
              if (resultado !== "TODOS") p.set("resultado", resultado);
              if (q.trim()) p.set("q", q.trim());
              return p.toString();
            })()}`}
            download
            title="Baixar a lista filtrada em planilha (abre no Excel)"
            className="flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 px-3 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50 sm:h-9"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Planilha</span>
          </a>
        </div>
      </div>

      {!carregando && candidatos.length === 0 && (
        <p className="mt-4 rounded-xl bg-slate-50 p-4 text-[12.5px] text-slate-500">
          Nenhum candidato com esses filtros nesta eleição.
        </p>
      )}

      <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {carregando &&
          Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className={`${i >= 4 ? "max-sm:hidden " : ""}h-[60px] animate-pulse rounded-xl bg-slate-100`} />
          ))}
        {visiveis.map((c, i) => {
          const ativo = c.id === idAtual;
          return (
            <button
              key={c.id}
              onClick={() => onEscolher(c)}
              className={`${!aberto && i >= 4 ? "max-sm:hidden " : ""}flex min-w-0 items-center gap-3 rounded-2xl border p-2.5 text-left transition ${
                ativo ? "border-tema bg-tinta-50" : "border-tinta-200 hover:border-tinta-300 hover:bg-tinta-50"
              }`}
            >
              <FotoUrna src={c.foto_url} nome={c.nome_urna} tamanho={60} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate text-[12.5px] font-bold text-slate-900">{c.nome_urna}</span>
                  {ativo && <Check size={13} className="shrink-0 text-tema" />}
                </span>
                <span className="block truncate text-[11px] text-slate-500">
                  {c.partido_sigla} · {c.numero} · {c.cargo.toLowerCase()}
                  {c.cargo === "VEREADOR" || c.cargo === "PREFEITO" ? ` · ${ondeDisputa(c)}` : ""}
                </span>
                <span className="block text-[11px] font-semibold text-slate-700">
                  {c.total_votos.toLocaleString("pt-BR")} votos
                  {c.situacao && /ELEITO/.test(c.situacao) && !/NÃO/.test(c.situacao) && (
                    <span className="ml-1.5 rounded bg-emerald-50 px-1 text-[10px] font-bold text-emerald-700">
                      {c.situacao}
                    </span>
                  )}
                  {c.segundo_turno && (
                    <span
                      className={`ml-1.5 rounded px-1 text-[10px] font-bold ${
                        /^ELEITO/.test(c.segundo_turno.situacao) ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {/^ELEITO/.test(c.segundo_turno.situacao) ? "ELEITO NO 2º TURNO" : "NÃO ELEITO NO 2º TURNO"}
                    </span>
                  )}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {!carregando && candidatos.length > 4 && (
        <div className="mt-3 flex justify-center sm:hidden">
          {!aberto && (
            <button
              onClick={() => setAberto(true)}
              className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <ChevronDown size={14} />
              Ver todos os {candidatos.length} carregados
            </button>
          )}
        </div>
      )}

      {!carregando && candidatos.length > 8 && (
        <div className={`mt-3 flex-wrap items-center justify-center gap-2 ${aberto ? "flex" : "hidden sm:flex"}`}>
          <button
            onClick={() => setAberto((a) => !a)}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-1.5 text-[12px] font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ChevronDown size={14} className={aberto ? "rotate-180 transition" : "transition"} />
            {aberto ? "Mostrar menos" : `Ver todos os ${candidatos.length} carregados`}
          </button>
          {aberto && candidatos.length < total && (
            <button
              onClick={maisCandidatos}
              className="rounded-full bg-tinta-800 px-3.5 py-1.5 text-[12px] font-semibold text-white transition hover:opacity-90"
            >
              Carregar mais ({(total - candidatos.length).toLocaleString("pt-BR")} restantes)
            </button>
          )}
        </div>
      )}
    </section>
  );
}
