import { chave } from "./eleicao";

// O desenho dos bairros de Salvador.
//
// Aqui o mapa deixa de ser bolha e vira fronteira de verdade: 163 polígonos com
// o contorno de cada bairro, servidos do próprio domínio como a malha da Bahia.
//
// O nome que veio na apuração nem sempre é o nome do bairro no desenho. São
// três desencontros diferentes, e cada um tem tratamento próprio:
//
//  1. Grafia — "CAIXA DÁGUA" e "Caixa D´Água" são o mesmo lugar com apóstrofo
//     diferente. Resolve na normalização.
//  2. Recorte — a apuração separa "MUSSURUNGA I" de "MUSSURUNGA II", ou conta
//     Castelo Branco em três etapas, onde o desenho tem um bairro só. Resolve
//     somando no polígono que os contém, e a soma é declarada na tela.
//  3. Ausência — "CAJAZEIRAS" sem número, "CAMPO GRANDE", "ITAPAGIPE": lugares
//     que a apuração nomeia e a malha oficial não reconhece como bairro. Esses
//     NÃO entram no desenho. Escolher um polígono vizinho para eles seria pintar
//     voto onde ele não foi dado, que é exatamente o erro que este mapa existe
//     para não cometer. Ficam de fora, com nome e número à vista.
//
// E o desencontro na outra direção, que é o mais grave dos quatro:
//
//  4. A APURAÇÃO NÃO COBRE A CIDADE TODA. São 146 nomes para 163 bairros, e 48
//     do desenho não aparecem em linha nenhuma. Por muito tempo esta plataforma
//     leu isso como "zero voto". Não é o que o dado sustenta, e dá para mostrar
//     por que: Caminho das Árvores não consta, e faz divisa com cinco bairros
//     cuja média é 185 votos, entre eles a Pituba, que é o maior de Salvador.
//     Candeal não consta, cercado por média 153. Amaralina não consta, cercada
//     por média 132. Zero exatamente ali, no corredor onde ela é mais forte, não
//     se sustenta.
//
//     A soma dos 146 fecha com o total do município, então voto nenhum sumiu — o
//     que não fecha é a ATRIBUIÇÃO. O mais provável é que a fonte trabalhe com um
//     vocabulário de bairro mais grosso que a malha, e que o voto de quem não
//     está no vocabulário caia no vizinho que está. Isso infla quem consta e zera
//     quem não consta.
//
//     Enquanto não vier a apuração com o nome do local de votação por bairro, o
//     mapa para de dizer "zero" e passa a dizer "não consta", que é o que se
//     sabe. A conta de vizinhança fica no código para a tela poder ordenar por
//     suspeita e mostrar os piores casos primeiro.

export type ParteBairro = { nome: string; cx: number; cy: number; area: number; partes: string[] };
export type MalhaSalvador = {
  w: number;
  h: number;
  bairros: ParteBairro[];
  /**
   * Malhas das capitais (IBGE, Censo 2022 — scripts/gerar-bairros-capitais.mjs):
   * em que bairro do desenho cai cada local de votação ("zona_nº"), pela
   * coordenada do local. Dispensa casar o nome que o TSE escreve.
   */
  locais?: Record<string, string>;
  /**
   * O que é cada polígono. Capital sem bairro oficial usa outra divisão do
   * IBGE: São Paulo, "distrito"; Brasília, "região administrativa"; Goiânia,
   * "região". Ausente = "bairro".
   */
  unidade?: string;
};

const PLURAL: Record<string, string> = {
  bairro: "bairros",
  distrito: "distritos",
  região: "regiões",
  "região administrativa": "regiões administrativas",
};
/**
 * Capitais sem mapa de bairros: o IBGE não publica divisão de bairros delas
 * (o Censo 2022 não traz polígono nenhum), e sem limite oficial não há como
 * pintar. Ficam com o mapa de pontos dos locais. A tela explica isso em vez de
 * só não mostrar nada — quem abre Rio Branco não pode achar que é defeito.
 */
export const CAPITAIS_SEM_MALHA: Record<string, string> = { AC: "Rio Branco", MA: "São Luís", TO: "Palmas" };

export function avisoSemMalha(cidade: string) {
  return `${cidade} ainda não tem mapa de votos por bairro: o IBGE não publica a divisão oficial de bairros desta capital, e sem ela não há como desenhar o limite de cada bairro. Os votos aparecem no ponto de cada local de votação, e a lista por bairro usa o nome que o TSE registra para cada local.`;
}

/** Quando a malha não é de bairros (São Paulo, Brasília, Goiânia), por quê. */
export function avisoUnidade(malha: MalhaSalvador | null | undefined, cidade: string) {
  const { um, varios } = unidadeDe(malha);
  return um === "bairro" ? null : `O IBGE não publica bairros de ${cidade}: a divisão oficial disponível é a de ${varios}, e é ela que o mapa usa.`;
}

/** Nome da divisão no singular e no plural, para os textos da tela. */
export function unidadeDe(malha: MalhaSalvador | null | undefined) {
  const um = malha?.unidade ?? "bairro";
  return { um, varios: PLURAL[um] ?? `${um}s` };
}

const URL_MALHA = "/salvador-bairros.json";

/**
 * De nome da apuração para nome do polígono.
 *
 * Só entra aqui o que é o mesmo lugar com outro nome, ou lugar contido dentro
 * do polígono. Vizinhança não basta.
 */
const APELIDOS: Record<string, string> = {
  // Mesmo lugar, outro nome
  "TANCREDO NEVES": "Beiru/Tancredo Neves",
  "VILA RUI BARBOSA": "Vila Ruy Barbosa/Jardim Cruzeiro",
  ARMAÇÃO: "Jardim Armação",
  "SUSSUARANA NOVA": "Nova Sussuarana",
  PELOURINHO: "Centro Histórico",
  "SÃO TOMÉ DE PARIPE": "São Tomé",
  "SÃO GONÇALO DO RETIRO": "São Gonçalo",
  "CAPELINHA DE SÃO CAETANO": "Capelinha",
  "BOM JESUS DOS PASSOS": "Ilha de Bom Jesus dos Passos",
  "JARDIM CAJAZEIRA": "Jardim Cajazeiras",
  CAMPINAS: "Campinas de Pirajá",
  // Nova Brasília do desenho fica no leste, colada em Mussurunga — é a de
  // Itapuã. A de Valéria cai dentro do polígono de Valéria.
  "NOVA BRASÍLIA DE ITAPUÃ": "Nova Brasília",
  "NOVA BRASÍLIA DE VALÉRIA": "Valéria",

  // Recorte mais fino que o desenho: soma no bairro que contém
  "MUSSURUNGA I": "Mussurunga",
  "MUSSURUNGA II": "Mussurunga",
  "CASTELO BRANCO (1A ETAPA)": "Castelo Branco",
  "CASTELO BRANCO (2A ETAPA)": "Castelo Branco",
  "CASTELO BRANCO (3A ETAPA)": "Castelo Branco",
  "CASTELO BRANCO (4A ETAPA)": "Castelo Branco",
  "CAMPINAS DE BROTAS": "Brotas",
  "BOA VISTA DO LOBATO": "Lobato",
  "ALTO DE COUTOS": "Coutos",
  "MIRANTES DE PERIPERI": "Periperi",
  "PARQUE SÃO CRISTÓVÃO": "São Cristóvão",
};

/**
 * Normalização mais dura que a `chave` geral: come também o espaço.
 *
 * "CAIXA DÁGUA" vira "caixa dagua" e "Caixa D´Água" vira "caixa d agua" — a
 * chave comum os separa por causa do apóstrofo virar espaço. Aqui os dois viram
 * "caixadagua" e se encontram.
 */
function chaveBairro(s: string) {
  return chave(s).replace(/\s+/g, "");
}

export type BairroPintado = {
  nome: string;
  nomeApuracao: string[];
  votos: number;
  cx: number;
  cy: number;
  area: number;
  partes: string[];
};

/** Bairro do desenho que não aparece em nenhuma linha da apuração. */
export type BairroAusente = ParteBairro & {
  /** Média de votos dos bairros que encostam nele. */
  vizinhanca: number;
  /** O vizinho mais votado. */
  maiorVizinho: number;
};

export type MapaBairros = {
  pintados: BairroPintado[];
  /** Bairros do desenho que a apuração não cita, do mais cercado de voto ao menos. */
  naoConsta: BairroAusente[];
  /** Nomes da apuração que o desenho não tem — ficam fora do mapa, à mostra. */
  foraDoMapa: { nome: string; votos: number }[];
  votosNoMapa: number;
  votosFora: number;
  maior: number;
};

/**
 * Quem encosta em quem, pelo vértice compartilhado.
 *
 * Dois bairros vizinhos dividem os pontos da fronteira, porque o traçado veio de
 * uma malha só. Então basta agrupar os polígonos por ponto: quem cai no mesmo
 * ponto faz divisa.
 */
function vizinhos(malha: MalhaSalvador) {
  const porPonto = new Map<string, string[]>();
  for (const b of malha.bairros) {
    for (const parte of b.partes) {
      for (const pt of parte.split(" ")) {
        const lista = porPonto.get(pt);
        if (lista) lista.push(b.nome);
        else porPonto.set(pt, [b.nome]);
      }
    }
  }
  const mapa = new Map<string, Set<string>>();
  for (const lista of porPonto.values()) {
    if (lista.length < 2) continue;
    for (const a of lista) {
      let s = mapa.get(a);
      if (!s) mapa.set(a, (s = new Set()));
      for (const c of lista) if (c !== a) s.add(c);
    }
  }
  return mapa;
}

/** Junta a apuração com o desenho e devolve o que casou e o que sobrou. */
export function cruzarBairros(
  malha: MalhaSalvador,
  lista: { nome: string; votos: number }[],
): MapaBairros {
  const porChave = new Map(malha.bairros.map((b) => [chaveBairro(b.nome), b]));
  const acumulado = new Map<string, { poly: ParteBairro; votos: number; nomes: string[] }>();
  const foraDoMapa: { nome: string; votos: number }[] = [];

  for (const { nome, votos } of lista) {
    const alvo = APELIDOS[nome] ?? nome;
    // O TSE às vezes qualifica o nome: "MARIA HELENA (VENDA NOVA - PARTE)",
    // "SÃO GABRIEL - PARTE". Sem o qualificativo, é o bairro do desenho.
    const enxuto = alvo.replace(/\s*\(.*\)\s*$/, "").replace(/\s+-\s+PARTE.*$/i, "");
    const poly = porChave.get(chaveBairro(alvo)) ?? porChave.get(chaveBairro(enxuto));
    if (!poly) {
      foraDoMapa.push({ nome, votos });
      continue;
    }
    const item = acumulado.get(poly.nome) ?? { poly, votos: 0, nomes: [] };
    item.votos += votos;
    item.nomes.push(nome);
    acumulado.set(poly.nome, item);
  }

  const pintados = [...acumulado.values()]
    .map(({ poly, votos, nomes }) => ({ ...poly, votos, nomeApuracao: nomes }))
    .sort((a, b) => b.votos - a.votos);

  const votosPorPoly = new Map(pintados.map((p) => [p.nome, p.votos]));
  const divisa = vizinhos(malha);

  // Bairro que a apuração não cita mas que está cercado de voto é o sinal de que
  // a lista de 146 nomes não é o retrato completo da cidade. Guarda a média da
  // vizinhança para a tela poder ordenar por suspeita.
  const naoConsta: BairroAusente[] = malha.bairros
    .filter((b) => !votosPorPoly.has(b.nome))
    .map((b) => {
      const perto = [...(divisa.get(b.nome) ?? [])].map((v) => votosPorPoly.get(v) ?? 0);
      return {
        ...b,
        vizinhanca: perto.length ? perto.reduce((s, v) => s + v, 0) / perto.length : 0,
        maiorVizinho: perto.length ? Math.max(...perto) : 0,
      };
    })
    .sort((a, b) => b.vizinhanca - a.vizinhanca);

  return {
    pintados,
    naoConsta,
    foraDoMapa: foraDoMapa.sort((a, b) => b.votos - a.votos),
    votosNoMapa: pintados.reduce((s, p) => s + p.votos, 0),
    votosFora: foraDoMapa.reduce((s, p) => s + p.votos, 0),
    maior: pintados[0]?.votos ?? 0,
  };
}

/** Carrega a malha uma vez por sessão. */
export function carregarMalhaSalvador(): Promise<MalhaSalvador> {
  return carregarMalhaBairros(URL_MALHA);
}

let indice: Promise<Record<string, Record<string, string>>> | null = null;
/**
 * Cidades com mapa de bairros: { UF: { "NOME NO TSE": "/endereço/da/malha.json" } }.
 * Gerado por scripts/gerar-bairros-capitais.mjs.
 */
export function carregarIndiceBairros(): Promise<Record<string, Record<string, string>>> {
  if (!indice) {
    indice = fetch("/bairros/indice.json")
      .then((r) => (r.ok ? r.json() : {}))
      .catch(() => ({}));
  }
  return indice;
}

const caches = new Map<string, Promise<MalhaSalvador>>();
/** Malha de bairros de qualquer cidade (`/bairros/<UF>/<cidade>.json`). */
export function carregarMalhaBairros(url: string): Promise<MalhaSalvador> {
  let p = caches.get(url);
  if (!p) {
    p = fetch(url).then((r) => {
      if (!r.ok) throw new Error(`malha de bairros: HTTP ${r.status}`);
      return r.json() as Promise<MalhaSalvador>;
    });
    p.catch(() => caches.delete(url));
    caches.set(url, p);
  }
  return p;
}

/**
 * Votos por bairro a partir dos locais: pelo desenho (coordenada do local) quando
 * a malha traz `locais`; senão, pelo nome de bairro do cadastro do TSE.
 */
export function somarPorBairro(
  malha: MalhaSalvador | null,
  locais: { zona: number; nr?: number; bairro: string | null; votos: number }[],
) {
  const soma = new Map<string, number>();
  for (const l of locais) {
    const nome = (l.nr !== undefined && malha?.locais?.[`${l.zona}_${l.nr}`]) || l.bairro;
    if (nome) soma.set(nome, (soma.get(nome) ?? 0) + l.votos);
  }
  return [...soma].map(([nome, votos]) => ({ nome, votos })).sort((a, b) => b.votos - a.votos);
}
