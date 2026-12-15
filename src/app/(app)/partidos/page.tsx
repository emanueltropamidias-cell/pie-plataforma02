import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Cabecalho, Cartao } from "@/components/ui/pagina";
import { EspectroPartidos } from "@/components/partidos/espectro";
import { EscolhaPartido } from "@/components/partidos/escolha-partido";
import { SeloPartido } from "@/components/redes/partidos-pessoa";
import { FONTE_IDEOLOGIA, faixaDe, partido, partidoDeHoje, partidosAtivos, partidosExtintos, rotuloPartido, slugPartido } from "@/lib/partidos";
import { ULTIMA_GERAL, ULTIMA_MUNICIPAL, resumoDosPartidos } from "@/lib/partidos-brasil";

// Partidos do Brasil (pedido do Emanuel em 15/12/2026): a vitrine. Em cima, a
// busca no formato do Perfil com a grade de logos para escolher; depois, a
// régua de esquerda e direita; embaixo, um cartão por partido
// com o tamanho dele hoje; no fim, os que deixaram de existir e o que viraram.

export const revalidate = 3600;

const fmt = (n: number) => n.toLocaleString("pt-BR");

const ORDENS = {
  camara: { rotulo: "Mais deputados federais", ordenar: (a: number[], b: number[]) => b[0] - a[0] || b[1] - a[1] },
  prefeituras: { rotulo: "Mais prefeitos", ordenar: (a: number[], b: number[]) => b[1] - a[1] || b[0] - a[0] },
  numero: { rotulo: "Número", ordenar: (a: number[], b: number[]) => a[2] - b[2] },
} as const;
type Ordem = keyof typeof ORDENS;

export default async function PartidosDoBrasil({ searchParams }: { searchParams: Promise<{ ordem?: string }> }) {
  const pedido = (await searchParams).ordem;
  const ordem: Ordem = pedido && pedido in ORDENS ? (pedido as Ordem) : "camara";
  const ativos = partidosAtivos();
  const resumos = (await resumoDosPartidos(ativos)) ?? [];
  const chave = (r: (typeof resumos)[number]) => [r.eleitosGerais["DEPUTADO FEDERAL"], r.eleitosMunicipais.PREFEITO, r.p.numero];
  const lista = [...resumos].sort((a, b) => ORDENS[ordem].ordenar(chave(a), chave(b)));
  const extintos = partidosExtintos();

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-3 py-4 sm:px-8 sm:py-8">
      <Cabecalho
        sobretitulo="Explorar"
        titulo="Partidos do Brasil"
        descricao="Os partidos em atividade, onde cada um fica entre esquerda e direita, quantos eleitos tem e de onde veio. Clique num partido para ver tudo sobre ele."
      />

      <EscolhaPartido ativos={ativos} extintos={extintos} />

      <Cartao
        titulo="Da esquerda para a direita"
        descricao="Cada logo está na nota que 519 cientistas políticos deram ao partido, de 0 (extrema-esquerda) a 10 (extrema-direita). Logos empilhadas têm notas muito próximas. Passe o mouse para ver a nota."
      >
        <div className="p-4 sm:p-5">
          <EspectroPartidos partidos={ativos} />
          <p className="mt-3 text-[11px] leading-snug text-tinta-400">
            Fonte:{" "}
            <a href={FONTE_IDEOLOGIA.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-tinta-600">
              {FONTE_IDEOLOGIA.curta}
            </a>
            . Não é classificação do ManuFlow. Partido que trocou de nome depois de 2018 aparece com a nota do nome antigo.
          </p>
        </div>
      </Cartao>

      <div>
        <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-500">{ativos.length} partidos em atividade</p>
            <h2 className="mt-1 text-[18px] font-extrabold tracking-tight text-tinta-900">O tamanho de cada um hoje</h2>
            <p className="mt-0.5 text-[12.5px] text-tinta-500">
              Eleitos em {ULTIMA_GERAL} (Congresso e governos) e em {ULTIMA_MUNICIPAL} (prefeituras e câmaras).
            </p>
          </div>
          <div className="flex flex-wrap gap-1 rounded-xl border border-tinta-200 bg-tinta-50 p-1 text-[12px]">
            {(Object.keys(ORDENS) as Ordem[]).map((o) => (
              <Link
                key={o}
                href={o === "camara" ? "/partidos" : `/partidos?ordem=${o}`}
                scroll={false}
                className={`rounded-lg px-3 py-1.5 font-bold transition ${o === ordem ? "bg-tinta-800 text-white" : "text-tinta-600 hover:bg-white"}`}
              >
                {ORDENS[o].rotulo}
              </Link>
            ))}
          </div>
        </div>

        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {lista.map(({ p, eleitosGerais: g, eleitosMunicipais: m }) => (
            <li key={p.sigla} className="min-w-0">
              <Link
                href={`/partidos/${slugPartido(p)}`}
                className="group flex h-full min-w-0 flex-col gap-3 rounded-[20px] border border-tinta-200 bg-white p-4 transition hover:border-tinta-300 hover:shadow-sm sm:p-5"
              >
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="flex h-12 items-center">
                    <SeloPartido p={p} sigla={p.sigla} tamanho={40} />
                  </div>
                  {p.nota !== undefined ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-tinta-200 px-2 py-0.5 text-[10.5px] font-bold text-tinta-700">
                      <span className="h-2 w-2 rounded-full" style={{ background: faixaDe(p.nota).cor }} />
                      {faixaDe(p.nota).rotulo}
                    </span>
                  ) : (
                    <span className="shrink-0 text-[10.5px] font-semibold text-tinta-400">sem posição ainda</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-[15px] font-extrabold leading-tight text-tinta-900">
                    {p.numero} · {rotuloPartido(p)}
                  </p>
                  <p className="truncate text-[12px] text-tinta-500">{p.nome}</p>
                </div>
                <dl className="mt-auto grid grid-cols-3 gap-2 border-t border-tinta-100 pt-3 text-center">
                  <Numero rotulo="dep. federais" valor={g["DEPUTADO FEDERAL"]} />
                  <Numero rotulo="senadores" valor={g.SENADOR} />
                  <Numero rotulo="governadores" valor={g.GOVERNADOR} />
                  <Numero rotulo="dep. estaduais" valor={g["DEPUTADO ESTADUAL"]} />
                  <Numero rotulo="prefeitos" valor={m.PREFEITO} />
                  <Numero rotulo="vereadores" valor={m.VEREADOR} />
                </dl>
                <span className="inline-flex items-center gap-1 text-[12px] font-bold text-tema">
                  Ver o partido <ArrowRight size={13} className="transition group-hover:translate-x-0.5" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[11px] leading-snug text-tinta-400">
          Eleitos segundo o registro de candidatura do TSE, só eleição normal (sem suplementar). Senadores: só os eleitos em {ULTIMA_GERAL}. Quem
          ainda tem o registro em julgamento no TSE fica de fora até a decisão.
        </p>
      </div>

      <Cartao titulo="Partidos que deixaram de existir" descricao="Trocaram de nome, se juntaram a outro ou foram incorporados. Os eleitos deles contam na história do partido de hoje.">
        <ul className="grid gap-2 p-4 sm:grid-cols-2 sm:p-5 xl:grid-cols-3">
          {extintos.map((p) => {
            const hoje = partidoDeHoje(p);
            return (
              <li key={p.sigla} className="min-w-0">
                <Link href={`/partidos/${slugPartido(p)}`} className="flex min-w-0 items-center gap-3 rounded-xl border border-tinta-200 p-2.5 hover:bg-tinta-50">
                  <span className="flex h-9 w-16 shrink-0 items-center justify-center">
                    <SeloPartido p={p} sigla={p.sigla} tamanho={26} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[13px] font-bold text-tinta-900">
                      {p.numero} · {p.sigla}
                    </span>
                    <span className="block text-[11.5px] leading-snug text-tinta-500">
                      {p.comoVirou}
                      {hoje.sigla !== partido(p.virou)?.sigla ? ` (hoje ${rotuloPartido(hoje)})` : ""}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </Cartao>
    </div>
  );
}

function Numero({ rotulo, valor }: { rotulo: string; valor: number }) {
  return (
    <div className="min-w-0">
      <dd className={`tabular text-[16px] font-extrabold ${valor ? "text-tinta-900" : "text-tinta-300"}`}>{fmt(valor)}</dd>
      <dt className="text-[10.5px] leading-tight text-tinta-500">{rotulo}</dt>
    </div>
  );
}
