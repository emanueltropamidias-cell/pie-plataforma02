import type { MetadataRoute } from "next";
import { ANOS_ELEICAO, idsComVoto } from "@/lib/eleicao-arquivos";
import { SITE } from "@/lib/site";
import UFS from "@/lib/ufs.json";

// Lista das páginas públicas de candidato para o Google
// (/candidato/sitemap/<ano>-<UF>-<página>.xml).
//
// Uma lista por ano, estado e página: o Google aceita até 50 mil endereços por
// arquivo, e só São Paulo em 2024 tem perto de 90 mil candidatos com voto.
// Entra só quem teve voto — candidatura sem voto não é o que alguém procura.
//
// Guardada por um dia (20/12/2026): cada lista baixa o índice inteiro do
// estado, e era montada de novo a cada pedido de robô. O endereço é sempre o
// público (SITE.url) — antes vinha de quem pedia, e o da Vercel também
// aparecia no Google como cópia.

export const dynamic = "force-static";
export const revalidate = 86400;

const POR_ARQUIVO = 45_000;
const PAGINAS = 2;
const UNIDADES = ["BR", ...UFS.map((u) => u.uf)];

export async function generateSitemaps() {
  return ANOS_ELEICAO.flatMap((ano) => UNIDADES.flatMap((uf) => Array.from({ length: PAGINAS }, (_, p) => ({ id: `${ano}-${uf}-${p}` }))));
}

export default async function sitemap(props: { id: Promise<string> }): Promise<MetadataRoute.Sitemap> {
  const [ano, uf, pagina] = (await props.id).split("-");
  const ids = await idsComVoto(Number(ano), uf);
  const inicio = Number(pagina) * POR_ARQUIVO;
  return ids.slice(inicio, inicio + POR_ARQUIVO).map((id) => ({
    url: `${SITE.url}/candidato/${id}`,
    changeFrequency: "yearly",
  }));
}
