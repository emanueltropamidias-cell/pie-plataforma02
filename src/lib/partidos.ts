// Os partidos de 2010 a 2026: número, nome, cor, logo, o que viraram e onde
// ficam entre esquerda e direita. Um lugar só para o "Quem é", a página
// pública e o que mais vier mostrar partido.
//
// ── Logo ───────────────────────────────────────────────────────────────────
// Do Wikimedia Commons, quase todas em domínio público (PCB e PSTU pedem
// atribuição — `credito`). Republicanos e Missão vêm da Wikipedia em português,
// onde são de uso restrito: marca do partido, usada só para identificá-lo, como
// a própria Wikipedia faz. Partido que só trocou de nome usa a logo do nome
// atual (PMDB → MDB). Ficam em public/partidos/. Sem logo (PRP): selo com a
// cor e o número.
//
// ── Esquerda e direita ─────────────────────────────────────────────────────
// NÃO é opinião do ManuFlow. É a nota (0 = extrema-esquerda, 10 =
// extrema-direita) que 519 cientistas políticos da ABCP deram a cada partido
// em julho de 2018:
//   Bolognesi, Ribeiro e Codato, "Uma Nova Classificação Ideológica dos
//   Partidos Políticos Brasileiros", Dados 66(2), 2023, Tabela 1.
//   https://doi.org/10.1590/dados.2023.66.2.303
// As faixas são as do próprio artigo. Conferido contra o PDF em 15/12/2026.
// Partido que só trocou de nome herda a nota do nome antigo, avisando
// (`notaComo`). Partido criado depois de 2018 (União, PRD, UP, Missão) fica
// sem nota: a tela diz isso em vez de inventar.
//
// ── Doutrina ───────────────────────────────────────────────────────────────
// Só a que o partido põe no próprio nome oficial (comunista, socialista,
// trabalhista, cristã…). Nada além disso.

export type Partido = {
  sigla: string;
  numero: number;
  nome: string;
  cor: string;
  logo?: string;
  credito?: string;
  /** Sigla do partido em que este se transformou (troca de nome, fusão ou incorporação). */
  virou?: string;
  comoVirou?: string;
  nota?: number;
  /** Quando a nota é do nome anterior do mesmo partido. */
  notaComo?: string;
  doutrina?: string;
};

const P: Partido[] = [
  // ── em atividade ──
  { sigla: "PT", numero: 13, nome: "Partido dos Trabalhadores", cor: "#c4161c", logo: "pt.png", nota: 2.97, doutrina: "trabalhista" },
  { sigla: "PL", numero: 22, nome: "Partido Liberal", cor: "#1f4e9c", logo: "pl.png", nota: 7.78, notaComo: "PR", doutrina: "liberal" },
  { sigla: "UNIÃO", numero: 44, nome: "União Brasil", cor: "#0b3f8f", logo: "uniao.png" },
  { sigla: "PP", numero: 11, nome: "Progressistas", cor: "#2a6db3", logo: "pp.png", nota: 8.2 },
  { sigla: "MDB", numero: 15, nome: "Movimento Democrático Brasileiro", cor: "#e8a314", logo: "mdb.png", nota: 7.01 },
  { sigla: "PSD", numero: 55, nome: "Partido Social Democrático", cor: "#1b5fa8", logo: "psd.png", nota: 7.09, doutrina: "social-democrata" },
  { sigla: "REPUBLICANOS", numero: 10, nome: "Republicanos", cor: "#1c6db5", logo: "republicanos.png", nota: 7.78, notaComo: "PRB" },
  { sigla: "PSDB", numero: 45, nome: "Partido da Social Democracia Brasileira", cor: "#1d4f9e", logo: "psdb.png", nota: 7.11, doutrina: "social-democrata" },
  { sigla: "PDT", numero: 12, nome: "Partido Democrático Trabalhista", cor: "#d8262e", logo: "pdt.png", nota: 3.92, doutrina: "trabalhista" },
  { sigla: "PSB", numero: 40, nome: "Partido Socialista Brasileiro", cor: "#e3262d", logo: "psb.png", nota: 4.05, doutrina: "socialista" },
  { sigla: "PSOL", numero: 50, nome: "Partido Socialismo e Liberdade", cor: "#6a2a8f", logo: "psol.png", nota: 1.28, doutrina: "socialista" },
  { sigla: "PCdoB", numero: 65, nome: "Partido Comunista do Brasil", cor: "#c8102e", logo: "pcdob.png", nota: 1.92, doutrina: "comunista" },
  { sigla: "PODE", numero: 20, nome: "Podemos", cor: "#1aa36a", logo: "pode.png", nota: 7.24 },
  { sigla: "AVANTE", numero: 70, nome: "Avante", cor: "#f08a1c", logo: "avante.png", nota: 6.32 },
  { sigla: "SOLIDARIEDADE", numero: 77, nome: "Solidariedade", cor: "#f26522", logo: "solidariedade.png", nota: 6.5 },
  { sigla: "CIDADANIA", numero: 23, nome: "Cidadania", cor: "#e2007a", logo: "cidadania.png", nota: 4.92, notaComo: "PPS" },
  { sigla: "PV", numero: 43, nome: "Partido Verde", cor: "#1e8a3c", logo: "pv.png", nota: 5.29, doutrina: "ecologista" },
  { sigla: "REDE", numero: 18, nome: "Rede Sustentabilidade", cor: "#16a3a0", logo: "rede.png", nota: 4.77 },
  { sigla: "NOVO", numero: 30, nome: "Partido Novo", cor: "#f37021", logo: "novo.png", nota: 8.13 },
  { sigla: "PRD", numero: 25, nome: "Partido Renovação Democrática", cor: "#1c8a3e", logo: "prd.png" },
  { sigla: "PRTB", numero: 28, nome: "Partido Renovador Trabalhista Brasileiro", cor: "#1d2a4d", logo: "prtb.png", nota: 7.45, doutrina: "trabalhista" },
  { sigla: "DC", numero: 27, nome: "Democracia Cristã", cor: "#1d3f94", logo: "dc.png", nota: 8.11, doutrina: "cristã" },
  { sigla: "AGIR", numero: 36, nome: "Agir", cor: "#1d4fa3", logo: "agir.png", nota: 7.86, notaComo: "PTC" },
  { sigla: "MOBILIZA", numero: 33, nome: "Mobilização Nacional", cor: "#d32f2f", logo: "mobiliza.png", nota: 6.88, notaComo: "PMN" },
  { sigla: "DEMOCRATA", numero: 35, nome: "Democrata", cor: "#1e5aa8", logo: "democrata.png", nota: 6.9, notaComo: "PMB" },
  { sigla: "PCB", numero: 21, nome: "Partido Comunista Brasileiro", cor: "#d0021b", logo: "pcb.png", credito: "Logo: PCB, CC BY-SA 2.5 BR, via Wikimedia Commons", nota: 0.91, doutrina: "comunista" },
  { sigla: "PSTU", numero: 16, nome: "Partido Socialista dos Trabalhadores Unificado", cor: "#d6101c", logo: "pstu.png", credito: "Logo: PSTU, com atribuição, via Wikimedia Commons", nota: 0.51, doutrina: "socialista" },
  { sigla: "PCO", numero: 29, nome: "Partido da Causa Operária", cor: "#b5121b", logo: "pco.png", nota: 0.61 },
  { sigla: "UP", numero: 80, nome: "Unidade Popular", cor: "#b71c1c", logo: "up.png" },
  { sigla: "MISSÃO", numero: 14, nome: "Partido Missão", cor: "#3b4a9c", logo: "missao.png" },

  // ── extintos ou com outro nome hoje ──
  { sigla: "PMDB", numero: 15, nome: "Partido do Movimento Democrático Brasileiro", cor: "#e8a314", logo: "mdb.png", virou: "MDB", comoVirou: "mudou o nome para MDB em 2017", nota: 7.01, notaComo: "MDB" },
  { sigla: "PRB", numero: 10, nome: "Partido Republicano Brasileiro", cor: "#1c6db5", logo: "republicanos.png", virou: "REPUBLICANOS", comoVirou: "mudou o nome para Republicanos em 2019", nota: 7.78 },
  { sigla: "PR", numero: 22, nome: "Partido da República", cor: "#1f4e9c", logo: "pl.png", virou: "PL", comoVirou: "mudou o nome para PL em 2019", nota: 7.78 },
  { sigla: "PPS", numero: 23, nome: "Partido Popular Socialista", cor: "#e2007a", logo: "cidadania.png", virou: "CIDADANIA", comoVirou: "mudou o nome para Cidadania em 2019", nota: 4.92, doutrina: "socialista" },
  { sigla: "SD", numero: 77, nome: "Solidariedade", cor: "#f26522", logo: "solidariedade.png", virou: "SOLIDARIEDADE", comoVirou: "passou a usar a sigla Solidariedade", nota: 6.5 },
  { sigla: "PTN", numero: 19, nome: "Partido Trabalhista Nacional", cor: "#1aa36a", logo: "pode.png", virou: "PODE", comoVirou: "virou Podemos em 2017", nota: 7.24, notaComo: "Podemos", doutrina: "trabalhista" },
  { sigla: "PSDC", numero: 27, nome: "Partido Social Democrata Cristão", cor: "#1d3f94", logo: "dc.png", virou: "DC", comoVirou: "virou Democracia Cristã em 2017", nota: 8.11, notaComo: "DC", doutrina: "cristã" },
  { sigla: "PT do B", numero: 70, nome: "Partido Trabalhista do Brasil", cor: "#f08a1c", logo: "avante.png", virou: "AVANTE", comoVirou: "virou Avante em 2017", nota: 6.32, notaComo: "Avante", doutrina: "trabalhista" },
  { sigla: "PTC", numero: 36, nome: "Partido Trabalhista Cristão", cor: "#1d4fa3", logo: "agir.png", virou: "AGIR", comoVirou: "virou Agir em 2022", nota: 7.86, doutrina: "cristã" },
  { sigla: "PMN", numero: 33, nome: "Partido da Mobilização Nacional", cor: "#d32f2f", logo: "mobiliza.png", virou: "MOBILIZA", comoVirou: "mudou o nome para Mobiliza", nota: 6.88 },
  { sigla: "PMB", numero: 35, nome: "Partido da Mulher Brasileira", cor: "#1e5aa8", logo: "democrata.png", virou: "DEMOCRATA", comoVirou: "mudou o nome para Democrata", nota: 6.9 },
  { sigla: "PATRIOTA", numero: 51, nome: "Patriota", cor: "#1b7a3e", logo: "patriota.png", virou: "PRD", comoVirou: "juntou-se ao PTB e formou o PRD em 2023", nota: 8.55 },
  { sigla: "PEN", numero: 51, nome: "Partido Ecológico Nacional", cor: "#1b7a3e", logo: "patriota.png", virou: "PATRIOTA", comoVirou: "mudou o nome para Patriota em 2018", nota: 8.55, notaComo: "Patriota", doutrina: "ecologista" },
  { sigla: "PTB", numero: 14, nome: "Partido Trabalhista Brasileiro", cor: "#1a1a1a", logo: "ptb.png", virou: "PRD", comoVirou: "juntou-se ao Patriota e formou o PRD em 2023", nota: 6.1, doutrina: "trabalhista" },
  { sigla: "DEM", numero: 25, nome: "Democratas", cor: "#0d6b3a", logo: "dem.png", virou: "UNIÃO", comoVirou: "juntou-se ao PSL e formou o União Brasil em 2022", nota: 8.57 },
  { sigla: "PSL", numero: 17, nome: "Partido Social Liberal", cor: "#1d3a8a", logo: "psl.png", virou: "UNIÃO", comoVirou: "juntou-se ao DEM e formou o União Brasil em 2022", nota: 8.11, doutrina: "liberal" },
  { sigla: "PHS", numero: 31, nome: "Partido Humanista da Solidariedade", cor: "#2c7a4b", logo: "phs.png", virou: "PODE", comoVirou: "foi incorporado ao Podemos em 2019", nota: 6.96 },
  { sigla: "PRP", numero: 44, nome: "Partido Republicano Progressista", cor: "#1d4f8f", virou: "PATRIOTA", comoVirou: "foi incorporado ao Patriota em 2019, hoje PRD", nota: 7.59 },
  { sigla: "PPL", numero: 54, nome: "Partido Pátria Livre", cor: "#b71c1c", logo: "ppl.png", virou: "PCdoB", comoVirou: "foi incorporado ao PCdoB em 2019", nota: 7.27 },
  { sigla: "PROS", numero: 90, nome: "Partido Republicano da Ordem Social", cor: "#f39200", logo: "pros.png", virou: "SOLIDARIEDADE", comoVirou: "foi incorporado ao Solidariedade em 2023", nota: 7.47 },
  { sigla: "PSC", numero: 20, nome: "Partido Social Cristão", cor: "#0f7a3d", logo: "psc.png", virou: "PODE", comoVirou: "foi incorporado ao Podemos em 2023", nota: 8.33, doutrina: "cristã" },
];

// A grafia muda de ano para ano no TSE ("PC do B", "PCDOB"; "SD", "SOLIDARIEDADE").
const APELIDOS: Record<string, string> = { "PC DO B": "PCdoB", PCDOB: "PCdoB", PODEMOS: "PODE", UNIAO: "UNIÃO", "UNIÃO BRASIL": "UNIÃO", MISSAO: "MISSÃO", PATRI: "PATRIOTA" };

const POR_SIGLA = new Map(P.map((p) => [p.sigla.toUpperCase(), p]));

export function partido(sigla: string | null | undefined): Partido | null {
  if (!sigla) return null;
  const s = sigla.trim().toUpperCase();
  return POR_SIGLA.get((APELIDOS[s] ?? s).toUpperCase()) ?? null;
}

/** Endereço da página do partido: "REPUBLICANOS" → "republicanos", "PT do B" → "pt-do-b". */
export function slugPartido(p: Partido) {
  return p.sigla.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, "-");
}

export function partidoPorSlug(slug: string) {
  return P.find((p) => slugPartido(p) === slug) ?? null;
}

/** Os partidos em atividade (os que não viraram outro). */
export function partidosAtivos() {
  return P.filter((p) => !p.virou);
}

/** Os que deixaram de existir com esse nome. */
export function partidosExtintos() {
  return P.filter((p) => p.virou);
}

const trocouSoONome = (x: Partido) => !!x.virou && !/juntou-se|incorporado/.test(x.comoVirou ?? "");

/**
 * As siglas que são o MESMO partido (só troca de nome), do mais antigo ao atual:
 * Republicanos → ["PRB", "REPUBLICANOS"]. Fusão e incorporação não entram.
 */
export function mesmoPartido(p: Partido): string[] {
  const antes = P.filter((x) => x.virou === p.sigla && trocouSoONome(x)).flatMap((x) => mesmoPartido(x));
  return [...antes, p.sigla];
}

/** De onde o partido veio: trocas de nome, fusões e incorporações que deram nele. */
export function origensDe(p: Partido): Partido[] {
  return P.filter((x) => x.virou === p.sigla);
}

/** Como mostrar a sigla: "REPUBLICANOS" vira "Republicanos"; "PSDB" fica. */
export function rotuloPartido(p: Partido) {
  if (p.sigla.length <= 6 || p.sigla !== p.sigla.toUpperCase()) return p.sigla;
  return p.sigla.charAt(0) + p.sigla.slice(1).toLowerCase();
}

/** Os partidos que se juntaram para formar este (União: DEM e PSL), com nota própria. */
export function formadoPor(p: Partido): Partido[] {
  return P.filter((x) => x.virou === p.sigla && x.nota !== undefined && !x.notaComo && /juntou-se/.test(x.comoVirou ?? ""));
}

/** O partido de hoje, seguindo trocas de nome e fusões até o fim. */
export function partidoDeHoje(p: Partido): Partido {
  let atual = p;
  for (let i = 0; i < 5 && atual.virou; i++) atual = partido(atual.virou) ?? atual;
  return atual;
}

// ── Estatuto ───────────────────────────────────────────────────────────────
// A página de cada partido no portal do TSE: lá ficam todas as versões do
// estatuto em PDF, com a data em que o TSE aprovou cada uma. Linkamos a
// página, não o PDF: a cada mudança aprovada sai um arquivo novo e o link
// direto envelheceria. O TSE recusa leitura automática (403), então os
// endereços vêm da busca e foram conferidos um a um em 15/12/2026. Partido
// sem endereço aqui cai na lista geral do TSE.

const TSE = "https://www.tse.jus.br/partidos/partidos-registrados-no-tse/";
const PAGINA_TSE: Record<string, string> = {
  PT: "partido-dos-trabalhadores",
  PL: "partido-da-republica",
  "UNIÃO": "uniao-brasil",
  PP: "partido-progressista",
  MDB: "movimento-democratico-brasileiro",
  PSD: "partido-social-democratico",
  REPUBLICANOS: "republicanos",
  PSDB: "partido-da-social-democracia-brasileira",
  PDT: "https://www.tse.jus.br/partidos/partidos-politicos/partidos-registrados-no-tse/partido-democratico-trabalhista",
  PSB: "partido-socialista-brasileiro",
  PSOL: "https://www.tse.jus.br/partidos/partidos-politicos/partidos-registrados-no-tse/partido-socialismo-e-liberdade",
  PODE: "partido-trabalhista-nacional",
  AVANTE: "https://www.tse.jus.br/partidos/partidos-politicos/partidos-registrados-no-tse/partido-trabalhista-do-brasil",
  SOLIDARIEDADE: "solidariedade",
  CIDADANIA: "cidadania",
  PV: "https://www.tse.jus.br/partidos/partidos-politicos/partidos-registrados-no-tse/partido-verde",
  REDE: "rede",
  PRD: "partido-renovacao-democratica-prd",
  PRTB: "partido-renovador-trabalhista-brasileiro",
  DC: "partido-social-democrata-cristao",
  MOBILIZA: "partido-da-mobilizacao-nacional",
  DEMOCRATA: "democrata",
  PCB: "partido-comunista-brasileiro",
  PSTU: "partido-socialista-dos-trabalhadores-unificado",
  PCO: "partido-da-causa-operaria",
  UP: "unidade-popular",
  "MISSÃO": "partido-missao",
};

export const LISTA_PARTIDOS_TSE = "https://www.tse.jus.br/partidos/partidos-registrados-no-tse";

/** Onde ler o estatuto. `proprio` = página do partido; senão, a lista geral do TSE. */
export function estatutoDe(p: Partido): { url: string; proprio: boolean } {
  const atual = partidoDeHoje(p);
  const pagina = PAGINA_TSE[atual.sigla];
  return pagina ? { url: pagina.startsWith("http") ? pagina : TSE + pagina, proprio: true } : { url: LISTA_PARTIDOS_TSE, proprio: false };
}

// Federações registradas no TSE para 2026: partidos que se uniram por pelo
// menos quatro anos e funcionam como um só na eleição e no Congresso. A
// federação tem estatuto próprio, que vale junto com o de cada partido.
export const FEDERACOES: { nome: string; siglas: string[] }[] = [
  { nome: "Federação Brasil da Esperança", siglas: ["PT", "PCdoB", "PV"] },
  { nome: "Federação PSOL Rede", siglas: ["PSOL", "REDE"] },
  { nome: "Federação PSDB Cidadania", siglas: ["PSDB", "CIDADANIA"] },
  { nome: "Federação Renovação Solidária", siglas: ["PRD", "SOLIDARIEDADE", "AVANTE"] },
  { nome: "Federação União Progressista", siglas: ["UNIÃO", "PP"] },
];

export function federacaoDe(p: Partido) {
  return FEDERACOES.find((f) => f.siglas.includes(p.sigla)) ?? null;
}

// ── Esquerda e direita (faixas do artigo) ──────────────────────────────────

export const FAIXAS = [
  { ate: 1.5, rotulo: "extrema-esquerda", cor: "#b4232a" },
  { ate: 3, rotulo: "esquerda", cor: "#e0565b" },
  { ate: 4.49, rotulo: "centro-esquerda", cor: "#f2a3a0" },
  { ate: 5.5, rotulo: "centro", cor: "#c9c4bb" },
  { ate: 7, rotulo: "centro-direita", cor: "#9fb8de" },
  { ate: 8.5, rotulo: "direita", cor: "#4f7cc2" },
  { ate: 10, rotulo: "extrema-direita", cor: "#1f3f86" },
] as const;

export function faixaDe(nota: number) {
  return FAIXAS.find((f) => nota <= f.ate) ?? FAIXAS[FAIXAS.length - 1];
}

export const FONTE_IDEOLOGIA = {
  curta: "Bolognesi, Ribeiro e Codato (2023), pesquisa com 519 cientistas políticos em 2018",
  url: "https://doi.org/10.1590/dados.2023.66.2.303",
};

// ── Os partidos de uma pessoa, na ordem do tempo ───────────────────────────

export type Passagem = { partido: Partido | null; sigla: string; de: number; ate: number };

/** Agrupa candidaturas seguidas no mesmo partido: PMDB 2016 → PSL 2018 → Republicanos 2022–2026. */
export function passagens(candidaturas: { ano: number; partido: string }[]): Passagem[] {
  const ordem = [...candidaturas].sort((a, b) => a.ano - b.ano);
  const saida: Passagem[] = [];
  for (const c of ordem) {
    const p = partido(c.partido);
    const chave = p ? p.sigla : c.partido.toUpperCase();
    const ultima = saida[saida.length - 1];
    if (ultima && (ultima.partido?.sigla ?? ultima.sigla.toUpperCase()) === chave) ultima.ate = c.ano;
    else saida.push({ partido: p, sigla: p?.sigla ?? c.partido, de: c.ano, ate: c.ano });
  }
  return saida;
}
