// Notícias de política (pedido do Emanuel em 15/12/2026): as manchetes dos
// principais veículos do Brasil, num lugar só, atualizadas ao longo do dia.
//
// ── De onde vem ────────────────────────────────────────────────────────────
// Do feed RSS que cada veículo publica justamente para ser lido por outros
// sites. Testados um a um em 15/12/2026; ficaram de fora os que não têm feed
// que funcione (Aos Fatos, UOL, Correio) ou que não separa política
// (Metrópoles: o de política parou em outubro e o geral não tem seção no
// endereço). O do Estadão mistura matéria antiga: o corte de 7 dias resolve.
//
// ── O que mostramos ────────────────────────────────────────────────────────
// Título, um resumo curto (o que o próprio veículo põe no feed), o nome do
// veículo e o link para ler no site dele. Nunca o texto inteiro: é protegido
// por direito autoral (Lei 9.610/1998).
//
// Foto (pedido do Emanuel em 15/12/2026): só a que o próprio veículo põe no
// feed, carregada direto do servidor dele — não copiamos nem guardamos —,
// sempre com o nome do veículo e o link para a matéria, como fazem os
// agregadores. Veículo que pedir para tirar: tirar a foto dele aqui
// (`semFoto`). Folha, Brasil de Fato e Senado não mandam foto no feed; a da
// Agência Brasil é a logo deles, então é descartada.
//
// ── Quando atualiza ────────────────────────────────────────────────────────
// Cada feed é buscado de novo a cada 10 minutos, quando alguém abre a aba
// (cache do Next). Não usa cron: o plano da Vercel só deixa 1 por dia.
// Feed que cai ou demora mais de 8 s fica de fora daquela leva, sem derrubar
// os outros.

export type TipoFonte = "portal" | "politica" | "oficial" | "checagem" | "regional";

export type Fonte = {
  id: string;
  nome: string;
  url: string;
  tipo: TipoFonte;
  cor: string;
  /** Veículo regional: o estado dele entra como tag em toda notícia. */
  uf?: string;
  /** Não mostrar a foto deste veículo (pedido dele, ou foto que não serve). */
  semFoto?: boolean;
  /** Feed geral (mistura esporte, polícia…): fica só o que é política. */
  soPolitica?: (n: { link: string; categorias: string[] }) => boolean;
};

const temCategoria = (nomes: string[]) => (n: { categorias: string[] }) =>
  n.categorias.some((c) => nomes.includes(c.trim().toLowerCase()));

export const FONTES: Fonte[] = [
  { id: "g1", nome: "g1", url: "https://g1.globo.com/rss/g1/politica/", tipo: "portal", cor: "#c4170c" },
  { id: "folha", nome: "Folha", url: "https://feeds.folha.uol.com.br/poder/rss091.xml", tipo: "portal", cor: "#1a1a1a" },
  { id: "estadao", nome: "Estadão", url: "https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/politica/", tipo: "portal", cor: "#0d3b66" },
  {
    id: "cnn",
    nome: "CNN Brasil",
    url: "https://www.cnnbrasil.com.br/feed/",
    tipo: "portal",
    cor: "#cc0000",
    // O feed não traz a foto da matéria, só as dos "Leia também" (de outras
    // matérias). Melhor sem foto que com foto errada.
    semFoto: true,
    soPolitica: (n) => n.link.includes("/politica/"),
  },
  {
    id: "poder360",
    nome: "Poder360",
    url: "https://www.poder360.com.br/feed/",
    tipo: "politica",
    cor: "#1d4f91",
    // O feed também traz esporte e variedades (seção no endereço).
    soPolitica: (n) => !/\/poder-(sportsmkt|esportes|entretenimento|saude|tecnologia|cultura)\//.test(n.link),
  },
  { id: "jota", nome: "JOTA", url: "https://www.jota.info/feed", tipo: "politica", cor: "#e4002b" },
  { id: "gazeta", nome: "Gazeta do Povo", url: "https://www.gazetadopovo.com.br/feed/rss/republica.xml", tipo: "portal", cor: "#00539f" },
  { id: "carta", nome: "CartaCapital", url: "https://www.cartacapital.com.br/politica/feed/", tipo: "portal", cor: "#d71920" },
  {
    id: "oeste",
    nome: "Revista Oeste",
    url: "https://revistaoeste.com/feed/",
    tipo: "portal",
    cor: "#0f2a4a",
    soPolitica: (n) => n.link.includes("/politica/") || temCategoria(["política"])(n),
  },
  {
    id: "bdf",
    nome: "Brasil de Fato",
    url: "https://www.brasildefato.com.br/feed/",
    tipo: "portal",
    cor: "#b8141b",
    soPolitica: temCategoria(["política"]),
  },
  { id: "agbrasil", nome: "Agência Brasil", url: "https://agenciabrasil.ebc.com.br/rss/politica/feed.xml", tipo: "oficial", cor: "#00843d" },
  { id: "camara", nome: "Agência Câmara", url: "https://www.camara.leg.br/noticias/rss/ultimas-noticias", tipo: "oficial", cor: "#0b6e3f" },
  { id: "senado", nome: "Agência Senado", url: "https://www12.senado.leg.br/noticias/feed/todasnoticias/RSS", tipo: "oficial", cor: "#0a3d73" },
  { id: "lupa", nome: "Lupa", url: "https://lupa.uol.com.br/feed", tipo: "checagem", cor: "#f2a900" },
  { id: "verifica", nome: "Estadão Verifica", url: "https://www.estadao.com.br/arc/outboundfeeds/feeds/rss/sections/estadao-verifica/", tipo: "checagem", cor: "#0d3b66" },
  {
    id: "atarde",
    nome: "A Tarde",
    url: "https://atarde.com.br/rss",
    tipo: "regional",
    cor: "#e30613",
    uf: "BA",
    soPolitica: temCategoria(["política"]),
  },
];

export const ROTULO_TIPO: Record<TipoFonte, string> = {
  portal: "Grandes portais",
  politica: "Especializados",
  oficial: "Oficiais",
  checagem: "Checagem",
  regional: "Regionais",
};

// ── Temas ──────────────────────────────────────────────────────────────────
// Por palavra no título e no resumo. Uma notícia pode ter mais de um tema;
// sem nenhum, fica só em "Todas".

export const TEMAS = [
  { id: "eleicoes", rotulo: "Eleições", re: /\belei(ç|c)(ão|ões|oes|ao)\b|\beleitora(l|is)\b|\bcandidat|\burnas?\b|\bTSE\b|\bpesquisa (de intenção|eleitoral)|\bDatafolha\b|\bQuaest\b|\bcampanha\b|\bvoto\b|\bvotos\b|\bprimeiro turno\b|\bsegundo turno\b|\bpré-candidat/i },
  { id: "congresso", rotulo: "Congresso", re: /\bCâmara dos Deputados\b|\bSenado\b|\bsenador(a|es|as)?\b|\bdeputad(o|a|os|as) federa|\bCongresso\b|\bPEC\b|\bprojeto de lei\b|\bPL \d|\bCPI\b|\bCPMI\b|\bplenário\b|\bHugo Motta\b|\bAlcolumbre\b|\bbancada\b|\bcomissão\b/i },
  { id: "governo", rotulo: "Governo federal", re: /\bLula\b|\bPlanalto\b|\bministr(o|a|os|as|ério)\b|\bgoverno federal\b|\bPresidência\b|\bAlckmin\b|\bEsplanada\b|\bItamaraty\b/i },
  { id: "justica", rotulo: "Justiça", re: /\bSTF\b|\bSupremo\b|\bSTJ\b|\bPGR\b|\bPolícia Federal\b|\bPF\b|\bMoraes\b|\bministro do STF\b|\bjulgamento\b|\bdenúncia\b|\bdelação\b|\binvestiga|\bMinistério Público\b|\bcondena/i },
  { id: "economia", rotulo: "Economia", re: /\bimposto|\bIR\b|\bHaddad\b|\bDurigan\b|\bFazenda\b|\borçamento\b|\bemendas?\b|\barcabouço\b|\binflação\b|\bjuros\b|\bSelic\b|\bBanco Central\b|\bPIB\b|\bgastos?\b|\bfiscal\b|\btarifa/i },
  { id: "local", rotulo: "Estados e cidades", re: /\bgovernador(a)?\b|\bprefeit(o|a|ura)\b|\bvereador|\bassembleia legislativa\b|\bdeputad(o|a|os|as) estadua|\bcâmara municipal\b|\bAlep\b|\bAlesp\b|\bAlba\b|\bAlerj\b|\bALMG\b/i },
] as const;

export type TemaId = (typeof TEMAS)[number]["id"];

// ── Estado mencionado ──────────────────────────────────────────────────────
// Nome do estado, da capital ou o gentílico. Com acento e maiúscula, para
// "Pará" não pegar "para". Brasília fica de fora: lá é o governo federal.
// Vitória e Natal também: são palavras comuns.

const UF_TERMOS: [string, string[]][] = [
  ["AC", ["Acre", "Rio Branco", "acrean"]],
  ["AL", ["Alagoas", "Maceió", "alagoan"]],
  ["AP", ["Amapá", "Macapá", "amapaense"]],
  ["AM", ["Amazonas", "Manaus", "amazonense"]],
  ["BA", ["Bahia", "Salvador", "baian", "Feira de Santana"]],
  ["CE", ["Ceará", "Fortaleza", "cearense"]],
  ["DF", ["Distrito Federal", "Câmara Legislativa do DF", "GDF"]],
  ["ES", ["Espírito Santo", "capixaba"]],
  ["GO", ["Goiás", "Goiânia", "goian"]],
  ["MA", ["Maranhão", "São Luís", "maranhense"]],
  ["MT", ["Mato Grosso(?! do Sul)", "Cuiabá", "mato-grossense"]],
  ["MS", ["Mato Grosso do Sul", "Campo Grande", "sul-mato-grossense"]],
  ["MG", ["Minas Gerais", "Belo Horizonte", "mineir"]],
  ["PA", ["Pará", "Belém", "paraense"]],
  ["PB", ["Paraíba", "João Pessoa", "paraiban"]],
  ["PR", ["Paraná", "Curitiba", "paranaense"]],
  ["PE", ["Pernambuco", "Recife", "pernambucan"]],
  ["PI", ["Piauí", "Teresina", "piauiense"]],
  ["RJ", ["Rio de Janeiro", "fluminense", "carioca", "Alerj"]],
  ["RN", ["Rio Grande do Norte", "potiguar"]],
  ["RS", ["Rio Grande do Sul", "Porto Alegre", "gaúch"]],
  ["RO", ["Rondônia", "Porto Velho", "rondoniense"]],
  ["RR", ["Roraima", "Boa Vista", "roraimense"]],
  ["SC", ["Santa Catarina", "Florianópolis", "catarinense"]],
  ["SP", ["São Paulo", "paulist", "Alesp"]],
  ["SE", ["Sergipe", "Aracaju", "sergipan"]],
  ["TO", ["Tocantins", "Palmas", "tocantinense"]],
];

const UF_RE = UF_TERMOS.map(([uf, termos]) => {
  // gentílico (minúsculo no começo) vale em qualquer caixa e com sufixo: "baiano", "Baianos"
  const partes = termos.map((t) => (/^[a-zçãéíóú-]+$/.test(t) ? `[${t[0]}${t[0].toUpperCase()}]${t.slice(1)}\\p{L}*` : t));
  return [uf, new RegExp(`(?<![\\p{L}-])(?:${partes.join("|")})(?![\\p{L}])`, "u")] as const;
});

export function estadosCitados(texto: string): string[] {
  return UF_RE.filter(([, re]) => re.test(texto)).map(([uf]) => uf);
}

// ── Leitura do feed ────────────────────────────────────────────────────────

export type Noticia = {
  id: string;
  fonte: string;
  titulo: string;
  resumo: string;
  link: string;
  /** ISO. */
  quando: string;
  /** Foto que o veículo pôs no feed (endereço dele, https). */
  foto?: string;
  temas: TemaId[];
  ufs: string[];
};

const ENTIDADES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };

function limpar(s: string) {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENTIDADES[n.toLowerCase()] ?? m)
    .replace(/<[^>]+>/g, " ") // entidades que viraram tag (&lt;p&gt;)
    .replace(/\s+/g, " ")
    .trim();
}

function campo(item: string, ...nomes: string[]) {
  for (const n of nomes) {
    const m = item.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, "i"));
    if (m && limpar(m[1])) return limpar(m[1]);
  }
  return "";
}

function linkDe(item: string) {
  const l = campo(item, "link");
  if (l) return l;
  const atom = item.match(/<link[^>]*href="([^"]+)"/i);
  if (atom) return atom[1];
  const guid = campo(item, "guid");
  return /^https?:/.test(guid) ? guid : "";
}

// Imagens de "Leia também" e de matéria relacionada não são da notícia.
const IMG_DE_OUTRA = /read-too|related|relacionad|leia-tambem|thumbnail-image|box-player/i;

function fotoDe(item: string): string | undefined {
  const candidatos: (string | undefined)[] = [
    item.match(/<media:content[^>]*url="([^"]+)"/i)?.[1],
    item.match(/<enclosure[^>]*url="([^"]+)"[^>]*type="image/i)?.[1],
    item.match(/<enclosure[^>]*type="image[^"]*"[^>]*url="([^"]+)"/i)?.[1],
    item.match(/<media:thumbnail[^>]*url="([^"]+)"/i)?.[1],
  ];
  // Depois, a primeira <img> do texto (crua ou escapada) que não seja de outra matéria.
  for (const m of item.matchAll(/(?:<|&lt;)img([\s\S]*?)(?:>|&gt;)/gi)) {
    const attrs = m[1].replace(/&quot;/g, '"');
    if (IMG_DE_OUTRA.test(attrs)) continue;
    candidatos.push(attrs.match(/src="([^"]+)"/i)?.[1] ?? attrs.match(/src='([^']+)'/i)?.[1]);
    break;
  }
  for (const c of candidatos) {
    const u = c?.replace(/&amp;/g, "&");
    if (u && /^https:\/\//.test(u) && !/logo|\.svg|\.gif|avatar|placeholder/i.test(u)) return tamanhoOriginal(u);
  }
  return undefined;
}

/**
 * WordPress põe o tamanho no nome ("foto-150x150.jpg"); sem o sufixo é a foto
 * original, que sempre existe no mesmo endereço. Assim a manchete grande não
 * fica borrada.
 */
function tamanhoOriginal(u: string) {
  return /\/wp-content\/uploads\//.test(u) ? u.replace(/-\d{2,4}x\d{2,4}(?=\.(?:jpe?g|png|webp)(?:\.webp)?(?:$|\?))/i, "").replace(/(\.(?:jpe?g|png))\.webp$/i, "$1") : u;
}

/** Foto de vídeo do YouTube (480 px) fica fora da manchete grande. */
export function fotoNitida(u: string) {
  return !/ytimg\.com|youtube\.com|[?&]w=\d{1,3}(?:&|$)/.test(u);
}

function cortar(s: string, max = 240) {
  if (s.length <= max) return s;
  const c = s.slice(0, max);
  return c.slice(0, c.lastIndexOf(" ")).replace(/[,;:.\s]+$/, "") + "…";
}

function decodificar(buf: ArrayBuffer) {
  const inicio = new TextDecoder("latin1").decode(buf.slice(0, 200));
  const enc = inicio.match(/encoding=["']([^"']+)/i)?.[1]?.toLowerCase() ?? "utf-8";
  return new TextDecoder(enc.includes("8859") || enc.includes("latin") ? "latin1" : "utf-8").decode(buf);
}

const UMA_SEMANA = 7 * 24 * 3600 * 1000;

export function lerFeed(xml: string, fonte: Fonte, agora = Date.now()): Noticia[] {
  const blocos = xml.split(/<(?:item|entry)[\s>]/i).slice(1);
  const saida: Noticia[] = [];
  for (const b of blocos) {
    const item = b.split(/<\/(?:item|entry)>/i)[0];
    const titulo = campo(item, "title");
    const link = linkDe(item);
    if (!titulo || !link) continue;
    const categorias = [...item.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/gi)].map((m) => limpar(m[1]));
    if (fonte.soPolitica && !fonte.soPolitica({ link, categorias })) continue;
    const data = new Date(campo(item, "pubDate", "dc:date", "published", "updated"));
    if (isNaN(+data) || agora - +data > UMA_SEMANA || +data - agora > 3600 * 1000) continue;
    let resumo = campo(item, "atom:subtitle", "description", "summary", "content:encoded");
    if (resumo.startsWith(titulo)) resumo = resumo.slice(titulo.length).trim();
    resumo = cortar(resumo);
    const texto = `${titulo} ${resumo}`;
    const ufs = new Set(estadosCitados(texto));
    if (fonte.uf) ufs.add(fonte.uf);
    saida.push({
      id: `${fonte.id}:${link}`,
      fonte: fonte.id,
      titulo,
      resumo,
      link,
      quando: data.toISOString(),
      foto: fonte.semFoto ? undefined : fotoDe(item),
      temas: TEMAS.filter((t) => t.re.test(texto)).map((t) => t.id),
      ufs: [...ufs].sort(),
    });
  }
  return saida;
}

const ATUALIZA_EM = 600; // segundos

async function buscarFonte(fonte: Fonte): Promise<Noticia[] | null> {
  try {
    const r = await fetch(fonte.url, {
      headers: { "User-Agent": "ManuFlow/1.0 (+https://www.manuflow.site)", Accept: "application/rss+xml, application/xml, text/xml" },
      next: { revalidate: ATUALIZA_EM },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) return null;
    return lerFeed(decodificar(await r.arrayBuffer()), fonte);
  } catch {
    return null;
  }
}

const chaveTitulo = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/** Todas as fontes juntas, da mais nova para a mais antiga, sem repetida. */
export async function noticiasDePolitica() {
  const resultados = await Promise.all(FONTES.map(async (f) => [f, await buscarFonte(f)] as const));
  const vistos = new Set<string>();
  const noticias: Noticia[] = [];
  for (const [, lista] of resultados)
    for (const n of lista ?? []) {
      const k = chaveTitulo(n.titulo);
      if (vistos.has(n.link) || vistos.has(k)) continue;
      vistos.add(n.link);
      vistos.add(k);
      noticias.push(n);
    }
  noticias.sort((a, b) => b.quando.localeCompare(a.quando));
  return {
    noticias,
    fora: resultados.filter(([, l]) => l === null).map(([f]) => f.nome),
    buscadoEm: new Date().toISOString(),
  };
}
