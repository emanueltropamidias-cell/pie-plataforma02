"use client";

import { useMemo, useState } from "react";
import { Foto } from "@/components/noticias/foto";
import { ArrowUpRight, Clock, MapPin, Newspaper, Search, ShieldCheck } from "lucide-react";
import UFS from "@/lib/ufs.json";
import { ROTULO_TIPO, TEMAS, fotoNitida, type Noticia, type TemaId, type TipoFonte } from "@/lib/noticias";

// A lista de notícias com os filtros: tema, estado, veículo e busca por
// palavra. As checagens (Lupa, Estadão Verifica) ficam numa coluna à parte,
// para não se misturarem com o noticiário.

type FonteTela = { id: string; nome: string; tipo: TipoFonte; cor: string; uf: string | null };

const NOME_UF = new Map((UFS as { uf: string; nome: string }[]).map((u) => [u.uf, u.nome]));
const FUSO = "America/Sao_Paulo";
const hora = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
const dia = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, day: "2-digit", month: "2-digit", year: "numeric" });
const diaLongo = new Intl.DateTimeFormat("pt-BR", { timeZone: FUSO, weekday: "long", day: "numeric", month: "long" });
const sem = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const POR_PAGINA = 40;

export function FeedNoticias({
  noticias,
  fontes,
  fora,
  buscadoEm,
}: {
  noticias: Noticia[];
  fontes: FonteTela[];
  fora: string[];
  buscadoEm: string;
}) {
  const fonte = useMemo(() => new Map(fontes.map((f) => [f.id, f])), [fontes]);
  const [tema, setTema] = useState<TemaId | "todas">("todas");
  const [uf, setUf] = useState("");
  const [desligadas, setDesligadas] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [limite, setLimite] = useState(POR_PAGINA);
  const [verVeiculos, setVerVeiculos] = useState(false);

  const checagens = noticias.filter((n) => fonte.get(n.fonte)?.tipo === "checagem").slice(0, 8);
  const noticiario = useMemo(() => noticias.filter((n) => fonte.get(n.fonte)?.tipo !== "checagem"), [noticias, fonte]);

  const termo = sem(q.trim());
  const filtradas = useMemo(
    () =>
      noticiario.filter(
        (n) =>
          !desligadas.has(n.fonte) &&
          (tema === "todas" || n.temas.includes(tema)) &&
          (!uf || n.ufs.includes(uf)) &&
          (!termo || sem(`${n.titulo} ${n.resumo}`).includes(termo)),
      ),
    [noticiario, desligadas, tema, uf, termo],
  );

  const contaTema = (t: TemaId | "todas") => noticiario.filter((n) => !desligadas.has(n.fonte) && (!uf || n.ufs.includes(uf)) && (t === "todas" || n.temas.includes(t))).length;
  const contaUf = useMemo(() => {
    const c = new Map<string, number>();
    for (const n of noticiario) for (const u of n.ufs) c.set(u, (c.get(u) ?? 0) + 1);
    return c;
  }, [noticiario]);
  const contaFonte = useMemo(() => {
    const c = new Map<string, number>();
    for (const n of noticias) c.set(n.fonte, (c.get(n.fonte) ?? 0) + 1);
    return c;
  }, [noticias]);

  // "Hoje" e "Ontem" contam a partir da hora em que o servidor buscou, não do
  // relógio do navegador: assim o servidor e a tela desenham igual.
  const hoje = dia.format(new Date(buscadoEm));
  const ontem = dia.format(new Date(+new Date(buscadoEm) - 864e5));
  const rotuloDia = (iso: string) => {
    const d = dia.format(new Date(iso));
    return d === hoje ? "Hoje" : d === ontem ? "Ontem" : diaLongo.format(new Date(iso));
  };

  // Destaques: as 5 mais novas com foto, uma por veículo, no topo. Saem da lista
  // de baixo para não aparecerem duas vezes.
  const destaques: Noticia[] = [];
  for (const n of filtradas) {
    if (destaques.length >= 5) break;
    if (n.foto && !destaques.some((d) => d.fonte === n.fonte)) destaques.push(n);
  }
  // A grande precisa de foto nítida (vídeo do YouTube vem em 480 px e borra).
  const iNitida = destaques.findIndex((d) => fotoNitida(d.foto!));
  if (iNitida > 0) destaques.unshift(...destaques.splice(iNitida, 1));
  const idsDestaque = new Set(destaques.map((d) => d.id));
  const resto = filtradas.filter((n) => !idsDestaque.has(n.id));
  const visiveis = resto.slice(0, limite);
  const grupos: { dia: string; itens: Noticia[] }[] = [];
  for (const n of visiveis) {
    const r = rotuloDia(n.quando);
    if (grupos[grupos.length - 1]?.dia === r) grupos[grupos.length - 1].itens.push(n);
    else grupos.push({ dia: r, itens: [n] });
  }

  const tiposNoFeed = (["portal", "politica", "oficial", "regional"] as TipoFonte[]).filter((t) => fontes.some((f) => f.tipo === t));
  const alternar = (id: string) =>
    setDesligadas((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const limpar = () => {
    setTema("todas");
    setUf("");
    setDesligadas(new Set());
    setQ("");
  };

  return (
    <div className="space-y-4">
      {/* ── Filtros ── */}
      <div className="rounded-[20px] border border-tinta-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search size={17} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-tinta-400" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setLimite(POR_PAGINA);
              }}
              placeholder="Buscar nas notícias: um nome, um partido, um assunto…"
              className="h-12 w-full rounded-xl border border-tinta-200 bg-white pl-10 pr-3 text-[14.5px] outline-none focus:border-tema"
              aria-label="Buscar nas notícias"
            />
          </div>
          <select
            value={uf}
            onChange={(e) => {
              setUf(e.target.value);
              setLimite(POR_PAGINA);
            }}
            className="h-12 rounded-xl border border-tinta-200 bg-white px-3 text-[13px] font-semibold text-tinta-700 outline-none focus:border-tema"
            aria-label="Estado"
          >
            <option value="">Brasil inteiro</option>
            {(UFS as { uf: string; nome: string }[]).map((u) => (
              <option key={u.uf} value={u.uf}>
                {u.nome} ({contaUf.get(u.uf) ?? 0})
              </option>
            ))}
          </select>
        </div>

        <div className="-mx-1 mt-3 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {(["todas", ...TEMAS.map((t) => t.id)] as (TemaId | "todas")[]).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setTema(t);
                setLimite(POR_PAGINA);
              }}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-bold transition ${
                tema === t ? "bg-tinta-800 text-white" : "border border-tinta-200 text-tinta-600 hover:bg-tinta-50"
              }`}
            >
              {t === "todas" ? "Todas" : TEMAS.find((x) => x.id === t)!.rotulo}
              <span className={`ml-1.5 tabular text-[11px] ${tema === t ? "text-white/70" : "text-tinta-400"}`}>{contaTema(t)}</span>
            </button>
          ))}
        </div>

        <div className="mt-3 border-t border-tinta-100 pt-3">
          <button
            type="button"
            onClick={() => setVerVeiculos((v) => !v)}
            className="flex w-full items-center justify-between text-[12.5px] font-bold text-tinta-700 sm:hidden"
            aria-expanded={verVeiculos}
          >
            Veículos ({fontes.filter((f) => f.tipo !== "checagem").length - desligadas.size} de {fontes.filter((f) => f.tipo !== "checagem").length})
            <span className="text-tema">{verVeiculos ? "fechar" : "escolher"}</span>
          </button>
          <p className="hidden text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-500 sm:block">Veículos · toque para tirar ou pôr</p>
          <div className={`mt-2 flex-wrap gap-x-4 gap-y-2 ${verVeiculos ? "flex" : "hidden"} sm:flex`}>
            {tiposNoFeed.map((t) => (
              <div key={t} className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold text-tinta-400">{ROTULO_TIPO[t]}:</span>
                {fontes
                  .filter((f) => f.tipo === t)
                  .map((f) => {
                    const off = desligadas.has(f.id);
                    const n = contaFonte.get(f.id) ?? 0;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => alternar(f.id)}
                        aria-pressed={!off}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[12px] font-semibold transition ${
                          off ? "border-dashed border-tinta-200 text-tinta-400 line-through" : "border-tinta-200 text-tinta-700 hover:bg-tinta-50"
                        }`}
                      >
                        <span className="h-2 w-2 rounded-full" style={{ background: off ? "var(--tinta-300)" : f.cor }} />
                        {f.nome}
                        <span className="tabular text-[10.5px] text-tinta-400">{n}</span>
                      </button>
                    );
                  })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
        {/* ── Notícias ── */}
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 px-1 text-[12px] text-tinta-500">
            <span>
              <span className="font-bold text-tinta-800">{filtradas.length}</span> notícias
              {uf ? ` que citam ${NOME_UF.get(uf)}` : ""} nos últimos 7 dias
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock size={12} /> atualizado às {hora.format(new Date(buscadoEm))}
            </span>
          </div>

          {!filtradas.length ? (
            <div className="rounded-[20px] border border-tinta-200 bg-white px-5 py-8 text-center">
              <Newspaper className="mx-auto text-tinta-300" size={28} />
              <p className="mt-2 text-[14px] font-bold text-tinta-800">Nenhuma notícia com esses filtros.</p>
              <button type="button" onClick={limpar} className="mt-2 text-[13px] font-bold text-tema underline underline-offset-2">
                Limpar filtros
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {destaques.length >= 3 && <Destaques itens={destaques} fonte={fonte} />}
              {grupos.map((g) => (
                <section key={g.dia}>
                  <h2 className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-500">{g.dia}</h2>
                  <ul className="divide-y divide-tinta-100 overflow-hidden rounded-[20px] border border-tinta-200 bg-white">
                    {g.itens.map((n) => {
                      const f = fonte.get(n.fonte);
                      return (
                        <li key={n.id}>
                          <a href={n.link} target="_blank" rel="noopener noreferrer" className="group flex gap-3.5 px-4 py-3.5 transition hover:bg-tinta-50/70 sm:gap-4 sm:px-5">
                            <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11.5px]">
                              <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: f?.cor }} />
                              <span className="font-bold text-tinta-700">{f?.nome}</span>
                              <span className="tabular text-tinta-400">{hora.format(new Date(n.quando))}</span>
                              {n.ufs.slice(0, 3).map((u) => (
                                <span key={u} className="inline-flex items-center gap-0.5 rounded bg-tinta-100 px-1.5 py-px text-[10.5px] font-bold text-tinta-600">
                                  <MapPin size={9} />
                                  {u}
                                </span>
                              ))}
                            </div>
                            <p className="mt-1 text-[15px] font-bold leading-snug text-tinta-900 group-hover:underline group-hover:decoration-tinta-300 group-hover:underline-offset-2">
                              {n.titulo}
                              <ArrowUpRight size={14} className="ml-1 inline -translate-y-px text-tinta-300 group-hover:text-tinta-600" />
                            </p>
                            {n.resumo && <p className="mt-1 line-clamp-2 text-[13px] leading-relaxed text-tinta-500">{n.resumo}</p>}
                            </div>
                            {n.foto && <Foto src={n.foto} credito={f?.nome ?? ""} className="h-[72px] w-[96px] shrink-0 self-center rounded-xl sm:h-[96px] sm:w-[148px]" />}
                          </a>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ))}
              {resto.length > limite && (
                <button
                  type="button"
                  onClick={() => setLimite((l) => l + POR_PAGINA)}
                  className="w-full rounded-xl border border-tinta-200 bg-white py-3 text-[13px] font-bold text-tinta-700 hover:bg-tinta-50"
                >
                  Mostrar mais {Math.min(POR_PAGINA, resto.length - limite)} de {resto.length - limite}
                </button>
              )}
            </div>
          )}
        </div>

        {/* ── Coluna: checagens e fontes ── */}
        <aside className="space-y-4">
          <div className="rounded-[20px] border border-tinta-200 bg-white p-4">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-tema">
              <ShieldCheck size={13} /> Checagem de fatos
            </p>
            <h2 className="mt-1 text-[15px] font-extrabold text-tinta-900">É verdade ou é falso?</h2>
            <p className="mt-0.5 text-[12px] leading-snug text-tinta-500">O que as agências de checagem conferiram nos últimos dias.</p>
            {checagens.length ? (
              <ul className="mt-3 space-y-3">
                {checagens.map((n) => {
                  const f = fonte.get(n.fonte);
                  return (
                    <li key={n.id}>
                      <a href={n.link} target="_blank" rel="noopener noreferrer" className="group block">
                        <span className="flex items-center gap-1.5 text-[11px]">
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: f?.cor }} />
                          <span className="font-bold text-tinta-600">{f?.nome}</span>
                          <span className="text-tinta-400">{rotuloDia(n.quando) === "Hoje" ? hora.format(new Date(n.quando)) : dia.format(new Date(n.quando)).slice(0, 5)}</span>
                        </span>
                        <span className="mt-0.5 block text-[13px] font-semibold leading-snug text-tinta-800 group-hover:underline">{n.titulo}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="mt-3 text-[12.5px] text-tinta-500">As agências de checagem não responderam agora. Tente de novo em alguns minutos.</p>
            )}
          </div>

          <div className="rounded-[20px] border border-tinta-200 bg-tinta-50/60 p-4 text-[12px] leading-relaxed text-tinta-600">
            <p className="font-bold text-tinta-800">De onde vêm as notícias</p>
            <p className="mt-1">
              Do feed público de cada veículo. Mostramos o título e o resumo que o próprio veículo publica, e o link leva para a matéria no site
              dele. O ManuFlow não escreve, não edita e não escolhe lado: entram veículos de linhas editoriais diferentes.
            </p>
            <p className="mt-2">
              Estado e tema são marcados automaticamente pelas palavras da notícia (nome do estado, da capital, &quot;governador&quot;, &quot;STF&quot;…),
              então pode escapar uma ou outra.
            </p>
            {fora.length > 0 && <p className="mt-2 text-amber-700">Fora do ar agora: {fora.join(", ")}. Voltam sozinhos na próxima atualização.</p>}
          </div>
        </aside>
      </div>
    </div>
  );
}

/** As 5 manchetes com foto: uma grande e quatro menores (no celular, uma embaixo da outra). */
function Destaques({ itens, fonte }: { itens: Noticia[]; fonte: Map<string, FonteTela> }) {
  const [grande, ...outras] = itens;
  const fg = fonte.get(grande.fonte);
  return (
    <section>
      <h2 className="mb-2 px-1 text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-500">Agora</h2>
      <div className="grid gap-3 md:grid-cols-2">
        <a href={grande.link} target="_blank" rel="noopener noreferrer" className="group relative block overflow-hidden rounded-[20px] bg-tinta-900 md:row-span-2">
          <Foto src={grande.foto!} credito={fg?.nome ?? ""} className="aspect-[16/10] w-full md:absolute md:inset-0 md:aspect-auto md:h-full" escuro />
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent p-4 pt-16 sm:p-5 sm:pt-20">
            <p className="flex items-center gap-2 text-[11.5px] font-bold text-white/85">
              <span className="h-2 w-2 rounded-full" style={{ background: fg?.cor }} />
              {fg?.nome} <span className="font-semibold text-white/60">{hora.format(new Date(grande.quando))}</span>
            </p>
            <p className="mt-1 text-[18px] font-extrabold leading-snug text-white group-hover:underline group-hover:underline-offset-2 sm:text-[21px]">{grande.titulo}</p>
          </div>
        </a>
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2">
          {outras.map((n) => {
            const f = fonte.get(n.fonte);
            return (
              <a key={n.id} href={n.link} target="_blank" rel="noopener noreferrer" className="group flex flex-col overflow-hidden rounded-2xl border border-tinta-200 bg-white transition hover:shadow-sm">
                <Foto src={n.foto!} credito={f?.nome ?? ""} className="aspect-[16/9] w-full" />
                <div className="p-3">
                  <p className="flex items-center gap-1.5 text-[11px]">
                    <span className="h-1.5 w-1.5 rounded-full" style={{ background: f?.cor }} />
                    <span className="font-bold text-tinta-700">{f?.nome}</span>
                    <span className="tabular text-tinta-400">{hora.format(new Date(n.quando))}</span>
                  </p>
                  <p className="mt-0.5 line-clamp-3 text-[13.5px] font-bold leading-snug text-tinta-900 group-hover:underline">{n.titulo}</p>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
