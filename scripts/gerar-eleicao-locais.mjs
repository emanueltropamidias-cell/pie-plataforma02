// Votos de cada candidato em cada LOCAL de votação, de todas as cidades de um
// estado, em arquivos para o R2 (10/12/2026).
//
//   node scripts/gerar-eleicao-locais.mjs --ano=2024 --uf=BA
//   node scripts/subir-eleicao-arquivos.mjs --ano=2024 --apenas="locais/BA" --confirmo
//
// Antes só Salvador tinha local e bairro, no banco (importar-tse-locais.mjs).
// Agora vale para o Brasil inteiro, em arquivo, como o resto dos votos:
//
//   <ano>/locais/<UF>/<CD_MUNICIPIO>.json
//     m  nome da cidade
//     l  locais: [zona, nº do local, nome, bairro, endereço, lat, lon, eleitores]
//     c  { chave do candidato (SQ*10+turno): [índice do local, votos, …] }
//   <ano>/locais/<UF>/indice.json   { NOME DA CIDADE: CD_MUNICIPIO }
//
// Fontes do TSE (dados abertos, cdn.tse.jus.br/estatistica/sead/odsele):
//   votacao_secao_<ano>_<UF>          voto de cada candidato em cada seção
//   eleitorado_local_votacao_<ano>    endereço, bairro, coordenadas e eleitores
//
// A CONFERÊNCIA: a soma dos locais de cada candidato em cada cidade é comparada
// com o arquivo de votos por município já publicado (c/ e m/). Diferença sai no
// fim do log, não some.

import { fileURLToPath } from "node:url";
import { mkdirSync, writeFileSync, existsSync, readFileSync } from "node:fs";
import { execSync } from "node:child_process";
import { resolve, dirname } from "node:path";
import { garantirArquivo, streamCsvDoZip } from "./tse-csv.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = resolve(RAIZ, ".cache/tse");
mkdirSync(CACHE, { recursive: true });

const args = process.argv.slice(2);
const arg = (n, p) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3).trim() ?? p;
const ano = parseInt(arg("ano", "2024"), 10);
const uf = arg("uf", "BA").toUpperCase();
const SAIDA = resolve(RAIZ, ".cache/eleicao-arquivos", String(ano), "locais", uf);
mkdirSync(SAIDA, { recursive: true });

const BASE = "https://cdn.tse.jus.br/estatistica/sead/odsele";
const zipSecao = garantirArquivo(CACHE, `votacao_secao_${ano}_${uf}.zip`, `${BASE}/votacao_secao/votacao_secao_${ano}_${uf}.zip`);
const zipLocais = garantirArquivo(CACHE, `eleitorado_local_votacao_${ano}.zip`, `${BASE}/eleitorado_locais_votacao/eleitorado_local_votacao_${ano}.zip`);

// ── 1. Os locais: endereço, bairro, coordenadas e eleitores ────────────────
// Uma linha por SEÇÃO e por turno: os eleitores somam as seções do 1º turno.
const locais = new Map(); // "cod_zona_nr" → registro
const dentro = execSync(`unzip -Z1 "${zipLocais}"`).toString().split("\n").map((s) => s.trim());
// Até 2024 um CSV para o país; em 2026 um por estado no mesmo zip.
const csvLocais = dentro.find((n) => n === `eleitorado_local_votacao_${ano}_${uf}.csv`) ?? `eleitorado_local_votacao_${ano}.csv`;
const coord = (s) => {
  const n = parseFloat(String(s).replace(",", "."));
  // O TSE grava -1 quando não tem a coordenada.
  return Number.isFinite(n) && n !== -1 && n !== 0 ? Math.round(n * 1e5) / 1e5 : null;
};
await streamCsvDoZip(zipLocais, csvLocais, (c, h) => {
  if (c[h.indexOf("SG_UF")] !== uf) return;
  const turno = parseInt(c[h.indexOf("NR_TURNO")], 10) || 1;
  const k = `${parseInt(c[h.indexOf("CD_MUNICIPIO")], 10)}_${parseInt(c[h.indexOf("NR_ZONA")], 10)}_${parseInt(c[h.indexOf("NR_LOCAL_VOTACAO")], 10)}`;
  let l = locais.get(k);
  if (!l) {
    l = {
      nome: c[h.indexOf("NM_LOCAL_VOTACAO")],
      bairro: c[h.indexOf("NM_BAIRRO")] || null,
      endereco: c[h.indexOf("DS_ENDERECO")] || null,
      lat: coord(c[h.indexOf("NR_LATITUDE")]),
      lon: coord(c[h.indexOf("NR_LONGITUDE")]),
      eleitores: 0,
    };
    locais.set(k, l);
  }
  if (turno === 1) l.eleitores += parseInt(c[h.indexOf("QT_ELEITOR_SECAO")], 10) || 0;
});
console.log(`${locais.size} locais de votação em ${uf} (${ano})`);

// ── 2. Os votos, cidade a cidade ───────────────────────────────────────────
// O arquivo NÃO vem agrupado por cidade (o 2º turno vem depois do 1º, de novo
// cidade a cidade): tudo fica em memória e é gravado no fim. Estado grande
// pede `node --max-old-space-size=8192`.
const indice = {};
const cidades = new Map();
const totais = new Map(); // "cod|chave" → votos, para a conferência
let semCadastro = 0;

function gravar(cid) {
  const c = {};
  for (const [chave, porLocal] of cid.votos) {
    const plano = [];
    for (const [i, v] of porLocal) plano.push(i, v);
    c[chave] = plano;
  }
  writeFileSync(resolve(SAIDA, `${cid.cod}.json`), JSON.stringify({ m: cid.nome, l: cid.lista, c }));
  indice[cid.nome] = cid.cod;
}

const linha = (c, h) => {
  const cod = c[h.indexOf("CD_MUNICIPIO")];
  let atual = cidades.get(cod);
  if (!atual) cidades.set(cod, (atual = { cod, nome: c[h.indexOf("NM_MUNICIPIO")], lista: [], pos: new Map(), votos: new Map() }));
  const sq = c[h.indexOf("SQ_CANDIDATO")];
  const votos = parseInt(c[h.indexOf("QT_VOTOS")], 10) || 0;
  // Branco, nulo e legenda vêm com sequencial -1.
  if (!sq || sq.startsWith("-") || votos <= 0) return;
  const turno = parseInt(c[h.indexOf("NR_TURNO")], 10) || 1;
  const zona = parseInt(c[h.indexOf("NR_ZONA")], 10);
  const nr = parseInt(c[h.indexOf("NR_LOCAL_VOTACAO")], 10);
  const kLocal = `${zona}_${nr}`;
  let i = atual.pos.get(kLocal);
  if (i === undefined) {
    // Código do município sem zero à esquerda: o cadastro de locais grava "02550"
    // e o arquivo de seções "2550" — sem isso o Norte inteiro ficava sem endereço.
    const l = locais.get(`${parseInt(cod, 10)}_${kLocal}`);
    if (!l) semCadastro++;
    i = atual.lista.length;
    atual.pos.set(kLocal, i);
    atual.lista.push([
      zona,
      nr,
      l?.nome ?? c[h.indexOf("NM_LOCAL_VOTACAO")],
      l?.bairro ?? null,
      l?.endereco ?? c[h.indexOf("DS_LOCAL_VOTACAO_ENDERECO")] ?? null,
      l?.lat ?? null,
      l?.lon ?? null,
      l?.eleitores ?? null,
    ]);
  }
  const chave = Number(sq) * 10 + turno;
  let porLocal = atual.votos.get(chave);
  if (!porLocal) atual.votos.set(chave, (porLocal = new Map()));
  porLocal.set(i, (porLocal.get(i) ?? 0) + votos);
  const kt = `${cod}|${chave}`;
  totais.set(kt, (totais.get(kt) ?? 0) + votos);
};
await streamCsvDoZip(zipSecao, `votacao_secao_${ano}_${uf}.csv`, linha);
// Presidente não está no arquivo do estado: o TSE publica o voto por seção
// dele num arquivo nacional (votacao_secao_<ano>_BR), com todos os estados.
if (ano % 4 === 2) {
  const zipBR = garantirArquivo(CACHE, `votacao_secao_${ano}_BR.zip`, `${BASE}/votacao_secao/votacao_secao_${ano}_BR.zip`);
  const csvBR = execSync(`unzip -Z1 "${zipBR}"`).toString().split("\n").map((n) => n.trim()).find((n) => n.endsWith(".csv"));
  await streamCsvDoZip(zipBR, csvBR, (c, h) => c[h.indexOf("SG_UF")] === uf && linha(c, h));
}
for (const cid of cidades.values()) gravar(cid);
writeFileSync(resolve(SAIDA, "indice.json"), JSON.stringify(indice));
console.log(`${Object.keys(indice).length} cidades gravadas em ${SAIDA}` + (semCadastro ? ` · ${semCadastro} locais sem cadastro de endereço` : ""));

// ── 3. Conferência contra os votos por cidade já publicados ────────────────
// Candidato não municipal: c/<chave>.json traz { votos: { UF: { cidade: n } } }.
// Confere uma amostra (os 30 mais votados do estado), que é o que pega erro
// de chave ou de turno sem ler milhares de arquivos.
const pastaAno = resolve(RAIZ, ".cache/eleicao-arquivos", String(ano));
const idx = existsSync(resolve(pastaAno, `indice/${uf}.json`)) ? JSON.parse(readFileSync(resolve(pastaAno, `indice/${uf}.json`), "utf8")) : [];
const amostra = idx.filter((l) => l[9] > 0 && !["PREFEITO", "VEREADOR"].includes(l[2])).sort((a, b) => b[9] - a[9]).slice(0, 30);
const codPorNome = indice;
let ok = 0, dif = 0;
for (const l of amostra) {
  const arq = resolve(pastaAno, `c/${l[0]}.json`);
  if (!existsSync(arq)) continue;
  const porCidade = JSON.parse(readFileSync(arq, "utf8")).votos?.[uf] ?? {};
  for (const [cidade, v] of Object.entries(porCidade)) {
    const soma = totais.get(`${codPorNome[cidade]}|${l[0]}`) ?? 0;
    if (soma === v) ok++;
    else dif++;
  }
}
console.log(amostra.length ? `Conferência (30 mais votados): ${ok} cidades fecham, ${dif} diferem` : "Conferência: índice local não encontrado, pulada");

// Eleição municipal: os votos por cidade estão em m/<UF>/<cod>.json — confere
// todas as cidades, candidato a candidato.
if (ano % 4 === 0) {
  let fecham = 0, diferem = 0;
  for (const cod of Object.values(indice)) {
    const arq = resolve(pastaAno, `m/${uf}/${cod}.json`);
    if (!existsSync(arq)) continue;
    for (const [chave, v] of Object.entries(JSON.parse(readFileSync(arq, "utf8")).candidatos ?? {}))
      (totais.get(`${cod}|${chave}`) ?? 0) === v.v ? fecham++ : diferem++;
  }
  console.log(`Conferência municipal: ${fecham} candidatos fecham com o total da cidade, ${diferem} diferem`);
}
