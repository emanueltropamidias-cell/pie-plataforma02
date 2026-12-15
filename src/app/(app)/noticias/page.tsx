import type { Metadata } from "next";
import { Cabecalho } from "@/components/ui/pagina";
import { FeedNoticias } from "@/components/noticias/feed-noticias";
import { FONTES, noticiasDePolitica } from "@/lib/noticias";

// Notícias de política: as manchetes dos principais veículos, num lugar só.
// A página é refeita a cada 10 minutos (o mesmo tempo de cada feed), então
// quem abre vê no máximo 10 minutos de atraso. Os filtros rodam no navegador.

export const revalidate = 600;

export const metadata: Metadata = {
  title: "Notícias de política · ManuFlow",
  description: "As últimas notícias de política do Brasil, de 16 veículos, num lugar só.",
};

export default async function Noticias() {
  const { noticias, fora, buscadoEm } = await noticiasDePolitica();
  const fontes = FONTES.map(({ id, nome, tipo, cor, uf }) => ({ id, nome, tipo, cor, uf: uf ?? null }));
  return (
    <div className="mx-auto max-w-7xl space-y-5 px-3 py-4 sm:px-8 sm:py-8">
      <Cabecalho
        sobretitulo="Explorar"
        titulo="Notícias de política"
        descricao="As manchetes de 16 veículos, dos grandes portais às agências do Congresso, atualizadas a cada 10 minutos. Clique numa notícia para ler no site de quem publicou."
      />
      <FeedNoticias noticias={noticias} fontes={fontes} fora={fora} buscadoEm={buscadoEm} />
    </div>
  );
}
