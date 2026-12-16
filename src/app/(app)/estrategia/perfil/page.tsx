import Link from "next/link";
import { ArrowLeft, ExternalLink, MapPinned } from "lucide-react";
import { anterioresDe, bensDe, mandatosDe, candidatoPorId, fichaDe, financasDe, redesDe, trajetoriaDe } from "@/lib/eleicao-arquivos";
import { historiaDe } from "@/lib/historia-candidato";
import { ondeDisputa } from "@/lib/eleicao";
import { fmt } from "@/lib/formato";
import { Cabecalho } from "@/components/ui/pagina";
import { BuscaRedes } from "@/components/redes/busca-redes";
import { QuemE } from "@/components/redes/quem-e";
import { candidaturasParaPartidos } from "@/components/redes/partidos-pessoa";
import { Compartilhar } from "@/components/redes/compartilhar";
import { FotoUrna } from "@/components/estrategia/seletor-candidatos";
import { SeloResultado } from "@/components/estrategia/comum";
import { AbaPolitico } from "@/components/estrategia/aba-politico";
import { DinheiroDaCampanha } from "@/components/perfil/campanha";
import { NaImprensa } from "@/components/perfil/na-imprensa";
import { MandatoEBandeiras } from "@/components/perfil/mandato";
import { lugarDaBusca, noticiasDe } from "@/lib/noticias-politico";

// Perfil dos políticos: área própria no menu (pedido do Emanuel em 15/12/2026,
// "o perfil fosse uma aba ali ao lado, não na aba dos dados eleitorais").
//
// Sem ?c= é a busca; com ?c=<id> é o perfil: quem é (história do TSE), redes
// e a comparação com quem disputou o mesmo cargo e com o eleitorado.

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<{ c?: string }> };

export default async function PerfilDosPoliticos({ searchParams }: Props) {
  const id = Number((await searchParams).c);
  const c = Number.isFinite(id) && id > 0 ? await candidatoPorId(id) : null;

  if (!c)
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-3 py-4 sm:px-8 sm:py-8">
        <Cabecalho
          sobretitulo="Explorar"
          titulo="Perfil dos políticos"
          descricao="Qualquer candidato do Brasil, de vereador a presidente: a história, as redes e como ele se compara com quem disputou o mesmo cargo."
        />
        <BuscaRedes destino="perfil" />
      </div>
    );

  const [ficha, trajetoria, anteriores, redes, financas, bens, noticias, mandatos] = await Promise.all([
    fichaDe(id),
    trajetoriaDe(id),
    anterioresDe(id),
    redesDe(id),
    financasDe(id),
    bensDe(id),
    noticiasDe(c.nome_urna, lugarDaBusca(c)),
    mandatosDe(c),
  ]);
  const historia = historiaDe(c, ficha, trajetoria, anteriores);
  const feminino = ficha?.genero === "FEMININO";

  return (
    <div className="mx-auto max-w-5xl space-y-5 px-3 py-4 sm:px-8 sm:py-8">
      <Link href="/estrategia/perfil" className="inline-flex items-center gap-1.5 text-[13px] font-bold text-tinta-500 hover:text-tinta-800">
        <ArrowLeft size={15} /> Buscar outro político
      </Link>

      <section className="flex flex-col gap-4 rounded-2xl border border-tinta-200 bg-white p-5 sm:flex-row sm:items-center sm:p-6">
        <FotoUrna src={c.foto_url} nome={c.nome_urna} tamanho={104} className="border-2" />
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-tema">
            Eleições {c.ano} · {c.cargo.toLowerCase()} · {ondeDisputa(c)}
          </p>
          <h1 className="mt-1 break-words text-[26px] font-extrabold leading-tight tracking-tight sm:text-[32px]">{c.nome_urna}</h1>
          <p className="mt-0.5 text-[13px] text-tinta-500">
            {c.nome_completo} · {c.partido_sigla} {c.numero} · {fmt(c.total_votos)} votos
          </p>
          <div className="mt-2">
            <SeloResultado situacao={c.situacao} segundo={c.segundo_turno} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Link
              href={`/estrategia?c=${c.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-tinta-200 px-3 py-1.5 text-[12.5px] font-bold text-tinta-700 hover:bg-tinta-50"
            >
              <MapPinned size={14} /> Votos no mapa
            </Link>
            <Link
              href={`/candidato/${c.id}`}
              className="inline-flex items-center gap-1.5 rounded-lg border border-tinta-200 px-3 py-1.5 text-[12.5px] font-bold text-tinta-700 hover:bg-tinta-50"
            >
              <ExternalLink size={14} /> Página pública
            </Link>
          </div>
          <div className="mt-3">
            <Compartilhar
              texto={`Quem é ${c.nome_urna}: votos, trajetória e redes sociais, com dados oficiais do TSE.`}
              caminho={`/candidato/${c.id}`}
            />
          </div>
        </div>
      </section>

      <QuemE nome={c.nome_urna} ano={c.ano} historia={historia} redes={redes} feminino={feminino} partidos={candidaturasParaPartidos(trajetoria, anteriores, c)} />
      <MandatoEBandeiras nome={c.nome_urna} mandatos={mandatos} feminino={feminino} />

      <NaImprensa nome={c.nome_urna} noticias={noticias} />

      <DinheiroDaCampanha ano={c.ano} financas={financas} bens={bens} feminino={feminino} />

      <AbaPolitico key={c.id} candidato={c} />
    </div>
  );
}
