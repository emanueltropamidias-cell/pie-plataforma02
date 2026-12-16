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
// Guardado 6 h na memória da função: notícia não muda de minuto em minuto, e o
// Google limita quem pergunta demais.

import { noEstado } from "./historia-candidato";

type Candidato = { nome_urna: string; cargo: string; uf: string; nm_ue?: string | null; partido_sigla?: string | null; numero?: number | string | null };

export type NoticiaPolitico = { titulo: string; veiculo: string; link: string; data: string | null };

const memoria = new Map<string, { em: number; valor: Promise<NoticiaPolitico[]> }>();
const VALIDADE = 6 * 60 * 60 * 1000;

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

/** Até `limite` notícias, a mais recente primeiro. Falha vira lista vazia: notícia nunca derruba a página. */
export function noticiasDe(c: Candidato, limite = 6): Promise<NoticiaPolitico[]> {
  const q = `"${c.nome_urna.trim()}" ${lugarDaBusca(c)}`.trim();
  const guardado = memoria.get(q);
  if (guardado && Date.now() - guardado.em < VALIDADE) return guardado.valor;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
  const valor = fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) })
    .then((r) => (r.ok ? r.text() : ""))
    .then((xml) =>
      ler(xml)
        .filter((n) => ehDele(n.titulo, c))
        .sort((a, b) => (b.data ?? "").localeCompare(a.data ?? ""))
        .slice(0, limite),
    )
    .catch(() => [] as NoticiaPolitico[]);
  memoria.set(q, { em: Date.now(), valor });
  valor.then((v) => v.length === 0 && memoria.delete(q));
  return valor;
}

/** O lugar que vai na busca: a cidade (cargo municipal) ou o nome do estado; presidente, nenhum. */
export function lugarDaBusca(c: Pick<Candidato, "cargo" | "uf" | "nm_ue">) {
  if (c.nm_ue && /VEREADOR|PREFEITO/.test(c.cargo)) return c.nm_ue;
  return c.uf === "BR" ? "" : noEstado(c.uf).replace(/^(no|na|em) /, "");
}
