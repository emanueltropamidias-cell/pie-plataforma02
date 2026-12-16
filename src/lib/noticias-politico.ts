// Notícias recentes sobre o político, pelo RSS público do Google Notícias.
//
// A busca vai com o nome de urna ENTRE ASPAS e o lugar da disputa (estado, ou a
// cidade quando o cargo é municipal): nome de urna repete pelo Brasil, e sem o
// lugar a lista trazia homônimos. Mesmo assim pode vir homônimo — a tela avisa.
//
// Guardado 6 h na memória da função: notícia não muda de minuto em minuto, e o
// Google limita quem pergunta demais.

import { noEstado } from "./historia-candidato";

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

/** Até `limite` notícias, a mais recente primeiro. Falha vira lista vazia: notícia nunca derruba a página. */
export function noticiasDe(nome: string, lugar: string, limite = 6): Promise<NoticiaPolitico[]> {
  const q = `"${nome.trim()}" ${lugar}`.trim();
  const guardado = memoria.get(q);
  if (guardado && Date.now() - guardado.em < VALIDADE) return guardado.valor;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
  const valor = fetch(url, { cache: "no-store", signal: AbortSignal.timeout(6000) })
    .then((r) => (r.ok ? r.text() : ""))
    .then((xml) =>
      ler(xml)
        // O nome tem de aparecer no título: o Google às vezes devolve matéria só "parecida".
        .filter((n) => n.titulo.toLowerCase().includes(nome.trim().toLowerCase().split(" ")[0]))
        .sort((a, b) => (b.data ?? "").localeCompare(a.data ?? ""))
        .slice(0, limite),
    )
    .catch(() => [] as NoticiaPolitico[]);
  memoria.set(q, { em: Date.now(), valor });
  valor.then((v) => v.length === 0 && memoria.delete(q));
  return valor;
}

/** O lugar que vai na busca: a cidade (cargo municipal) ou o nome do estado; presidente, nenhum. */
export function lugarDaBusca(c: { cargo: string; uf: string; nm_ue?: string | null }) {
  if (c.nm_ue && /VEREADOR|PREFEITO/.test(c.cargo)) return c.nm_ue;
  return c.uf === "BR" ? "" : noEstado(c.uf).replace(/^(no|na|em) /, "");
}
