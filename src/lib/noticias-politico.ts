// Notícias recentes sobre o político, pelo RSS público do Google Notícias.
//
// A busca vai com o nome de urna ENTRE ASPAS e o lugar da disputa (estado, ou a
// cidade quando o cargo é municipal): nome de urna repete pelo Brasil, e sem o
// lugar a lista trazia homônimos. O Google, porém, não exige o lugar: devolvia
// o técnico de futebol "Talita Oliveira" e o senador Paulo Rocha (PA) no perfil
// do Paulo Rocha da Bahia. Por isso cada notícia passa por `ehDele`: nome de
// urna COMPLETO no título e mais um sinal de que é esta pessoa — o lugar da
// disputa, a sigla do estado, o partido ou o número. Na dúvida, fica de fora.
//
// Guardado 6 h no cache do Next: ver `noticiasDe`.

import { unstable_cache } from "next/cache";
import { noEstado } from "./historia-candidato";

type Candidato = { nome_urna: string; cargo: string; uf: string; nm_ue?: string | null; partido_sigla?: string | null; numero?: number | string | null };

export type NoticiaPolitico = { titulo: string; veiculo: string; link: string; data: string | null };


const desfazer = (s: string) =>
  s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();

function ler(xml: string): NoticiaPolitico[] {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const campo = (n: string) => desfazer(new RegExp(`<${n}[^>]*>([\\s\\S]*?)</${n}>`).exec(item)?.[1] ?? "");
    const veiculo = campo("source");
    // O Google acrescenta " - Veículo" no fim do título.
    const titulo = veiculo && campo("title").endsWith(` - ${veiculo}`) ? campo("title").slice(0, -(veiculo.length + 3)) : campo("title");
    const quando = campo("pubDate");
    return { titulo, veiculo, link: campo("link"), data: quando ? new Date(quando).toISOString() : null };
  });
}

const simples = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
const palavra = (s: string) => new RegExp(`(^|[^\\p{L}\\d])${s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^\\p{L}\\d])`, "u");

const POLITICA =
  /candidat|deputad|vereador|prefeit|senador|governador|eleic|eleit|mandato|assembleia|camara|partido|politic|votacao|votos?\b|projeto de lei|secretari|legislativ|gabinete|parlamentar|campanha/;

/** A notícia fala desta pessoa, e não de um homônimo? */
export function ehDele(titulo: string, c: Candidato) {
  const t = simples(titulo);
  if (!palavra(simples(c.nome_urna.trim())).test(t)) return false;
  // Partido ou número bastam sozinhos.
  if (c.partido_sigla && palavra(c.partido_sigla.toUpperCase()).test(titulo)) return true;
  if (c.numero && palavra(String(c.numero)).test(titulo)) return true;
  // O lugar sozinho, não: "Bahia" aparece no perfil do técnico de futebol e
  // "Salvador" é nome do amigo do ator Paulo Rocha. Só conta junto de palavra de política.
  if (!POLITICA.test(t)) return false;
  const lugar = lugarDaBusca(c);
  if (lugar && palavra(simples(lugar)).test(t)) return true;
  // Sigla do estado só vale para cargo estadual: vereador homônimo do mesmo estado é comum.
  const municipal = /VEREADOR|PREFEITO/.test(c.cargo);
  return !municipal && c.uf !== "BR" && palavra(c.uf).test(titulo);
}

/** O RSS cru de uma busca. Falha (fora do ar, recusa, página que não é RSS) vira erro. */
async function rss(q: string): Promise<NoticiaPolitico[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
  for (let tentativa = 0; ; tentativa++) {
    try {
      const r = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(10000) });
      const xml = r.ok ? await r.text() : "";
      if (!xml.includes("<rss")) throw new Error(`Google Notícias respondeu ${r.status}`);
      return ler(xml);
    } catch (e) {
      if (tentativa >= 1) throw e;
      await new Promise((ok) => setTimeout(ok, 800));
    }
  }
}

/**
 * Até `limite` notícias, a mais recente primeiro. Falha vira lista vazia: notícia nunca derruba a página.
 *
 * Guardado 6 h no cache do Next (vale para todas as instâncias da Vercel). Só
 * resultado com notícia é guardado: falha ou lista vazia sai como erro, que o
 * cache não guarda, e a próxima visita tenta de novo. A área Perfil é dinâmica e
 * buscava no Google a cada abertura — quando o Google demorava ou recusava, a
 * lista saía vazia (a Talita ficou sem notícia lá e com 6 na página pública).
 */
export function noticiasDe(c: Candidato, limite = 6): Promise<NoticiaPolitico[]> {
  const nome = c.nome_urna.trim();
  const lugar = lugarDaBusca(c);
  const buscar = unstable_cache(
    async () => {
      const filtrar = (lista: NoticiaPolitico[]) => lista.filter((n) => ehDele(n.titulo, c));
      let achadas = filtrar(await rss(`"${nome}" ${lugar}`.trim()));
      // Com o lugar, o Google às vezes devolve pouco; sem ele, o filtro segura os homônimos.
      if (achadas.length < limite && lugar) {
        const links = new Set(achadas.map((n) => n.link));
        achadas = achadas.concat(filtrar(await rss(`"${nome}"`)).filter((n) => !links.has(n.link)));
      }
      if (!achadas.length) throw new Error("sem notícia");
      return achadas.sort((a, b) => (b.data ?? "").localeCompare(a.data ?? "")).slice(0, limite);
    },
    ["noticias-politico", nome, lugar, c.partido_sigla ?? "", String(c.numero ?? ""), String(limite)],
    { revalidate: 6 * 60 * 60 },
  );
  return buscar().catch(() => [] as NoticiaPolitico[]);
}

/** O lugar que vai na busca: a cidade (cargo municipal) ou o nome do estado; presidente, nenhum. */
export function lugarDaBusca(c: Pick<Candidato, "cargo" | "uf" | "nm_ue">) {
  if (c.nm_ue && /VEREADOR|PREFEITO/.test(c.cargo)) return c.nm_ue;
  return c.uf === "BR" ? "" : noEstado(c.uf).replace(/^(no|na|em) /, "");
}
