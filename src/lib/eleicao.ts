// Regras comuns da camada eleitoral: normalização de nome, onde a candidatura
// foi disputada, como ler o resultado do TSE e foto de urna.
//
// Regra da casa: nada aqui estima. Se o dado não foi importado, a resposta é
// "não temos", não uma proporção inventada.

export function chave(s: string) {
  return (s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// ── FOTO DE URNA ────────────────────────────────────────────────────────────
//
// Um lugar só decide qual foto o candidato mostra: a OFICIAL do TSE daquela
// eleição, para todos.

type CandidatoComFoto = {
  ano: number;
  uf: string;
  numero: number;
  sq_candidato?: string | null;
  foto_url: string | null;
};

export function fotoDoCandidato(c: CandidatoComFoto): string | null {
  // A API já devolve o endereço certo: o Storage (Bahia) ou a foto direto do
  // TSE (src/lib/eleicao-arquivos.ts). Esta função mandava tudo que não fosse
  // Storage para /api/eleicao/foto — que roda no servidor, e o TSE bloqueia
  // servidor sempre. Por isso o card principal mostrava o boneco cinza enquanto
  // a lista, que usava o endereço direto, mostrava a foto.
  return c.foto_url ?? null;
}

const CARGOS_MUNICIPAIS = new Set(["PREFEITO", "VICE-PREFEITO", "VEREADOR"]);

/** Onde a candidatura foi disputada: a cidade no cargo municipal, a UF no resto. */
export function ondeDisputa(c: { cargo: string; uf: string; nm_ue?: string | null }) {
  return CARGOS_MUNICIPAIS.has(c.cargo) && c.nm_ue ? `${c.nm_ue} · ${c.uf}` : c.uf;
}

export type TomResultado = "eleito" | "segundo" | "suplente" | "nao" | "anulado" | "outro";

/**
 * O resultado da candidatura, como o TSE totalizou (DS_SIT_TOT_TURNO).
 *
 * O selo do painel mostrava a situação com um ponto verde piscando para
 * qualquer valor — "NÃO ELEITO" e "#NULO" (candidatura sem voto válido, em
 * geral indeferida) pareciam tão bem quanto "ELEITO".
 */
export function resultadoDe(situacao: string | null | undefined): { rotulo: string; tom: TomResultado } {
  const s = (situacao ?? "").toUpperCase().trim();
  if (s === "ELEITO POR QP") return { rotulo: "Eleito por quociente", tom: "eleito" };
  // "MÉDIA" é como o TSE grafava "eleito por média" em 2010 e 2012.
  if (s === "ELEITO POR MÉDIA" || s === "MÉDIA") return { rotulo: "Eleito por média", tom: "eleito" };
  if (s === "ELEITO") return { rotulo: "Eleito", tom: "eleito" };
  if (s === "2º TURNO") return { rotulo: "Foi ao 2º turno", tom: "segundo" };
  if (s === "SUPLENTE") return { rotulo: "Suplente", tom: "suplente" };
  if (s === "NÃO ELEITO") return { rotulo: "Não eleito", tom: "nao" };
  if (s === "APURAÇÃO PENDENTE") return { rotulo: "Votação ausente nos dados do TSE", tom: "outro" };
  if (!s || s === "#NULO" || s === "#NULO#" || s === "#NE") return { rotulo: "Sem resultado (candidatura sem voto válido)", tom: "anulado" };
  return { rotulo: s.charAt(0) + s.slice(1).toLowerCase(), tom: "outro" };
}

export const CLASSE_RESULTADO: Record<TomResultado, string> = {
  eleito: "border-emerald-200/60 bg-emerald-50 text-emerald-700",
  segundo: "border-blue-200/60 bg-blue-50 text-blue-700",
  suplente: "border-amber-200/60 bg-amber-50 text-amber-700",
  nao: "border-tinta-200 bg-tinta-100 text-tinta-600",
  anulado: "border-rose-200/60 bg-rose-50 text-rose-700",
  outro: "border-tinta-200 bg-tinta-100 text-tinta-600",
};

/** Cargo eleito pelo sistema proporcional (quociente eleitoral). */
export const CARGOS_PROPORCIONAIS = new Set(["DEPUTADO FEDERAL", "DEPUTADO ESTADUAL", "DEPUTADO DISTRITAL", "VEREADOR"]);
