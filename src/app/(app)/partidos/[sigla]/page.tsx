import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, BookOpen, ExternalLink, GitMerge, LogIn, LogOut, Users } from "lucide-react";
import { Cartao, Indicador } from "@/components/ui/pagina";
import { ReguaPartido, SeloPartido } from "@/components/redes/partidos-pessoa";
import { MapaPartido } from "@/components/partidos/mapa-partido";
import {
  FONTE_IDEOLOGIA,
  estatutoDe,
  faixaDe,
  federacaoDe,
  partido,
  mesmoPartido,
  origensDe,
  partidoDeHoje,
  partidoPorSlug,
  rotuloPartido,
  slugPartido,
  type Partido,
} from "@/lib/partidos";
import { ULTIMA_GERAL, ULTIMA_MUNICIPAL, detalheDoPartido, type Troca } from "@/lib/partidos-brasil";

// A página de um partido: quem é, onde fica entre esquerda e direita, o tamanho
// hoje, como cresceu ou encolheu desde 2010, onde elege, de onde veio, quem
// chegou e quem saiu, e os eleitos de 2026. Só dado do TSE e fonte citada.

export const revalidate = 3600;

type Props = { params: Promise<{ sigla: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = partidoPorSlug((await params).sigla);
  if (!p) return { title: "Partido não encontrado" };
  return {
    title: `${rotuloPartido(p)} (${p.numero}) · Partidos do Brasil`,
    description: `${p.nome}: posição entre esquerda e direita, eleitos desde 2010, onde elege e quem entrou e saiu do partido.`,
  };
}

const fmt = (n: number) => n.toLocaleString("pt-BR");
const CARGO_PLURAL: Record<string, string> = {
  PRESIDENTE: "Presidente",
  GOVERNADOR: "Governadores",
  SENADOR: "Senadores",
  "DEPUTADO FEDERAL": "Deputados federais",
};

export default async function PaginaPartido({ params }: Props) {
  const p = partidoPorSlug((await params).sigla);
  if (!p) notFound();
  const d = await detalheDoPartido(p);
  const hoje = partidoDeHoje(p);
  const extinto = !!p.virou;
  const nomesAntigos = mesmoPartido(p).filter((s) => s !== p.sigla);
  const origens = origensDe(p);
  const g = d?.atual.eleitosGerais;
  const m = d?.atual.eleitosMunicipais;
  const geraisSerie = d?.serie.filter((x) => x.ano % 4 === 2) ?? [];
  const municipaisSerie = d?.serie.filter((x) => x.ano % 4 === 0) ?? [];
  const eleicoesDisputadas = d?.serie.filter((x) => x.candidatos > 0) ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3 py-4 sm:px-8 sm:py-8">
      <Link href="/partidos" className="inline-flex items-center gap-1.5 text-[13px] font-bold text-tinta-500 hover:text-tinta-800">
        <ArrowLeft size={15} /> Todos os partidos
      </Link>

      {/* ── Quem é ── */}
      <section className="flex flex-col gap-5 rounded-2xl border border-tinta-200 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
        <div className="flex h-24 w-full shrink-0 items-center justify-center rounded-xl bg-tinta-50 sm:w-56">
          <SeloPartido p={p} sigla={p.sigla} tamanho={64} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-tema">
            Partido nº {p.numero}
            {extinto ? " · não existe mais com este nome" : ""}
          </p>
          <h1 className="mt-1 break-words text-[26px] font-extrabold leading-tight tracking-tight sm:text-[32px]">{p.nome}</h1>
          <p className="mt-1 text-[13px] text-tinta-500">
            Sigla {p.sigla}
            {nomesAntigos.length ? ` · antes se chamava ${nomesAntigos.join(", depois ")}` : ""}
            {p.doutrina ? ` · no próprio nome, se declara ${p.doutrina}` : ""}
          </p>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {p.nota !== undefined && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-tinta-200 px-2.5 py-1 text-[12px] font-bold text-tinta-700">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: faixaDe(p.nota).cor }} />
                {faixaDe(p.nota).rotulo}
              </span>
            )}
            {extinto && (
              <Link
                href={`/partidos/${slugPartido(hoje)}`}
                className="inline-flex items-center gap-1.5 rounded-full bg-tinta-900 px-3 py-1 text-[12px] font-bold text-white"
              >
                {p.comoVirou} · ver o {rotuloPartido(hoje)} <ArrowRight size={13} />
              </Link>
            )}
          </div>
        </div>
      </section>

      <Cartao titulo="Entre a esquerda e a direita">
        <div className="p-4 sm:p-5">
          <ReguaPartido p={p} sigla={p.sigla} />
          <p className="mt-3 text-[11px] leading-snug text-tinta-400">
            Fonte:{" "}
            <a href={FONTE_IDEOLOGIA.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-tinta-600">
              {FONTE_IDEOLOGIA.curta}
            </a>
            . Não é classificação do ManuFlow.
          </p>
        </div>
      </Cartao>

      {/* ── Estatuto ── */}
      <Estatuto p={p} />

      {!d ? (
        <Cartao>
          <p className="px-5 py-4 text-[13px] text-tinta-600">Os números dos partidos ainda não foram importados.</p>
        </Cartao>
      ) : (
        <>
          {/* ── Tamanho hoje ── */}
          {!extinto && g && m && (
            <div>
              <h2 className="mb-2 text-[15px] font-extrabold text-tinta-900">O tamanho do partido hoje</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                <Indicador rotulo={`Dep. federais ${ULTIMA_GERAL}`} valor={fmt(g["DEPUTADO FEDERAL"])} destaque />
                <Indicador rotulo={`Senadores ${ULTIMA_GERAL}`} valor={fmt(g.SENADOR)} />
                <Indicador rotulo={`Governadores ${ULTIMA_GERAL}`} valor={fmt(g.GOVERNADOR)} />
                <Indicador rotulo={`Dep. estaduais ${ULTIMA_GERAL}`} valor={fmt(g["DEPUTADO ESTADUAL"])} />
                <Indicador rotulo={`Prefeitos ${ULTIMA_MUNICIPAL}`} valor={fmt(m.PREFEITO)} />
                <Indicador rotulo={`Vereadores ${ULTIMA_MUNICIPAL}`} valor={fmt(m.VEREADOR)} />
              </div>
            </div>
          )}

          {/* ── Evolução ── */}
          <Cartao
            titulo="Como o partido cresceu ou encolheu desde 2010"
            descricao={
              nomesAntigos.length
                ? `Inclui os anos em que se chamava ${nomesAntigos.join(" e ")}.`
                : eleicoesDisputadas.length
                  ? `Disputou eleições de ${eleicoesDisputadas[0].ano} a ${eleicoesDisputadas[eleicoesDisputadas.length - 1].ano}.`
                  : undefined
            }
          >
            <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-2">
              <Barras titulo="Deputados federais eleitos" serie={geraisSerie.map((x) => ({ ano: x.ano, n: x.eleitos["DEPUTADO FEDERAL"] }))} />
              <Barras titulo="Prefeitos eleitos" serie={municipaisSerie.map((x) => ({ ano: x.ano, n: x.eleitos.PREFEITO }))} />
            </div>
            <div className="overflow-x-auto border-t border-tinta-100">
              <table className="w-full min-w-[560px] text-[12.5px]">
                <thead>
                  <tr className="text-left text-[11px] uppercase tracking-[0.06em] text-tinta-500">
                    <th className="px-5 py-2 font-bold">Eleição</th>
                    <th className="px-2 py-2 text-right font-bold">Candidatos</th>
                    <th className="px-2 py-2 text-right font-bold">Eleitos</th>
                    <th className="px-5 py-2 font-bold">Quem se elegeu</th>
                  </tr>
                </thead>
                <tbody>
                  {d.serie
                    .filter((x) => x.candidatos > 0)
                    .reverse()
                    .map((x) => {
                      const cargos = Object.entries(x.eleitos).filter(([, n]) => n > 0);
                      const total = cargos.reduce((s, [, n]) => s + n, 0);
                      return (
                        <tr key={x.ano} className="border-t border-tinta-100">
                          <td className="px-5 py-2 font-bold text-tinta-900">{x.ano}</td>
                          <td className="tabular px-2 py-2 text-right text-tinta-600">{fmt(x.candidatos)}</td>
                          <td className="tabular px-2 py-2 text-right font-bold text-tinta-900">{fmt(total)}</td>
                          <td className="px-5 py-2 text-tinta-600">
                            {cargos.length ? cargos.map(([c, n]) => `${fmt(n)} ${n === 1 ? c.toLowerCase() : plural(c)}`).join(" · ") : "nenhum eleito"}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </Cartao>

          {/* ── Onde elege ── */}
          {!extinto && <MapaPartido nome={rotuloPartido(p)} cor={p.cor} geral={d.ufsGeral} municipal={d.ufsMunicipal} anoGeral={ULTIMA_GERAL} anoMunicipal={ULTIMA_MUNICIPAL} />}

          {/* ── De onde veio ── */}
          {origens.length > 0 && (
            <Cartao titulo="De onde o partido veio" descricao="Trocas de nome, fusões e partidos que ele incorporou.">
              <ul className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5">
                {origens.map((o) => (
                  <li key={o.sigla}>
                    <Link href={`/partidos/${slugPartido(o)}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-tinta-200 p-2.5 hover:bg-tinta-50">
                      <span className="flex h-9 w-16 shrink-0 items-center justify-center">
                        <SeloPartido p={o} sigla={o.sigla} tamanho={26} />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1.5 text-[13px] font-bold text-tinta-900">
                          <GitMerge size={13} className="text-tinta-400" /> {o.numero} · {o.sigla}
                        </span>
                        <span className="block text-[11.5px] text-tinta-500">{o.comoVirou}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Cartao>
          )}

          {/* ── Quem chegou e quem saiu ── */}
          {(d.chegou.length > 0 || d.saiu.length > 0) && (
            <Cartao
              titulo="Quem chegou e quem saiu"
              descricao="Candidatos que trocaram de partido entre uma eleição e outra, de 2022 a 2026, reconhecidos pelo título de eleitor. Troca de nome e fusão não contam."
            >
              <div className="grid gap-6 p-4 sm:p-5 lg:grid-cols-2">
                <Fluxo titulo="Vieram de outro partido" icone={<LogIn size={14} />} lista={d.chegou} />
                <Fluxo titulo="Foram para outro partido" icone={<LogOut size={14} />} lista={d.saiu} />
              </div>
            </Cartao>
          )}

          {/* ── Eleitos de 2026 ── */}
          {d.destaque.length > 0 && (
            <Cartao
              titulo={`Quem o partido elegeu em ${ULTIMA_GERAL}`}
              descricao="Presidente, governadores, senadores e deputados federais. Clique para ver o perfil."
            >
              <div className="space-y-4 p-4 sm:p-5">
                {Object.keys(CARGO_PLURAL).map((cargo) => {
                  const aqui = d.destaque.filter((x) => x.cargo === cargo).sort((a, b) => a.uf.localeCompare(b.uf) || a.nome.localeCompare(b.nome));
                  if (!aqui.length) return null;
                  return (
                    <div key={cargo}>
                      <p className="mb-1.5 flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-[0.08em] text-tinta-500">
                        <Users size={13} /> {CARGO_PLURAL[cargo]} · {aqui.length}
                      </p>
                      <ul className="flex flex-wrap gap-1.5">
                        {aqui.map((x) => (
                          <li key={x.id}>
                            <Link
                              href={`/estrategia/perfil?c=${x.id}`}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-tinta-200 px-2.5 py-1 text-[12.5px] font-semibold text-tinta-800 hover:bg-tinta-50"
                            >
                              {nomeProprio(x.nome)} <span className="text-[11px] font-bold text-tinta-400">{x.uf}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })}
              </div>
            </Cartao>
          )}

          <p className="text-[11px] leading-snug text-tinta-400">
            Números do registro de candidatura do TSE, de 2010 a 2026, só eleição normal (sem suplementar). Cada pessoa conta uma vez. Quem ainda tem o
            registro em julgamento fica de fora até a decisão.
          </p>
        </>
      )}
    </div>
  );
}

function plural(cargo: string) {
  const c = cargo.toLowerCase();
  return c
    .replace(/^presidente/, "presidentes")
    .replace(/^governador/, "governadores")
    .replace(/^senador/, "senadores")
    .replace(/^prefeito/, "prefeitos")
    .replace(/^vereador/, "vereadores")
    .replace(/^deputado (\w+)/, (_, x: string) => `deputados ${x === "federal" ? "federais" : x === "estadual" ? "estaduais" : "distritais"}`);
}

const nomeProprio = (s: string) =>
  s
    .toLowerCase()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w, i) => (i > 0 && /^(de|da|do|das|dos|e)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");

/** Uma série só, em barras: o número em cima de cada uma (são poucas). */
function Barras({ titulo, serie }: { titulo: string; serie: { ano: number; n: number }[] }) {
  const max = Math.max(...serie.map((x) => x.n), 1);
  return (
    <div className="min-w-0">
      <p className="text-[12.5px] font-bold text-tinta-700">{titulo}</p>
      <div className="mt-3 flex h-40 items-end gap-3 border-b border-tinta-200">
        {serie.map((x) => (
          <div key={x.ano} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${x.ano}: ${fmt(x.n)}`}>
            <span className="tabular text-[12px] font-bold text-tinta-800">{fmt(x.n)}</span>
            <span className="w-full max-w-[44px] rounded-t-[4px] bg-tema" style={{ height: `${Math.max(x.n ? 2 : 0, (x.n / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex gap-3">
        {serie.map((x) => (
          <span key={x.ano} className="tabular flex-1 text-center text-[11px] font-semibold text-tinta-500">
            {x.ano}
          </span>
        ))}
      </div>
    </div>
  );
}

function Fluxo({ titulo, icone, lista }: { titulo: string; icone: ReactNode; lista: Troca[] }) {
  const total = lista.reduce((s, x) => s + x.pessoas, 0);
  const max = Math.max(...lista.map((x) => x.pessoas), 1);
  return (
    <div className="min-w-0">
      <p className="flex items-center gap-1.5 text-[12.5px] font-bold text-tinta-700">
        {icone} {titulo} · {fmt(total)} candidatos
      </p>
      {!lista.length ? (
        <p className="mt-2 text-[12.5px] text-tinta-500">Ninguém.</p>
      ) : (
        <ul className="mt-2.5 space-y-1.5">
          {lista.slice(0, 8).map((x) => (
            <li key={x.sigla} className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-7 w-14 shrink-0 items-center justify-center">
                <SeloPartido p={x.partido} sigla={x.sigla} tamanho={20} />
              </span>
              <span className="w-24 shrink-0 truncate text-[12.5px] font-semibold text-tinta-800">{x.partido ? rotuloPartido(x.partido) : x.sigla}</span>
              <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-tinta-100">
                <span className="block h-full rounded-full bg-tema" style={{ width: `${(x.pessoas / max) * 100}%` }} />
              </span>
              <span className="tabular w-12 shrink-0 text-right text-[12.5px] font-bold text-tinta-900">{fmt(x.pessoas)}</span>
            </li>
          ))}
          {lista.length > 8 && <li className="pl-1 text-[11.5px] text-tinta-500">e mais {lista.length - 8} partidos</li>}
        </ul>
      )}
    </div>
  );
}


/**
 * O estatuto: link para a página do partido no TSE (lá ficam todas as versões,
 * com a data em que o TSE aprovou cada uma) e, ao lado, o que é um estatuto.
 */
function Estatuto({ p }: { p: Partido }) {
  const hoje = partidoDeHoje(p);
  const extinto = hoje.sigla !== p.sigla;
  const { url, proprio } = estatutoDe(p);
  const federacao = federacaoDe(hoje);
  return (
    <Cartao titulo="Estatuto do partido" descricao="As regras que o próprio partido escreveu e registrou no TSE.">
      <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[1fr_1.15fr]">
        <div className="flex min-w-0 flex-col gap-3">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-tema/10 text-tema">
              <BookOpen size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-[15px] font-extrabold leading-tight text-tinta-900">
                {extinto ? `O estatuto em vigor é o do ${rotuloPartido(hoje)}` : `Estatuto do ${rotuloPartido(p)}`}
              </p>
              <p className="mt-1 text-[12.5px] leading-snug text-tinta-600">
                {extinto
                  ? `O ${p.sigla} ${p.comoVirou}. As regras antigas ficam guardadas no TSE junto com as do partido de hoje.`
                  : proprio
                    ? "A página oficial do partido no TSE tem o estatuto em PDF, todas as versões anteriores e a data em que o tribunal aprovou cada mudança."
                    : "O TSE guarda o estatuto de todos os partidos. Na lista oficial, clique no nome do partido para abrir o PDF."}
              </p>
            </div>
          </div>
          <a
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex w-fit items-center gap-2 rounded-xl bg-tinta-900 px-4 py-2.5 text-[13px] font-bold text-white transition hover:bg-tinta-700"
          >
            {proprio ? "Ler o estatuto no site do TSE" : "Abrir a lista de partidos do TSE"} <ExternalLink size={14} />
          </a>
          {federacao && (
            <p className="rounded-xl border border-tinta-200 bg-tinta-50 px-3 py-2.5 text-[12px] leading-snug text-tinta-600">
              <span className="font-bold text-tinta-800">Em federação:</span> o {rotuloPartido(hoje)} faz parte da {federacao.nome}, com{" "}
              {federacao.siglas
                .filter((s) => s !== hoje.sigla)
                .map((s) => { const x = partido(s); return x ? rotuloPartido(x) : s; })
                .join(" e ")}
              . Até 2030 eles disputam a eleição e atuam no Congresso como um partido só, e a federação tem estatuto próprio, que também fica no TSE.
            </p>
          )}
          <p className="text-[11px] leading-snug text-tinta-400">Fonte: Tribunal Superior Eleitoral, página de partidos registrados.</p>
        </div>

        <aside className="rounded-2xl border border-tinta-200 bg-tinta-50/70 p-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-tema">Entenda</p>
          <h3 className="mt-1 text-[15px] font-extrabold text-tinta-900">O que é o estatuto de um partido?</h3>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-tinta-600">
            É a “constituição” do partido: o documento em que ele diz quem é e como funciona por dentro. A Lei dos Partidos Políticos (Lei
            9.096/1995, art. 15) obriga todo estatuto a definir:
          </p>
          <ul className="mt-2 grid gap-x-4 gap-y-1 text-[12.5px] text-tinta-700 sm:grid-cols-2">
            {[
              "nome, sigla e sede",
              "como se filiar e como sair",
              "direitos e deveres dos filiados",
              "como se organiza e quem manda",
              "fidelidade e punições",
              "as finanças e o repasse do Fundo Partidário",
              "como escolhe seus candidatos",
              "como muda o próprio estatuto",
            ].map((x) => (
              <li key={x} className="flex gap-1.5">
                <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-tema" />
                {x}
              </li>
            ))}
          </ul>
          <p className="mt-3 text-[12.5px] leading-relaxed text-tinta-600">
            <span className="font-bold text-tinta-800">Por que importa:</span> só o partido com estatuto registrado no TSE pode lançar candidatos,
            receber dinheiro do Fundo Partidário e ter tempo grátis no rádio e na TV. Toda mudança no estatuto precisa ser aprovada pelo tribunal.
          </p>
        </aside>
      </div>
    </Cartao>
  );
}
