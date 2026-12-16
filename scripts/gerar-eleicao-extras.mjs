// Gera os dados ALÉM DO VOTO para a Estratégia, ao lado dos arquivos de
// `gerar-eleicao-arquivos.mjs` (mesma pasta, mesmo bucket, mesma versão).
//
//   node scripts/gerar-eleicao-extras.mjs --ano=2022
//   node scripts/gerar-eleicao-extras.mjs --ano=2024 --so=quociente,perfil
//   node scripts/gerar-eleicao-extras.mjs --pessoas          (os três anos)
//
// Depois: `node scripts/subir-eleicao-arquivos.mjs --ano=2022 --confirmo
//          --apenas="^(apuracao|quociente|perfil|contas|pessoas|ficha|partido|redes|financas|bens)/"`
//
// ── O QUE SAI, POR ANO ──────────────────────────────────────────────────────
//
//   apuracao/<UF>.json   aptos por município e zona; por "CARGO|turno" e
//                        município: [comparecimento, válidos, brancos, nulos]
//                        (detalhe_votacao_munzona). O presidente vem do
//                        arquivo _BR e é repartido pelo estado de cada linha.
//   quociente/<UF>.json  por "SG_UE|CARGO" proporcional: vagas, válidos e
//                        [partido, federação, nominais, legenda]
//                        (votacao_partido_munzona + consulta_vagas)
//   perfil/<UF>.json     por município: total, gênero, 6 faixas de idade e 5
//                        de escolaridade (perfil_eleitorado)
//   contas/<UF>.json     por SQ_CANDIDATO: [receitas, despesas contratadas] da
//                        prestação mais definitiva, em reais inteiros
//   partido/<UF>.json    por "CARGO|turno", partido e município: votos do
//                        partido (nominais + legenda), todos os cargos; o
//                        presidente vem do arquivo _BR, repartido por estado
//   ficha/<UF>.json      por chave do candidato: [gênero, nascimento,
//                        instrução, ocupação, chapa, UF de nascimento]
//                        (consulta_cand; a cidade de nascimento o TSE não
//                        publica no arquivo aberto)
//   redes/<UF>.json      por SQ_CANDIDATO: os endereços de rede social que o
//                        candidato declarou no registro, na ordem do TSE
//                        (rede_social_candidato). O TSE grava tudo em
//                        MAIÚSCULAS; quem lê (src/lib/redes/links.ts) arruma.
//   pessoas/<UF>.json    por chave: todas as candidaturas da mesma pessoa em
//                        2022–2026, [ano, UF, chave] — só quem disputou mais
//                        de um ano. A ligação é o TÍTULO DE ELEITOR: o CPF
//                        vem "-4" (oculto) em 2024, e nome repete.
//   partidos-brasil.json (só em 2026, vale para todos os anos) — a aba
//                        Partidos: por partido, candidatos e eleitos por cargo
//                        de 2010 a 2026, eleitos por estado, os eleitos de 2026
//                        para cargo federal/estadual e quem trocou de partido
//                        entre duas candidaturas (pelo título). Rodar com
//                        --partidos.
//   anteriores/<UF>.json por chave: as candidaturas da mesma pessoa de 2010 a
//                        2020, que não têm voto na plataforma — [ano, cargo,
//                        UF, unidade, partido, resultado, foi ao 2º turno].
//                        Só o registro (consulta_cand), ligado pelo título.
//
// A chave do candidato é a mesma do outro gerador: SQ_CANDIDATO * 10 + turno.

import { fileURLToPath } from "node:url";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { execSync } from "node:child_process";
import { streamCsvDoZip, garantirArquivo } from "./tse-csv.mjs";
import UFS from "../src/lib/ufs.json" with { type: "json" };

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = resolve(RAIZ, ".cache/tse");
const args = process.argv.slice(2);
const arg = (n, p) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3).trim() ?? p;
const SIGLAS = UFS.map((u) => u.uf);
const PROPORCIONAIS = new Set(["DEPUTADO FEDERAL", "DEPUTADO ESTADUAL", "DEPUTADO DISTRITAL", "VEREADOR"]);

const chaveDe = (sq, turno) => Number(sq) * 10 + turno;
const nulo = (v) => !v || v === "#NULO" || v === "#NE" || v === "-1" || v === "-4";
const inteiro = (v) => parseInt(v, 10) || 0;
// Valores em reais vêm com vírgula decimal ("1234,56").
const reais = (v) => Number(String(v ?? "0").replace(/\./g, "").replace(",", ".")) || 0;

// Baixa do TSE o que faltar. Antes, zip ausente virava "zip ausente" no log e
// saída 0: numa máquina nova (10/12/2026, Windows) os extras dos três anos
// "terminaram bem" sem gerar um arquivo sequer.
const PASTA_TSE = { prestacao_de_contas_eleitorais_candidatos: "prestacao_contas", rede_social_candidato: "consulta_cand" };
function zip(nome) {
  const base = nome.replace(/_\d{4}\.zip$/, "");
  return garantirArquivo(
    CACHE,
    nome,
    `https://cdn.tse.jus.br/estatistica/sead/odsele/${PASTA_TSE[base] ?? base}/${nome}`,
  );
}
const noZip = (z) => new Set(execSync(`unzip -Z1 "${z}"`, { maxBuffer: 64 * 1024 * 1024 }).toString().split("\n"));

function escritor(ano) {
  const saida = resolve(RAIZ, ".cache/eleicao-arquivos", String(ano));
  return (rel, obj) => {
    const p = resolve(saida, rel);
    mkdirSync(dirname(p), { recursive: true });
    writeFileSync(p, JSON.stringify(obj));
  };
}

// Lê um CSV de dentro do zip com as colunas pelo nome.
function lerCsv(z, nome, aoLer) {
  return streamCsvDoZip(z, nome, (c, h) => {
    if (!lerCsv.idx || lerCsv.h !== h) {
      lerCsv.h = h;
      lerCsv.idx = Object.fromEntries(h.map((n, i) => [n, i]));
    }
    const idx = lerCsv.idx;
    aoLer((col) => c[idx[col]]);
  });
}

// ── APURAÇÃO ────────────────────────────────────────────────────────────────

async function apuracao(ano, escrever) {
  const z = zip(`detalhe_votacao_munzona_${ano}.zip`);
  if (!z) return console.log(`apuracao ${ano}: zip ausente`);
  const dentro = noZip(z);
  const porUf = new Map(); // uf → { zonaVista: Set, aptos: {mun: {zona: n}}, cargos: {} }
  const doEstado = (uf) => {
    if (!porUf.has(uf)) porUf.set(uf, { vista: new Set(), zonas: {}, cargos: {} });
    return porUf.get(uf);
  };

  const ler = (nome, ufFixo) =>
    lerCsv(z, nome, (v) => {
      const uf = ufFixo ?? v("SG_UF");
      if (!SIGLAS.includes(uf)) return; // exterior (ZZ)
      const e = doEstado(uf);
      const mun = v("NM_MUNICIPIO");
      const zona = v("NR_ZONA");
      const turno = inteiro(v("NR_TURNO")) || 1;
      const cargo = (v("DS_CARGO") || "").toUpperCase();
      // Aptos se repetem em cada cargo da mesma zona: conta uma vez, no 1º
      // turno. Seção de voto em trânsito é outra linha, com aptos próprios.
      const marca = `${mun}|${zona}|${v("ST_VOTO_EM_TRANSITO")}`;
      if (turno === 1 && !e.vista.has(marca)) {
        e.vista.add(marca);
        const zm = (e.zonas[mun] ??= {});
        zm[zona] = (zm[zona] ?? 0) + inteiro(v("QT_APTOS"));
      }
      const k = `${cargo}|${turno}`;
      const m = ((e.cargos[k] ??= {})[mun] ??= [0, 0, 0, 0]);
      m[0] += inteiro(v("QT_COMPARECIMENTO"));
      m[1] += inteiro(v("QT_TOTAL_VOTOS_VALIDOS"));
      m[2] += inteiro(v("QT_VOTOS_BRANCOS"));
      m[3] += inteiro(v("QT_TOTAL_VOTOS_NULOS"));
    });

  for (const uf of SIGLAS) {
    const nome = `detalhe_votacao_munzona_${ano}_${uf}.csv`;
    if (dentro.has(nome)) await ler(nome, uf);
  }
  // Presidente: fica no arquivo nacional, com o estado em cada linha.
  const br = `detalhe_votacao_munzona_${ano}_BR.csv`;
  if (dentro.has(br)) {
    const jaTem = [...porUf.values()].some((e) => Object.keys(e.cargos).some((k) => k.startsWith("PRESIDENTE|")));
    if (!jaTem) await ler(br, null);
  }

  for (const [uf, e] of porUf) {
    const aptos = Object.fromEntries(Object.entries(e.zonas).map(([m, zs]) => [m, Object.values(zs).reduce((s, n) => s + n, 0)]));
    escrever(`apuracao/${uf}.json`, { aptos, zonas: e.zonas, cargos: e.cargos });
  }
  console.log(`apuracao ${ano}: ${porUf.size} estados`);
}

// ── QUOCIENTE ───────────────────────────────────────────────────────────────

async function quociente(ano, escrever) {
  const zp = zip(`votacao_partido_munzona_${ano}.zip`);
  const zv = zip(`consulta_vagas_${ano}.zip`);
  if (!zp || !zv) return console.log(`quociente ${ano}: zip ausente`);
  const dentroP = noZip(zp);
  const dentroV = noZip(zv);
  let n = 0;
  for (const uf of SIGLAS) {
    const nomeP = `votacao_partido_munzona_${ano}_${uf}.csv`;
    const nomeV = `consulta_vagas_${ano}_${uf}.csv`;
    if (!dentroP.has(nomeP) || !dentroV.has(nomeV)) continue;
    const vagas = new Map();
    await lerCsv(zv, nomeV, (v) => {
      const cargo = (v("DS_CARGO") || "").toUpperCase();
      if (PROPORCIONAIS.has(cargo)) vagas.set(`${v("SG_UE")}|${cargo}`, inteiro(v("QT_VAGA")));
    });
    const disputas = new Map(); // "SG_UE|CARGO" → { ue, partidos: Map }
    await lerCsv(zp, nomeP, (v) => {
      const cargo = (v("DS_CARGO") || "").toUpperCase();
      if (!PROPORCIONAIS.has(cargo) || (inteiro(v("NR_TURNO")) || 1) !== 1) return;
      const k = `${v("SG_UE")}|${cargo}`;
      const d = disputas.get(k) ?? { ue: v("NM_UE"), partidos: new Map() };
      const sigla = v("SG_PARTIDO");
      const p = d.partidos.get(sigla) ?? [sigla, nulo(v("SG_FEDERACAO")) ? null : v("SG_FEDERACAO"), 0, 0];
      p[2] += inteiro(v("QT_VOTOS_NOMINAIS_VALIDOS"));
      // Legenda + nominal de candidato cassado que vai para a legenda.
      p[3] += inteiro(v("QT_TOTAL_VOTOS_LEG_VALIDOS"));
      d.partidos.set(sigla, p);
      disputas.set(k, d);
    });
    const saida = {};
    for (const [k, d] of disputas) {
      const partidos = [...d.partidos.values()].filter((p) => p[2] + p[3] > 0);
      saida[k] = { ue: d.ue, vagas: vagas.get(k) ?? 0, validos: partidos.reduce((s, p) => s + p[2] + p[3], 0), partidos };
    }
    escrever(`quociente/${uf}.json`, saida);
    n++;
  }
  console.log(`quociente ${ano}: ${n} estados`);
}

// ── VOTOS DE CADA PARTIDO POR MUNICÍPIO ─────────────────────────────────────
//
// A aba Partido soma o partido inteiro numa cidade. Somar os candidatos um a
// um pediria um arquivo por candidato (centenas) a cada abertura; o TSE já
// entrega a soma pronta, com o voto de legenda junto.

async function partidos(ano, escrever) {
  const z = zip(`votacao_partido_munzona_${ano}.zip`);
  if (!z) return console.log(`partido ${ano}: zip ausente`);
  const dentro = noZip(z);
  const porUf = new Map(); // uf → { "CARGO|turno": { sigla: { mun: votos } } }
  const ler = (nome, ufFixo) =>
    lerCsv(z, nome, (v) => {
      const uf = ufFixo ?? v("SG_UF");
      if (!SIGLAS.includes(uf)) return; // exterior
      const k = `${(v("DS_CARGO") || "").toUpperCase()}|${inteiro(v("NR_TURNO")) || 1}`;
      const votos = inteiro(v("QT_VOTOS_NOMINAIS_VALIDOS")) + inteiro(v("QT_TOTAL_VOTOS_LEG_VALIDOS"));
      if (!votos) return;
      const e = porUf.get(uf) ?? {};
      porUf.set(uf, e);
      const m = ((e[k] ??= {})[v("SG_PARTIDO")] ??= {});
      const mun = v("NM_MUNICIPIO");
      m[mun] = (m[mun] ?? 0) + votos;
    });
  for (const uf of SIGLAS) {
    const nome = `votacao_partido_munzona_${ano}_${uf}.csv`;
    if (dentro.has(nome)) await ler(nome, uf);
  }
  const br = `votacao_partido_munzona_${ano}_BR.csv`;
  if (dentro.has(br)) await ler(br, null);
  for (const [uf, e] of porUf) escrever(`partido/${uf}.json`, e);
  console.log(`partido ${ano}: ${porUf.size} estados`);
}

// ── PERFIL DO ELEITORADO ────────────────────────────────────────────────────

function faixaIdade(ds) {
  const m = /^(\d+)/.exec(ds || "");
  if (!m) return -1; // "Inválida"
  const a = Number(m[1]);
  return a < 25 ? 0 : a < 35 ? 1 : a < 45 ? 2 : a < 60 ? 3 : a < 70 ? 4 : 5;
}

function nivelEscolaridade(ds) {
  const s = (ds || "").toUpperCase();
  if (s.startsWith("ANALFABETO")) return 0;
  if (s.startsWith("LÊ E ESCREVE") || s.startsWith("LE E ESCREVE")) return 1;
  if (s.includes("FUNDAMENTAL")) return 2;
  if (s.includes("MÉDIO") || s.includes("MEDIO")) return 3;
  if (s.includes("SUPERIOR")) return 4;
  return -1; // não informado
}

async function perfil(ano, escrever) {
  const z = zip(`perfil_eleitorado_${ano}.zip`);
  if (!z) return console.log(`perfil ${ano}: zip ausente`);
  const dentro = noZip(z);
  let n = 0;
  for (const uf of SIGLAS) {
    const nome = [...dentro].find((x) => x.endsWith(`_${uf}.csv`) && x.startsWith("perfil_eleitorado"));
    if (!nome) continue;
    const muns = {};
    await lerCsv(z, nome, (v) => {
      const q = inteiro(v("QT_ELEITORES"));
      if (!q) return;
      const m = (muns[v("NM_MUNICIPIO")] ??= { t: 0, g: {}, i: [0, 0, 0, 0, 0, 0], e: [0, 0, 0, 0, 0] });
      m.t += q;
      const g = v("DS_GENERO") || "NÃO INFORMADO";
      m.g[g] = (m.g[g] ?? 0) + q;
      const i = faixaIdade(v("DS_FAIXA_ETARIA"));
      if (i >= 0) m.i[i] += q;
      const e = nivelEscolaridade(v("DS_GRAU_ESCOLARIDADE"));
      if (e >= 0) m.e[e] += q;
    });
    escrever(`perfil/${uf}.json`, muns);
    n++;
  }
  console.log(`perfil ${ano}: ${n} estados`);
}

// ── PRESTAÇÃO DE CONTAS ─────────────────────────────────────────────────────

// Uma candidatura aparece em várias prestações: relatórios financeiros (cada
// doação, em 72 h), a parcial de setembro, a final, a regularização de quem
// não prestou. Cada uma repete as anteriores — somar tudo contava o mesmo
// real duas, três vezes. Fica UMA por candidato: a de tipo mais definitivo, do
// turno mais alto (quem foi ao 2º turno presta uma final acumulada) e, no
// empate, a mais recente.
const PRIORIDADE = { FINAL: 4, "REGULARIZAÇÃO DA OMISSÃO": 3, PARCIAL: 2, "RELATÓRIO FINANCEIRO": 1 };
const dataIso = (d) => (/^(\d{2})\/(\d{2})\/(\d{4})/.exec(d || "") ?? []).slice(1).reverse().join("");

async function contas(ano, escrever) {
  const z = zip(`prestacao_de_contas_eleitorais_candidatos_${ano}.zip`);
  if (!z) return console.log(`contas ${ano}: zip ausente`);
  const dentro = [...noZip(z)];
  let n = 0;
  for (const uf of ["BR", ...SIGLAS]) {
    const rec = dentro.find((x) => /^receitas_candidatos_\d{4}_/.test(x) && x.endsWith(`_${uf}.csv`));
    const desp = dentro.find((x) => /^despesas_contratadas_candidatos_\d{4}_/.test(x) && x.endsWith(`_${uf}.csv`));
    if (!rec && !desp) continue;
    // SQ → prestação ("tipo|turno|prestador") → { ordem, valores [receitas, despesas] }
    const porSq = new Map();
    const somar = (i, valorCol) => (v) => {
      const sq = v("SQ_CANDIDATO");
      if (nulo(sq)) return;
      const tipo = (v("TP_PRESTACAO_CONTAS") || "").toUpperCase();
      const turno = inteiro(v("ST_TURNO")) || 1;
      const k = `${tipo}|${turno}|${v("SQ_PRESTADOR_CONTAS")}`;
      const ps = porSq.get(sq) ?? new Map();
      const pr = ps.get(k) ?? { ordem: [PRIORIDADE[tipo] ?? 0, turno, dataIso(v("DT_PRESTACAO_CONTAS"))], valores: [0, 0] };
      pr.valores[i] += reais(v(valorCol));
      ps.set(k, pr);
      porSq.set(sq, ps);
    };
    if (rec) await lerCsv(z, rec, somar(0, "VR_RECEITA"));
    if (desp) await lerCsv(z, desp, somar(1, "VR_DESPESA_CONTRATADA"));
    const saida = {};
    const maior = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || a[2].localeCompare(b[2]);
    for (const [sq, ps] of porSq) {
      // Receita e despesa saem da mesma prestação: a melhor que tiver cada uma.
      const lista = [...ps.values()].sort((a, b) => maior(b.ordem, a.ordem));
      const receita = lista.find((p) => p.valores[0] > 0)?.valores[0] ?? 0;
      const despesa = lista.find((p) => p.valores[1] > 0)?.valores[1] ?? 0;
      saida[sq] = [Math.round(receita), Math.round(despesa)];
    }
    escrever(`contas/${uf}.json`, saida);
    n++;
  }
  console.log(`contas ${ano}: ${n} arquivos`);
}

// ── REDES SOCIAIS DECLARADAS ────────────────────────────────────────────────

async function redes(ano, escrever) {
  const z = zip(`rede_social_candidato_${ano}.zip`);
  if (!z) return console.log(`redes ${ano}: zip ausente`);
  const dentro = noZip(z);
  let total = 0;
  for (const uf of ["BR", ...SIGLAS]) {
    const nome = `rede_social_candidato_${ano}_${uf}.csv`;
    if (!dentro.has(nome)) continue;
    const porSq = {};
    const linhas = [];
    await lerCsv(z, nome, (v) => {
      const sq = v("SQ_CANDIDATO");
      const url = (v("DS_URL") ?? "").trim();
      if (nulo(sq) || !url) return;
      linhas.push([sq, inteiro(v("NR_ORDEM_REDE_SOCIAL")), url]);
    });
    linhas.sort((a, b) => a[1] - b[1]);
    for (const [sq, , url] of linhas) {
      const l = (porSq[sq] ??= []);
      if (!l.includes(url)) l.push(url);
    }
    total += linhas.length;
    escrever(`redes/${uf}.json`, porSq);
  }
  console.log(`redes ${ano}: ${total} endereços`);
}

// ── FICHA E PESSOAS (os três anos juntos) ───────────────────────────────────

async function pessoas() {
  const ANOS = [2022, 2024, 2026];
  const grupos = new Map(); // título → [[ano, uf, chave]]
  const fichas = new Map(); // ano → uf → { chave: ficha }
  for (const ano of ANOS) {
    const z = zip(`consulta_cand_${ano}.zip`);
    if (!z) continue;
    const dentro = noZip(z);
    fichas.set(ano, new Map());
    for (const uf of ["BR", ...SIGLAS]) {
      const nome = `consulta_cand_${ano}_${uf}.csv`;
      if (!dentro.has(nome)) continue;
      const ficha = {};
      await lerCsv(z, nome, (v) => {
        const sq = v("SQ_CANDIDATO");
        if (nulo(sq)) return;
        const k = chaveDe(sq, inteiro(v("NR_TURNO")) || 1);
        const federacao = v("SG_FEDERACAO");
        const coligacao = v("NM_COLIGACAO");
        const chapa = !nulo(federacao) ? federacao : coligacao && coligacao !== "PARTIDO ISOLADO" && !nulo(coligacao) ? coligacao : v("SG_PARTIDO");
        ficha[k] = [v("DS_GENERO"), v("DT_NASCIMENTO"), v("DS_GRAU_INSTRUCAO"), v("DS_OCUPACAO"), chapa, nulo(v("SG_UF_NASCIMENTO")) ? "" : v("SG_UF_NASCIMENTO")];
        const titulo = v("NR_TITULO_ELEITORAL_CANDIDATO");
        if (nulo(titulo) || !/^\d{8,}$/.test(titulo)) return;
        const g = grupos.get(titulo) ?? [];
        g.push([ano, uf, k]);
        grupos.set(titulo, g);
      });
      fichas.get(ano).set(uf, ficha);
    }
    console.log(`ficha ${ano}: ${fichas.get(ano).size} arquivos`);
  }

  // Por ano e estado: a chave de cada candidato → todas as candidaturas dele.
  const porArquivo = new Map();
  let ligados = 0;
  for (const g of grupos.values()) {
    if (new Set(g.map((x) => x[0])).size < 2) continue; // só um ano: nada a ligar
    ligados++;
    for (const [ano, uf, k] of g) {
      const nome = `${ano}|${uf}`;
      if (!porArquivo.has(nome)) porArquivo.set(nome, {});
      porArquivo.get(nome)[k] = g;
    }
  }
  for (const [ano, porUf] of fichas) {
    const escrever = escritor(ano);
    for (const [uf, ficha] of porUf) {
      escrever(`ficha/${uf}.json`, ficha);
      escrever(`pessoas/${uf}.json`, porArquivo.get(`${ano}|${uf}`) ?? {});
    }
  }
  console.log(`pessoas: ${ligados} pessoas com candidatura em mais de um ano`);

  // Antes de 2022: só o registro de candidatura, para o "Quem é" não dizer
  // "nenhuma vitória" de quem já teve mandato (Talita: deputada estadual 2018).
  const ANTIGOS = [2010, 2012, 2014, 2016, 2018, 2020];
  const antigos = new Map(); // título → Map(ano|cargo|ue → linha)
  for (const ano of ANTIGOS) {
    const z = zip(`consulta_cand_${ano}.zip`);
    if (!z) continue;
    const dentro = noZip(z);
    let n = 0;
    for (const uf of ["BR", ...SIGLAS]) {
      const nome = `consulta_cand_${ano}_${uf}.csv`;
      if (!dentro.has(nome)) continue;
      await lerCsv(z, nome, (v) => {
        const titulo = v("NR_TITULO_ELEITORAL_CANDIDATO");
        if (!grupos.has(titulo)) return;
        const turno = inteiro(v("NR_TURNO")) || 1;
        const cargo = v("DS_CARGO");
        const ue = nulo(v("NM_UE")) ? "" : v("NM_UE");
        const sit = v("DS_SIT_TOT_TURNO");
        const m = antigos.get(titulo) ?? new Map();
        const id = `${ano}|${cargo}|${ue}`;
        const ja = m.get(id);
        // O 2º turno manda no resultado final; o 1º diz que houve disputa.
        if (!ja || turno > ja.turno) m.set(id, { turno, linha: [ano, cargo, v("SG_UF"), ue, v("SG_PARTIDO"), nulo(sit) ? "" : sit, turno > 1 || !!ja?.linha[6]] });
        else if (turno < ja.turno) ja.linha[6] = true;
        antigos.set(titulo, m);
        n++;
      });
    }
    console.log(`anteriores ${ano}: ${n} linhas de quem também disputou de 2022 em diante`);
  }
  const anteriores = new Map(); // ano|uf → { chave: linhas }
  for (const [titulo, m] of antigos) {
    const linhas = [...m.values()].map((x) => x.linha).sort((a, b) => b[0] - a[0]);
    for (const [ano, uf, k] of grupos.get(titulo)) {
      const nome = `${ano}|${uf}`;
      if (!anteriores.has(nome)) anteriores.set(nome, {});
      anteriores.get(nome)[k] = linhas;
    }
  }
  for (const [ano, porUf] of fichas) {
    const escrever = escritor(ano);
    for (const uf of porUf.keys()) escrever(`anteriores/${uf}.json`, anteriores.get(`${ano}|${uf}`) ?? {});
  }
  console.log(`anteriores: ${antigos.size} pessoas com candidatura antes de 2022`);
}

// ── PARTIDOS DO BRASIL (2010 a 2026) ───────────────────────────────────────

const CARGOS_PARTIDO = new Set(["PRESIDENTE", "GOVERNADOR", "SENADOR", "DEPUTADO FEDERAL", "DEPUTADO ESTADUAL", "DEPUTADO DISTRITAL", "PREFEITO", "VEREADOR"]);
const DESTAQUE = new Set(["PRESIDENTE", "GOVERNADOR", "SENADOR", "DEPUTADO FEDERAL"]);
const ELEITO = new Set(["ELEITO", "ELEITO POR QP", "ELEITO POR MÉDIA", "MÉDIA"]);
// A mesma sigla grafada de jeitos diferentes pelo TSE.
const siglaUnica = (s) => ({ "PC DO B": "PCdoB", PCDOB: "PCdoB", "PT DO B": "PT do B" })[s.toUpperCase()] ?? s;

async function partidosBrasil() {
  const ANOS = [2010, 2012, 2014, 2016, 2018, 2020, 2022, 2024, 2026];
  const P = {}; // sigla → { anos: {ano: {c, e: {cargo: n}}}, ufs: {ano: {uf: n}}, destaque: [] }
  const pessoas = new Map(); // título → [[ano, sigla]]
  const contados = new Set();
  const de = (sg) => (P[sg] ??= { anos: {}, ufs: {}, destaque: [] });
  for (const ano of ANOS) {
    const z = zip(`consulta_cand_${ano}.zip`);
    if (!z) continue;
    const dentro = noZip(z);
    let n = 0;
    for (const uf of ["BR", ...SIGLAS]) {
      const nome = `consulta_cand_${ano}_${uf}.csv`;
      if (!dentro.has(nome)) continue;
      await lerCsv(z, nome, (v) => {
        const cargo = (v("DS_CARGO") || "").toUpperCase();
        if (!CARGOS_PARTIDO.has(cargo)) return;
        // Só a eleição normal: a suplementar (prefeito cassado, nova eleição)
        // contaria o mesmo cargo duas vezes.
        if (!/ORDIN/i.test(v("NM_TIPO_ELEICAO") || "")) return;
        const sg = siglaUnica(v("SG_PARTIDO") || "");
        if (!sg || nulo(sg)) return;
        const turno = inteiro(v("NR_TURNO")) || 1;
        const sit = (v("DS_SIT_TOT_TURNO") || "").toUpperCase();
        const p = de(sg);
        const a = (p.anos[ano] ??= { c: 0, e: {} });
        if (turno === 1 && sit && !sit.startsWith("#NULO")) a.c++;
        // Uma pessoa conta uma vez: o TSE marca às vezes "ELEITO" nos dois turnos
        // (Marconi Perillo, GO 2014).
        const sq = `${ano}|${v("SQ_CANDIDATO")}`;
        if (ELEITO.has(sit) && !contados.has(sq)) {
          contados.add(sq);
          a.e[cargo] = (a.e[cargo] ?? 0) + 1;
          const u = v("SG_UF");
          const porUf = (p.ufs[ano] ??= {});
          porUf[u] = (porUf[u] ?? 0) + 1;
          if (ano === 2026 && DESTAQUE.has(cargo))
            p.destaque.push([uf, chaveDe(v("SQ_CANDIDATO"), 1), cargo, v("NM_URNA_CANDIDATO"), u]);
        }
        if (turno === 1) {
          const titulo = v("NR_TITULO_ELEITORAL_CANDIDATO");
          if (!nulo(titulo) && /^\d{8,}$/.test(titulo)) {
            const l = pessoas.get(titulo) ?? [];
            l.push([ano, sg]);
            pessoas.set(titulo, l);
          }
        }
        n++;
      });
    }
    console.log(`partidos ${ano}: ${n} candidaturas`);
  }
  // Quem trocou de partido entre duas candidaturas seguidas: [de, para, ano da 2ª, pessoas].
  const trocas = new Map();
  for (const l of pessoas.values()) {
    l.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < l.length; i++) {
      if (l[i][0] === l[i - 1][0] || l[i][1] === l[i - 1][1]) continue;
      const k = `${l[i - 1][1]}|${l[i][1]}|${l[i][0]}`;
      trocas.set(k, (trocas.get(k) ?? 0) + 1);
    }
  }
  const lista = [...trocas].map(([k, n]) => { const [a, b, ano] = k.split("|"); return [a, b, Number(ano), n]; });
  escritor(2026)("partidos-brasil.json", { anos: ANOS, partidos: P, trocas: lista });
  console.log(`partidos: ${Object.keys(P).length} siglas, ${lista.length} trocas`);
}

// ── FINANÇAS DA CAMPANHA (16/12/2026) ───────────────────────────────────────
//
// financas/<UF>/<SQ % 32>.json (32 pedaços por estado: MG 2024 inteiro dava
// 16 MB, e cada perfil aberto baixava tudo), por SQ_CANDIDATO:
//   { f: [[fonte, reais]],          de onde veio o dinheiro (fundo eleitoral,
//                                   fundo partidário, partido, pessoas, próprio…)
//     d: [[doador, reais, tipo]],   os 5 maiores doadores (tipo: p = pessoa,
//                                   r = partido, c = candidato, s = o próprio)
//     g: [[categoria, reais]] }     os 7 maiores gastos por categoria do TSE
// Da MESMA prestação escolhida em `contas` (a mais definitiva), para os totais
// baterem com a aba Gastos. Nome de doador é público por lei (TSE publica);
// CPF/CNPJ não sai.

function fonteDaReceita(fonte, origem) {
  const f = (fonte || "").toUpperCase();
  if (f.includes("ESPECIAL")) return "Fundo eleitoral";
  if (f.includes("PARTIDARIO") || f.includes("PARTIDÁRIO")) return "Fundo partidário";
  const o = (origem || "").toLowerCase();
  if (o.includes("pessoas físicas") || o.includes("internet") || o.includes("coletivo")) return "Doações de pessoas";
  if (o.includes("próprios")) return "Dinheiro próprio";
  if (o.includes("partido")) return "Partido (outros recursos)";
  if (o.includes("outros candidatos")) return "Outros candidatos";
  return "Outras receitas";
}
function tipoDoador(origem) {
  const o = (origem || "").toLowerCase();
  if (o.includes("próprios")) return "s";
  if (o.includes("partido")) return "r";
  if (o.includes("outros candidatos")) return "c";
  return "p";
}
const categoriaDoGasto = (ds) => (!ds || nulo(ds) || /^#|^\d+$/.test(ds) ? "Outras despesas" : ds);
const topo = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, v]) => [k, Math.round(v)]);

const PEDACOS_FINANCAS = 32;

async function financas(ano, escrever) {
  const z = zip(`prestacao_de_contas_eleitorais_candidatos_${ano}.zip`);
  if (!z) return console.log(`financas ${ano}: zip ausente`);
  const dentro = [...noZip(z)];
  let n = 0;
  for (const uf of ["BR", ...SIGLAS]) {
    const rec = dentro.find((x) => /^receitas_candidatos_\d{4}_/.test(x) && x.endsWith(`_${uf}.csv`));
    const desp = dentro.find((x) => /^despesas_contratadas_candidatos_\d{4}_/.test(x) && x.endsWith(`_${uf}.csv`));
    if (!rec && !desp) continue;
    // SQ → prestação → { ordem, fontes, doadores, gastos } (mesma escolha de `contas`)
    const porSq = new Map();
    const prestacao = (v) => {
      const sq = v("SQ_CANDIDATO");
      if (nulo(sq)) return null;
      const tipo = (v("TP_PRESTACAO_CONTAS") || "").toUpperCase();
      const turno = inteiro(v("ST_TURNO")) || 1;
      const k = `${tipo}|${turno}|${v("SQ_PRESTADOR_CONTAS")}`;
      const ps = porSq.get(sq) ?? new Map();
      porSq.set(sq, ps);
      if (!ps.has(k))
        ps.set(k, { ordem: [PRIORIDADE[tipo] ?? 0, turno, dataIso(v("DT_PRESTACAO_CONTAS"))], fontes: new Map(), doadores: new Map(), gastos: new Map(), r: 0, g: 0 });
      return ps.get(k);
    };
    if (rec)
      await lerCsv(z, rec, (v) => {
        const p = prestacao(v);
        if (!p) return;
        const valor = reais(v("VR_RECEITA"));
        const origem = v("DS_ORIGEM_RECEITA");
        const f = fonteDaReceita(v("DS_FONTE_RECEITA"), origem);
        p.fontes.set(f, (p.fontes.get(f) ?? 0) + valor);
        p.r += valor;
        const nome = (v("NM_DOADOR_RFB") && !nulo(v("NM_DOADOR_RFB")) ? v("NM_DOADOR_RFB") : v("NM_DOADOR")) || "";
        if (nome && !nulo(nome)) {
          const k = `${nome.trim()}|${tipoDoador(origem)}`;
          p.doadores.set(k, (p.doadores.get(k) ?? 0) + valor);
        }
      });
    if (desp)
      await lerCsv(z, desp, (v) => {
        const p = prestacao(v);
        if (!p) return;
        const valor = reais(v("VR_DESPESA_CONTRATADA"));
        const c = categoriaDoGasto(v("DS_ORIGEM_DESPESA"));
        p.gastos.set(c, (p.gastos.get(c) ?? 0) + valor);
        p.g += valor;
      });
    const saida = {};
    const maior = (a, b) => (a[0] - b[0]) || (a[1] - b[1]) || a[2].localeCompare(b[2]);
    for (const [sq, ps] of porSq) {
      const lista = [...ps.values()].sort((a, b) => maior(b.ordem, a.ordem));
      const comReceita = lista.find((p) => p.r > 0);
      const comGasto = lista.find((p) => p.g > 0);
      if (!comReceita && !comGasto) continue;
      saida[sq] = {
        f: comReceita ? topo(comReceita.fontes, 8) : [],
        d: comReceita
          ? topo(comReceita.doadores, 5).map(([k, v]) => {
              const i = k.lastIndexOf("|");
              return [k.slice(0, i), v, k.slice(i + 1)];
            })
          : [],
        g: comGasto ? topo(comGasto.gastos, 7) : [],
      };
    }
    const pedacos = Array.from({ length: PEDACOS_FINANCAS }, () => ({}));
    for (const [sq, x] of Object.entries(saida)) pedacos[Number(sq) % PEDACOS_FINANCAS][sq] = x;
    pedacos.forEach((p, i) => escrever(`financas/${uf}/${i}.json`, p));
    n++;
  }
  console.log(`financas ${ano}: ${n} arquivos`);
}

// ── PATRIMÔNIO DECLARADO (16/12/2026) ───────────────────────────────────────
//
// bens/<UF>.json, por SQ_CANDIDATO: [total em reais, [[tipo de bem, reais]] — os
// 5 tipos de maior valor]. (bem_candidato). A variação entre eleições sai na
// leitura, ligando as candidaturas da mesma pessoa (pessoas/<UF>.json).

async function bens(ano, escrever) {
  const z = zip(`bem_candidato_${ano}.zip`);
  if (!z) return console.log(`bens ${ano}: zip ausente`);
  const dentro = [...noZip(z)];
  let n = 0;
  for (const uf of ["BR", ...SIGLAS]) {
    const csv = dentro.find((x) => /^bem_candidato_\d{4}_/.test(x) && x.endsWith(`_${uf}.csv`));
    if (!csv) continue;
    const porSq = new Map();
    await lerCsv(z, csv, (v) => {
      const sq = v("SQ_CANDIDATO");
      if (nulo(sq)) return;
      const tipo = (v("DS_TIPO_BEM_CANDIDATO") || "Outros bens").trim();
      const valor = reais(v("VR_BEM_CANDIDATO"));
      const m = porSq.get(sq) ?? new Map();
      m.set(tipo, (m.get(tipo) ?? 0) + valor);
      porSq.set(sq, m);
    });
    const saida = {};
    for (const [sq, m] of porSq) {
      const total = [...m.values()].reduce((s, x) => s + x, 0);
      saida[sq] = [Math.round(total), topo(m, 5)];
    }
    escrever(`bens/${uf}.json`, saida);
    n++;
  }
  console.log(`bens ${ano}: ${n} arquivos`);
}

// ── EXECUÇÃO ────────────────────────────────────────────────────────────────

if (args.includes("--pessoas")) {
  await pessoas();
} else if (args.includes("--partidos")) {
  await partidosBrasil();
} else {
  const ano = parseInt(arg("ano", "2022"), 10);
  const so = new Set(arg("so", "apuracao,quociente,perfil,contas,partido,redes,financas,bens").split(","));
  const escrever = escritor(ano);
  if (so.has("apuracao")) await apuracao(ano, escrever);
  if (so.has("quociente")) await quociente(ano, escrever);
  if (so.has("perfil")) await perfil(ano, escrever);
  if (so.has("contas")) await contas(ano, escrever);
  if (so.has("partido")) await partidos(ano, escrever);
  if (so.has("redes")) await redes(ano, escrever);
  if (so.has("financas")) await financas(ano, escrever);
  if (so.has("bens")) await bens(ano, escrever);
}
