// A rampa de cor do voto: a MESMA em todos os mapas (estado, país, bairros,
// locais), para a cor querer dizer a mesma coisa em qualquer tela.
//
// Lima → petróleo, aprovada em 10/12/2026 numa prévia com o mapa real de BH.
// A anterior (petróleo clareado em direção ao branco) parava num tom lavado e
// tinha pouca distância entre as faixas: no celular não se distinguia nada.
// Esta varia a claridade de ponta a ponta — do lima quase branco ao petróleo
// cheio — e o matiz acompanha, o que separa as faixas também para quem enxerga
// cor de forma diferente. Continua dentro da marca: o lima é o realce e o
// petróleo, a cor da identidade.
export const RAMPA_VOTOS = ["#eef6b4", "#b4de8c", "#5bbb87", "#14857a", "#003f40"];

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
