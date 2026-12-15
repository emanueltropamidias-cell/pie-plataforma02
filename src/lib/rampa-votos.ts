// A rampa de cor do voto: a MESMA em todos os mapas (estado, país, bairros,
// locais), para a cor querer dizer a mesma coisa em qualquer tela.
//
// Ardósia (azul acinzentado), escolhida pelo Emanuel em 15/12/2026 entre oito
// opções numa prévia com os mapas reais de MG e BH. Substituiu o lima → petróleo,
// de que ele não gostou. Vai do quase branco ao azul-marinho, com claridade
// bem espaçada entre as faixas (o que se lê no celular), e não se confunde com
// as outras duas escalas da plataforma: âmbar (Oportunidades) e tijolo/verde
// (ganho e perda na Evolução). O realce lima da marca contrasta bem com ela.
export const RAMPA_VOTOS = ["#dfe7ef", "#aac0d6", "#7192b4", "#41658c", "#1d3550"];

/**
 * Bairro sem voto. Nas malhas das capitais (bairro pela coordenada do local)
 * quer dizer "sem local de votação"; em Salvador (bairro pelo nome do TSE),
 * "não consta". Nunca é zero voto: quem mora ali vota no vizinho. Por isso vai
 * listrado na tela, e não num tom que pareça a primeira faixa.
 */
export const SEM_VOTO = "#f4f2ed";
export const SEM_VOTO_LISTRA = "#d6d1c7";
/** O listrado em CSS, para a legenda. */
export const SEM_VOTO_CSS = `repeating-linear-gradient(45deg, ${SEM_VOTO_LISTRA} 0 1.5px, ${SEM_VOTO} 1.5px 5px)`;

export type Faixa = { ate: number; cor: string; rotulo: string };

/** Arredonda para um número "de legenda" com dois algarismos significativos. */
function redondo(n: number) {
  const p = 10 ** Math.floor(Math.log10(Math.max(n, 1)));
  const m = n / p;
  return Math.max(1, Math.round((m < 2 ? Math.round(m * 10) / 10 : Math.round(m * 2) / 2) * p));
}

/**
 * Faixas por quintil dos valores com voto: cada faixa fica com mais ou menos a
 * mesma quantidade de bairros, e o mapa usa a escala inteira em vez de pintar
 * quase tudo na primeira cor. A legenda diz os cortes.
 */
export function faixasPara(valores: number[]): Faixa[] {
  const v = valores.filter((x) => x > 0).sort((a, b) => a - b);
  if (!v.length) return [];
  const q = [0.2, 0.4, 0.6, 0.8].map((f) => redondo(v[Math.floor(f * (v.length - 1))]));
  const cortes = [...new Set(q)].filter((c) => c < v[v.length - 1]);
  const n = (x: number) => x.toLocaleString("pt-BR");
  const cores = RAMPA_VOTOS.slice(RAMPA_VOTOS.length - cortes.length - 1);
  return cores.map((cor, i) => ({
    ate: i < cortes.length ? cortes[i] : Infinity,
    cor,
    rotulo:
      cortes.length === 0
        ? "com voto"
        : i === 0
          ? `até ${n(cortes[0])}`
          : i === cortes.length
            ? `acima de ${n(cortes[i - 1])}`
            : `${n(cortes[i - 1] + 1)} a ${n(cortes[i])}`,
  }));
}

/** A cor de um número de votos. Sem voto é o fundo de "sem voto". */
export function corDoVoto(votos: number, faixas: Faixa[]) {
  if (votos <= 0 || !faixas.length) return SEM_VOTO;
  return (faixas.find((f) => votos <= f.ate) ?? faixas[faixas.length - 1]).cor;
}

// ── Ganho e perda (aba Evolução) ─────────────────────────────────────────
// Divergente: duas cores e um neutro no meio. Vermelho-tijolo para perda,
// verde-petróleo para ganho — não vermelho × verde puro, que some para quem
// não distingue as duas. Três tons de cada lado, por tercil do tamanho da
// variação, e o neutro para quem ficou igual.
export const PERDA = ["#f6cdbd", "#e07a5f", "#a8322a"];
export const GANHO = ["#c6e6dd", "#5aa897", "#11665a"];
export const NEUTRO = "#e7e3dc";

// ── Votos em jogo (aba Oportunidades) ───────────────────────────────────
// Âmbar, para não se confundir com a rampa de votos nem com ganho/perda: aqui
// a cor diz quanto voto falta, não quanto voto há. Quem já passou da meta fica
// num verde-acinzentado claro, fora da escala.
export const RAMPA_POTENCIAL = ["#fdecc8", "#f8c77a", "#ee9b3b", "#c9661b", "#86390f"];
export const ACIMA_DA_META = "#d5e6df";

/** Faixas por quintil dos votos em jogo, na rampa âmbar. */
export function faixasPotencial(valores: number[]): Faixa[] {
  return faixasPara(valores).map((f, i, xs) => ({ ...f, cor: RAMPA_POTENCIAL[RAMPA_POTENCIAL.length - xs.length + i] }));
}

/** Cortes de tamanho da variação (|Δ|): o 1º e o 2º tercil dos que mudaram. */
export function cortesDelta(valores: number[]): [number, number] {
  const v = valores.map(Math.abs).filter((x) => x > 0).sort((a, b) => a - b);
  if (!v.length) return [0, 0];
  return [v[Math.floor((v.length - 1) / 3)], v[Math.floor(((v.length - 1) * 2) / 3)]];
}

/** Cor de uma variação, dados os cortes de cortesDelta. */
export function corDelta(d: number, [t1, t2]: [number, number]) {
  if (!d) return NEUTRO;
  const a = Math.abs(d);
  const i = a <= t1 ? 0 : a <= t2 ? 1 : 2;
  return d > 0 ? GANHO[i] : PERDA[i];
}

/** Legenda da escala de variação, com os cortes já formatados. */
export function legendaDelta([t1, t2]: [number, number], f: (n: number) => string) {
  return [
    { cor: PERDA[2], rotulo: `perdeu mais de ${f(t2)}` },
    { cor: PERDA[0], rotulo: `perdeu até ${f(t1)}` },
    { cor: NEUTRO, rotulo: "igual" },
    { cor: GANHO[0], rotulo: `ganhou até ${f(t1)}` },
    { cor: GANHO[2], rotulo: `ganhou mais de ${f(t2)}` },
  ];
}

// ── Perfil do eleitorado (aba Eleitorado) ───────────────────────────────
// Violeta: aqui a cor diz QUEM vota (quanto do eleitorado é jovem, mulher…),
// não quanto voto o candidato tem — por isso nenhuma das outras três escalas.
export const RAMPA_PERFIL = ["#ece6f3", "#cbbbe0", "#a088c6", "#7258a3", "#45306e"];
