import UFS from "./ufs.json";
import { resultadoDe } from "./eleicao";

// "Quem é": um texto corrido sobre o candidato, montado SÓ com fatos do TSE —
// a ficha de registro e as candidaturas de 2022, 2024 e 2026. Nada inventado,
// nada de fora: se o dado não existe, a frase não sai. Por isso não há
// "história de vida" além do que o registro diz; a tela avisa a fonte.

type Candidatura = {
  ano: number;
  turno: number;
  cargo: string;
  uf: string;
  nm_ue?: string | null;
  partido_sigla: string;
  total_votos: number;
  situacao: string;
  segundo_turno?: { situacao: string } | null;
};

type Ficha = { genero: string; nascimento: string; instrucao: string; ocupacao: string; ufNascimento?: string | null } | null;

const MUNICIPAIS = new Set(["VEREADOR", "PREFEITO", "VICE-PREFEITO"]);

// Preposição de cada estado: "na Bahia", "no Acre", "em Minas Gerais".
const PREPOSICAO: Record<string, "no" | "na" | "em"> = {
  AC: "no", AL: "em", AM: "no", AP: "no", BA: "na", CE: "no", DF: "no", ES: "no", GO: "em",
  MA: "no", MG: "em", MS: "em", MT: "em", PA: "no", PB: "na", PE: "em", PI: "no", PR: "no",
  RJ: "no", RN: "no", RO: "em", RR: "em", RS: "no", SC: "em", SE: "em", SP: "em", TO: "no",
};
const NOME_UF: Record<string, string> = Object.fromEntries((UFS as { uf: string; nome: string }[]).map((u) => [u.uf, u.nome]));
NOME_UF.DF = "Distrito Federal";

export function noEstado(uf: string) {
  if (uf === "BR") return "no Brasil";
  const nome = NOME_UF[uf];
  return nome ? `${PREPOSICAO[uf] ?? "em"} ${nome}` : uf;
}

// Nomes como o TSE grava: espaço duplo ("FELIX  MENDONÇA"), ponto duplo
// ("DR.. FULANA"), vírgula sobrando no fim.
const limparNome = (s: string) => s.replace(/\s+/g, " ").replace(/\.{2,}/g, ".").replace(/[\s,;]+$/, "").trim();

const nomeProprio = (s: string) =>
  limparNome(s)
    .toLowerCase()
    .split(" ")
    .map((p, i) => (i > 0 && /^(de|da|do|das|dos|del|e|d')$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");

/** "DEPUTADO FEDERAL" → "deputada federal" para ela. */
export function cargoNoGenero(cargo: string, feminino: boolean) {
  const c = cargo.toLowerCase();
  if (!feminino) return c;
  return c
    .replace(/^deputado/, "deputada")
    .replace(/^vice-prefeito/, "vice-prefeita")
    .replace(/^prefeito/, "prefeita")
    .replace(/^vereador/, "vereadora")
    .replace(/^governador/, "governadora")
    .replace(/^vice-governador/, "vice-governadora")
    .replace(/^senador/, "senadora");
}

/** "EMPRESÁRIA/EMPRESÁRIO" → "empresária" para ela, "empresário" para ele. */
export function ocupacaoNoGenero(ocupacao: string, feminino: boolean) {
  const o = ocupacao.toLowerCase().trim();
  const m = /^(.*?)([^\s/]+)\/([^\s/]+)(.*)$/.exec(o);
  if (!m) return o;
  return `${m[1]}${feminino ? m[2] : m[3]}${m[4]}`;
}

function onde(c: Candidatura) {
  if (MUNICIPAIS.has(c.cargo) && c.nm_ue) return `em ${nomeProprio(c.nm_ue)} (${c.uf})`;
  return noEstado(c.uf);
}

function resultado(c: Candidatura, feminino: boolean) {
  const final = c.segundo_turno ? resultadoDe(c.segundo_turno.situacao) : resultadoDe(c.situacao);
  const a = feminino ? "a" : "o";
  if (final.tom === "eleito") return c.segundo_turno ? `foi eleit${a} no 2º turno` : `foi eleit${a}`;
  if (c.segundo_turno) return "perdeu no 2º turno";
  if (final.tom === "suplente") return "ficou como suplente";
  if (final.tom === "nao") return `não foi eleit${a}`;
  return final.rotulo.toLowerCase();
}

const fmt = (n: number) => n.toLocaleString("pt-BR");

function idadeEm(nascimento: string, ano: number) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(nascimento || "");
  if (!m) return null;
  const idade = ano - Number(m[3]);
  // Data de nascimento errada no registro (achada uma com 1051 anos): não mostra.
  return idade >= 16 && idade <= 110 ? idade : null;
}

/** Os parágrafos do "Quem é", do mais recente para trás. */
export function historiaDe(atual: Candidatura & { nome_urna: string; nome_completo: string }, ficha: Ficha, trajetoria: Candidatura[]) {
  const feminino = ficha?.genero === "FEMININO";
  const a = feminino ? "a" : "o";
  const paragrafos: string[] = [];

  // Quem é: nome, idade, de onde, o que faz.
  const nome = nomeProprio(atual.nome_completo);
  const urna = nomeProprio(atual.nome_urna);
  const partes: string[] = [];
  partes.push(nome === urna ? `${nome}` : `${nome}, ${urna} na urna,`);
  const anoHoje = new Date().getFullYear();
  const idade = ficha ? idadeEm(ficha.nascimento, anoHoje) : null;
  const nasceu = ficha?.ufNascimento && NOME_UF[ficha.ufNascimento] ? `nasceu ${noEstado(ficha.ufNascimento)}` : null;
  if (idade && nasceu) partes.push(`tem ${idade} anos e ${nasceu}.`);
  else if (idade) partes.push(`tem ${idade} anos.`);
  else if (nasceu) partes.push(`${nasceu}.`);
  else partes[0] = partes[0].replace(/,$/, "") + ".";
  if (ficha) {
    const ocup = ocupacaoNoGenero(ficha.ocupacao, feminino);
    const instr = ficha.instrucao.toLowerCase();
    const temOcupacao = ocup && ocup !== "outros";
    if (temOcupacao) partes.push(`Declarou ao TSE a ocupação de ${ocup}, com ${instr}.`);
    else partes.push(`Declarou ao TSE ${instr} como escolaridade.`);
  }
  paragrafos.push(partes.join(" "));

  // As candidaturas: uma frase por eleição, a mais recente primeiro.
  const primeiras = trajetoria.filter((t) => t.turno === 1).sort((x, y) => y.ano - x.ano);
  const lista = primeiras.length ? primeiras : [atual];
  const frases = lista.map((t, i) => {
    const cargo = cargoNoGenero(t.cargo, feminino);
    const inicio = i === 0 ? `Em ${t.ano}, concorreu a` : `Em ${t.ano}, tinha concorrido a`;
    return `${inicio} ${cargo} ${onde(t)}, pelo ${t.partido_sigla}, e teve ${fmt(t.total_votos)} votos: ${resultado(t, feminino)}.`;
  });
  paragrafos.push(frases.join(" "));

  const eleicoes = lista.length;
  const vitorias = lista.filter((t) => resultadoDe(t.segundo_turno?.situacao ?? t.situacao).tom === "eleito").length;
  if (eleicoes > 1)
    paragrafos.push(
      `Entre 2022 e 2026, ${eleicoes} candidaturas${vitorias ? `, ${vitorias} ${vitorias === 1 ? "vitória" : "vitórias"}` : ", nenhuma vitória ainda"}. Candidaturas anteriores a 2022 ainda não estão na plataforma.`,
    );
  else paragrafos.push(`É a única candidatura del${a === "a" ? "a" : "e"} entre 2022 e 2026 que está na plataforma.`);

  return paragrafos;
}
