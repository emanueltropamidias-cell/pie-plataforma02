import { codificarId, partidosBrasilArquivo, type PartidosBrasilArquivo } from "./eleicao-arquivos";
import { mesmoPartido, partido, partidoDeHoje, type Partido } from "./partidos";

// A aba Partidos: o que cada partido elegeu de 2010 a 2026, onde, e quem
// chegou e saiu. Tudo do registro de candidatura do TSE (consulta_cand), só
// eleição ordinária; uma pessoa conta uma vez.
//
// Partido que só trocou de nome soma a história do nome antigo (Republicanos
// inclui o PRB). Fusão não soma: o União Brasil começa em 2022, e o DEM e o PSL
// aparecem como origem.

export const CARGOS_GERAIS = ["PRESIDENTE", "GOVERNADOR", "SENADOR", "DEPUTADO FEDERAL", "DEPUTADO ESTADUAL"] as const;
export const CARGOS_MUNICIPAIS = ["PREFEITO", "VEREADOR"] as const;
export const ULTIMA_GERAL = 2026;
export const ULTIMA_MUNICIPAL = 2024;

type Arquivo = PartidosBrasilArquivo;

function somar(arq: Arquivo, siglas: string[]) {
  const anos: Record<number, { c: number; e: Record<string, number> }> = {};
  const ufs: Record<number, Record<string, number>> = {};
  for (const sg of siglas) {
    const p = arq.partidos[sg];
    if (!p) continue;
    for (const [ano, a] of Object.entries(p.anos)) {
      const x = (anos[Number(ano)] ??= { c: 0, e: {} });
      x.c += a.c;
      for (const [cargo, n] of Object.entries(a.e)) x.e[cargo] = (x.e[cargo] ?? 0) + n;
    }
    for (const [ano, porUf] of Object.entries(p.ufs)) {
      const x = (ufs[Number(ano)] ??= {});
      for (const [uf, n] of Object.entries(porUf)) x[uf] = (x[uf] ?? 0) + n;
    }
  }
  return { anos, ufs };
}

// O DF elege deputado distrital, não estadual: na conta, é a mesma cadeira.
const eleitosNo = (a: { e: Record<string, number> } | undefined, cargo: string) =>
  (a?.e[cargo] ?? 0) + (cargo === "DEPUTADO ESTADUAL" ? a?.e["DEPUTADO DISTRITAL"] ?? 0 : 0);

export type ResumoPartido = {
  p: Partido;
  eleitosGerais: Record<string, number>;
  eleitosMunicipais: Record<string, number>;
  candidatos: { geral: number; municipal: number };
};

function resumo(arq: Arquivo, p: Partido): ResumoPartido {
  const { anos } = somar(arq, mesmoPartido(p));
  return {
    p,
    eleitosGerais: Object.fromEntries(CARGOS_GERAIS.map((c) => [c, eleitosNo(anos[ULTIMA_GERAL], c)])),
    eleitosMunicipais: Object.fromEntries(CARGOS_MUNICIPAIS.map((c) => [c, eleitosNo(anos[ULTIMA_MUNICIPAL], c)])),
    candidatos: { geral: anos[ULTIMA_GERAL]?.c ?? 0, municipal: anos[ULTIMA_MUNICIPAL]?.c ?? 0 },
  };
}

export async function resumoDosPartidos(lista: Partido[]) {
  const arq = await partidosBrasilArquivo();
  if (!arq) return null;
  return lista.map((p) => resumo(arq, p));
}

export type Troca = { partido: Partido | null; sigla: string; pessoas: number };

export async function detalheDoPartido(p: Partido) {
  const arq = await partidosBrasilArquivo();
  if (!arq) return null;
  const siglas = mesmoPartido(p);
  const { anos, ufs } = somar(arq, siglas);

  // Série por eleição: geral (deputado federal) e municipal (prefeito).
  const serie = arq.anos.map((ano) => ({
    ano,
    candidatos: anos[ano]?.c ?? 0,
    eleitos: Object.fromEntries([...CARGOS_GERAIS, ...CARGOS_MUNICIPAIS].map((c) => [c, eleitosNo(anos[ano], c)])),
  }));

  // Quem trocou de partido nas eleições de 2022 a 2026. Troca de nome e fusão
  // não contam: quem era do PSL e virou União não escolheu mudar.
  const nossas = new Set(siglas.map((s) => s.toUpperCase()));
  const daqui = (sg: string) => nossas.has(sg.toUpperCase());
  const naoFoiEscolha = (de: string, para: string) => {
    const a = partido(de);
    const b = partido(para);
    return !!a && !!b && (partidoDeHoje(a).sigla === partidoDeHoje(b).sigla);
  };
  const chegou = new Map<string, number>();
  const saiu = new Map<string, number>();
  for (const [de, para, ano, n] of arq.trocas) {
    if (ano < 2022 || naoFoiEscolha(de, para)) continue;
    if (daqui(para) && !daqui(de)) chegou.set(de, (chegou.get(de) ?? 0) + n);
    if (daqui(de) && !daqui(para)) saiu.set(para, (saiu.get(para) ?? 0) + n);
  }
  const ordenar = (m: Map<string, number>): Troca[] =>
    [...m].sort((a, b) => b[1] - a[1]).map(([sigla, pessoas]) => ({ partido: partido(sigla), sigla, pessoas }));

  // Os eleitos de 2026 para cargo federal e governo, com o endereço do perfil.
  const destaque = siglas
    .flatMap((sg) => arq.partidos[sg]?.destaque ?? [])
    .map(([ufArquivo, chave, cargo, nome, uf]) => ({ id: codificarId(ULTIMA_GERAL, ufArquivo, chave), cargo, nome, uf }));

  return {
    serie,
    ufsGeral: ufs[ULTIMA_GERAL] ?? {},
    ufsMunicipal: ufs[ULTIMA_MUNICIPAL] ?? {},
    chegou: ordenar(chegou),
    saiu: ordenar(saiu),
    destaque,
    atual: resumo(arq, p),
  };
}
