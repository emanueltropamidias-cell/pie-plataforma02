// Mandato e bandeiras de quem já teve cargo legislativo (pedido do Emanuel em
// 16/12/2026): a casa, os períodos, os cargos (Mesa, presidências, comissões),
// a biografia oficial quando a casa publica, e os projetos de autoria — com o
// tema de cada um (scripts/bandeiras.mjs) para dizer quais causas a pessoa
// defende pelo que ela PROPÔS, não pelo que disse em campanha.
//
//   node scripts/gerar-mandatos.mjs                  todas as fontes
//   node scripts/gerar-mandatos.mjs --so=camara,sapl
//
// Sai em .cache/eleicao-arquivos/2026/mandatos/<UF>.json (sobe com
// subir-eleicao-arquivos.mjs --ano=2026 --apenas="^mandatos/"): uma lista de
// pessoas por estado, cada uma com o nome civil e o parlamentar normalizados
// para o perfil achar a pessoa (src/lib/mandatos.ts). Fontes e endereços:
// .agents/fontes-assembleias.md.
//
// Desde 2019 (legislaturas 56 e 57 da Câmara; o equivalente nas outras casas).

import { fileURLToPath } from "node:url";
import { createReadStream, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { execSync } from "node:child_process";
import { temasDe, ehHomenagem, normalizarNome } from "./bandeiras.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CACHE = resolve(RAIZ, ".cache/mandatos");
const SAIDA = resolve(RAIZ, ".cache/eleicao-arquivos/2026/mandatos");
const args = process.argv.slice(2);
const arg = (n, p) => args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? p;
const SO = new Set(arg("so", "camara,senado,sapl,alba,sp,mg,pe,rj,casasHtml,casasRenderizadas,ms,projetosAssembleias").split(","));
const ANOS = [2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026];

/** pessoas por UF: lista de { n, u, casa, cargo, periodos, bio?, cargos, temas, destaques, total, homenagens, fonte } */
const porUf = new Map();
const guardar = (uf, p) => {
  if (!porUf.has(uf)) porUf.set(uf, []);
  porUf.get(uf).push(p);
};

// ── utilidades ──────────────────────────────────────────────────────────────

function baixar(url, destino) {
  if (existsSync(destino)) return destino;
  mkdirSync(dirname(destino), { recursive: true });
  execSync(`curl -s -f -L -m 900 -o "${destino}.parte" "${url}" && mv "${destino}.parte" "${destino}"`);
  return destino;
}

/** CSV com ; e aspas, campo com quebra de linha dentro. Chama aoLer(obj) por linha. */
function lerCsv(arquivo, aoLer) {
  return new Promise((ok, erro) => {
    let cab = null, campo = "", linha = [], aspas = false, anterior = "";
    const fim = () => {
      linha.push(campo);
      campo = "";
      if (!cab) cab = linha.map((c) => c.replace(/^﻿/, ""));
      else if (linha.length > 1) aoLer(Object.fromEntries(cab.map((c, i) => [c, linha[i] ?? ""])));
      linha = [];
    };
    createReadStream(arquivo, { encoding: "utf8" })
      .on("data", (pedaco) => {
        for (const ch of pedaco) {
          if (aspas) {
            if (ch === '"') aspas = false;
            else campo += ch;
          } else if (ch === '"') {
            if (anterior === '"') campo += '"';
            aspas = true;
          } else if (ch === ";") {
            linha.push(campo);
            campo = "";
          } else if (ch === "\n") fim();
          else if (ch !== "\r") campo += ch;
          anterior = ch;
        }
      })
      .on("end", () => {
        if (campo || linha.length) fim();
        ok();
      })
      .on("error", erro);
  });
}

/** Junta os projetos de uma pessoa em temas, destaques e contagens. */
function resumirProjetos(projetos) {
  const temas = new Map();
  let homenagens = 0;
  for (const p of projetos) {
    if (ehHomenagem(p.e)) homenagens++;
    for (const t of temasDe(p.e)) temas.set(t, (temas.get(t) ?? 0) + 1);
  }
  const relevantes = projetos.filter((p) => !ehHomenagem(p.e));
  // Destaque: primeiro o que virou lei, depois o que tem tema (ementa que diz
  // algo — "Altera o art. 3º da Lei…" não diz), depois o mais recente.
  // Data comemorativa ("Institui o Dia Estadual do Cavaleiro") vira lei fácil e
  // não diz bandeira: fica atrás no destaque, mas continua contando no tema.
  const comemorativa = (e) => /\b(institui|cria|inclui)\b.{0,40}\b(dia|semana|mes|m[eê]s|calend[aá]rio)\b/i.test(e);
  const peso = (p) => (comemorativa(p.e) ? 0 : (p.lei ? 2 : 0) + (temasDe(p.e).length ? 1 : 0));
  const destaques = [...relevantes].sort((a, b) => peso(b) - peso(a) || (b.d ?? "").localeCompare(a.d ?? "")).slice(0, 6);
  return {
    total: projetos.length,
    homenagens,
    leis: projetos.filter((p) => p.lei).length,
    temas: [...temas].sort((a, b) => b[1] - a[1]).slice(0, 6),
    destaques: destaques.map(({ t, e, l, lei, d }) => ({ t, e: e.length > 240 ? e.slice(0, 237) + "…" : e, l, lei: !!lei, a: (d ?? "").slice(0, 4) })),
  };
}

/** "3ª SECRETÁRIA da Mesa" → "3ª secretária da Mesa": a ALBA escreve o cargo todo em maiúsculas. */
const semCaixaAlta = (s) => {
  const t = s.replace(/\b[A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ-]{2,}\b/g, (w) => w.toLowerCase());
  return t.charAt(0).toUpperCase() + t.slice(1);
};

const anoDaLegislatura = (n) => 2023 - (57 - n) * 4; // vale da 48ª (1987) em diante

// ── CÂMARA DOS DEPUTADOS ────────────────────────────────────────────────────
// Arquivos em lote (dadosabertos.camara.leg.br/arquivos): deputados.csv,
// proposicoes-<ano>.csv, proposicoesAutores-<ano>.csv, orgaosDeputados-L<n>.csv.

async function camara() {
  const B = "https://dadosabertos.camara.leg.br/arquivos";
  const P = resolve(CACHE, "camara");
  const deps = new Map(); // id → dados
  await lerCsv(baixar(`${B}/deputados/csv/deputados.csv`, `${P}/deputados.csv`), (r) => {
    if (Number(r.idLegislaturaFinal) < 56) return;
    const id = r.uri.split("/").pop();
    deps.set(id, {
      id,
      nome: r.nome,
      civil: r.nomeCivil,
      ini: Number(r.idLegislaturaInicial),
      fim: Number(r.idLegislaturaFinal),
      nasc: r.municipioNascimento && r.ufNascimento ? `${r.municipioNascimento} (${r.ufNascimento})` : null,
      uf: null,
      cargos: new Map(),
      comissoes: new Set(),
      projetos: [],
    });
  });

  for (const L of [56, 57]) {
    await lerCsv(baixar(`${B}/orgaosDeputados/csv/orgaosDeputados-L${L}.csv`, `${P}/orgaosDeputados-L${L}.csv`), (r) => {
      const d = deps.get(r.uriDeputado.split("/").pop());
      if (!d) return;
      d.uf ??= r.siglaUF || null;
      const cargo = r.cargo || "";
      const orgao = r.nomePublicacaoOrgao || r.nomeOrgao;
      if (/^Titular$/i.test(cargo) && /^Comiss[aã]o de /i.test(orgao) && !/Especial|Parlamentar de Inqu|Mista|Externa|Tempor/i.test(orgao)) d.comissoes.add(orgao);
      else if (/President|Secret[aá]ri|Procurador|Ouvidor|Corregedor|L[ií]der/i.test(cargo)) {
        const ano = (r.dataInicio || "").slice(0, 4);
        d.cargos.set(`${cargo}|${orgao}`, ano);
      }
    });
  }

  // Projetos: só os de AUTORIA PRINCIPAL (ordem 1) e do tipo que cria norma.
  const props = new Map(); // id → { t, e, d, lei }
  for (const a of ANOS) {
    await lerCsv(baixar(`${B}/proposicoes/csv/proposicoes-${a}.csv`, `${P}/proposicoes-${a}.csv`), (r) => {
      if (!/^(PL|PLP|PEC)$/.test(r.siglaTipo)) return;
      props.set(r.id, {
        t: `${r.siglaTipo} ${r.numero}/${r.ano}`,
        e: (r.ementa || "").trim(),
        d: r.dataApresentacao,
        lei: /Transformad[ao] (em|na) (Norma|Lei)/i.test(r.ultimoStatus_descricaoSituacao || ""),
        l: `https://www.camara.leg.br/propostas-legislativas/${r.id}`,
      });
    });
    await lerCsv(baixar(`${B}/proposicoesAutores/csv/proposicoesAutores-${a}.csv`, `${P}/proposicoesAutores-${a}.csv`), (r) => {
      if (r.ordemAssinatura !== "1" || !r.idDeputadoAutor) return;
      const d = deps.get(r.idDeputadoAutor);
      const p = props.get(r.idProposicao);
      if (d && p) {
        d.projetos.push(p);
        d.uf ??= r.siglaUFAutor || null;
      }
    });
  }

  let n = 0;
  for (const d of deps.values()) {
    if (!d.uf) continue;
    const legis = [];
    for (let L = Math.max(d.ini, 48); L <= d.fim; L++) legis.push(L);
    guardar(d.uf, {
      n: normalizarNome(d.civil),
      u: normalizarNome(d.nome),
      casa: "Câmara dos Deputados",
      cargo: "Deputado federal",
      periodos: d.ini >= 48 ? [[anoDaLegislatura(d.ini), anoDaLegislatura(d.fim) + 4]] : [],
      desde: d.ini >= 48 ? anoDaLegislatura(d.ini) : null,
      nasc: d.nasc,
      cargos: [...d.cargos].map(([k, ano]) => `${k.split("|")[0]} — ${k.split("|")[1]}${ano ? ` (${ano})` : ""}`).slice(0, 5),
      comissoes: [...d.comissoes].slice(0, 6),
      ...resumirProjetos(d.projetos),
      fonte: `https://www.camara.leg.br/deputados/${d.id}`,
    });
    n++;
  }
  console.log(`camara: ${n} deputados (${props.size} projetos de 2019 a 2026)`);
}

// ── SENADO FEDERAL ──────────────────────────────────────────────────────────
// legis.senado.leg.br/dadosabertos: lista das legislaturas 56–57 (inclui
// suplente que exerceu) e, por senador, as autorias (o serviço está marcado
// como substituído por /processo, mas responde e traz ementa e autor principal).

async function jsonSenado(caminho) {
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(`https://legis.senado.leg.br/dadosabertos/${caminho}`, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(60000) });
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 2000));
  }
  return null;
}

async function emFila(itens, simultaneos, fazer) {
  let i = 0;
  await Promise.all(Array.from({ length: simultaneos }, async () => { while (i < itens.length) await fazer(itens[i++]); }));
}

async function senado() {
  const lista = (await jsonSenado("senador/lista/legislatura/56/57.json"))?.ListaParlamentarLegislatura?.Parlamentares?.Parlamentar ?? [];
  const vistos = new Map();
  for (const p of lista) {
    const id = p.IdentificacaoParlamentar;
    const mandatos = [].concat(p.Mandatos?.Mandato ?? []);
    const m = mandatos.find((x) => /Titular/i.test(x.DescricaoParticipacao)) ?? mandatos[0];
    if (!m) continue;
    const ini = (m.PrimeiraLegislaturaDoMandato?.DataInicio ?? "").slice(0, 4);
    const fim = (m.SegundaLegislaturaDoMandato?.DataFim ?? m.PrimeiraLegislaturaDoMandato?.DataFim ?? "").slice(0, 4);
    const v = vistos.get(id.CodigoParlamentar) ?? { id, uf: m.UfParlamentar, periodos: [], suplente: !/Titular/i.test(m.DescricaoParticipacao) };
    if (ini) v.periodos.push([Number(ini), Number(fim) || null]);
    vistos.set(id.CodigoParlamentar, v);
  }
  let n = 0;
  await emFila([...vistos.values()], 4, async (v) => {
    const a = (await jsonSenado(`senador/${v.id.CodigoParlamentar}/autorias.json`))?.MateriasAutoriaParlamentar?.Parlamentar?.Autorias?.Autoria;
    const projetos = [].concat(a ?? [])
      .filter((x) => x.IndicadorAutorPrincipal === "Sim" && /^(PL|PLS|PEC|PLP)$/.test(x.Materia?.Sigla) && (x.Materia?.Data ?? "") >= "2019")
      .map((x) => ({
        t: x.Materia.DescricaoIdentificacao,
        e: (x.Materia.Ementa ?? "").trim(),
        d: x.Materia.Data,
        lei: false,
        l: `https://www25.senado.leg.br/web/atividade/materias/-/materia/${x.Materia.Codigo}`,
      }));
    const periodos = v.periodos.sort((x, y) => x[0] - y[0]);
    guardar(v.uf, {
      n: normalizarNome(v.id.NomeCompletoParlamentar),
      u: normalizarNome(v.id.NomeParlamentar),
      casa: "Senado Federal",
      cargo: v.suplente ? "Senador (suplente em exercício)" : "Senador",
      periodos,
      desde: periodos[0]?.[0] ?? null,
      nasc: null,
      cargos: [],
      comissoes: [],
      ...resumirProjetos(projetos),
      fonte: `https://www25.senado.leg.br/web/senadores/senador/-/perfil/${v.id.CodigoParlamentar}`,
    });
    n++;
  });
  console.log(`senado: ${n} senadores`);
}

// ── ASSEMBLEIAS COM SAPL (Interlegis) ───────────────────────────────────────
// Mesma API em todas: parlamentares (com biografia), mandatos, autores,
// autorias e matérias. A autoria liga autor → matéria; o autor liga ao
// parlamentar pelo object_id. Filtros aninhados da API são ignorados pelo
// servidor (testado): por isso a busca é por autor e por tipo+ano.

const SAPL = { AM: "sapl.al.am.leg.br", PB: "sapl3.al.pb.leg.br", RO: "sapl.al.ro.leg.br", PI: "sapl.al.pi.leg.br", AC: "sapl.al.ac.leg.br", AL: "sapl.al.al.leg.br", TO: "sapl.al.to.leg.br", RR: "sapl.al.rr.leg.br" };
const CASA_SAPL = { AM: "do Amazonas", PB: "da Paraíba", RO: "de Rondônia", PI: "do Piauí", AC: "do Acre", AL: "de Alagoas", TO: "do Tocantins", RR: "de Roraima" };

const textoDeHtml = (h) =>
  (h || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;?/g, " ")
    .replace(/&[a-z]+;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

async function todasPaginas(host, caminho) {
  const saida = [];
  let url = `https://${host}${caminho}${caminho.includes("?") ? "&" : "?"}page_size=100`;
  while (url) {
    let j = null;
    for (let t = 0; t < 3 && !j; t++) {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
        if (r.ok) j = await r.json();
      } catch {}
      if (!j) await new Promise((r) => setTimeout(r, 2000));
    }
    if (!j) break;
    saida.push(...(j.results ?? []));
    url = j.pagination?.links?.next?.replace(/^http:/, "https:") ?? null;
  }
  return saida;
}

async function sapl() {
  for (const [uf, host] of Object.entries(SAPL)) {
    const [parlamentares, mandatos, autores, tipos] = await Promise.all([
      todasPaginas(host, "/api/parlamentares/parlamentar/"),
      todasPaginas(host, "/api/parlamentares/mandato/"),
      todasPaginas(host, "/api/base/autor/"),
      todasPaginas(host, "/api/materia/tipomaterialegislativa/"),
    ]);
    const periodos = new Map();
    for (const m of mandatos) {
      const ini = Number((m.data_inicio_mandato ?? "").slice(0, 4));
      const fim = Number((m.data_fim_mandato ?? "").slice(0, 4)) || null;
      if (!ini) continue;
      if (!periodos.has(m.parlamentar)) periodos.set(m.parlamentar, []);
      periodos.get(m.parlamentar).push([ini, fim]);
    }
    // Só quem teve mandato de 2019 para cá.
    const alvo = parlamentares.filter((p) => (periodos.get(p.id) ?? []).some(([, fim]) => !fim || fim >= 2019));
    const idsAlvo = new Set(alvo.map((p) => p.id));
    const autorDe = new Map(autores.filter((a) => idsAlvo.has(a.object_id)).map((a) => [a.id, a.object_id]));
    const tiposNorma = tipos.filter((t) => /^(PL|PLC|PLO|PEC|PLE)$/i.test(t.sigla)).map((t) => [t.id, t.sigla.toUpperCase()]);

    const materias = new Map();
    await emFila(tiposNorma.flatMap(([id, sigla]) => ANOS.map((a) => [id, sigla, a])), 3, async ([id, sigla, a]) => {
      for (const m of await todasPaginas(host, `/api/materia/materialegislativa/?tipo=${id}&ano=${a}`))
        materias.set(m.id, { t: `${sigla} ${m.numero}/${m.ano}`, e: (m.ementa ?? "").trim(), d: m.data_apresentacao ?? `${m.ano}`, lei: false, l: `https://${host}/materia/${m.id}` });
    });

    const projetos = new Map();
    await emFila([...autorDe.keys()], 4, async (autor) => {
      for (const a of await todasPaginas(host, `/api/materia/autoria/?autor=${autor}`)) {
        if (!a.primeiro_autor) continue;
        const m = materias.get(a.materia);
        if (!m) continue;
        const p = autorDe.get(autor);
        if (!projetos.has(p)) projetos.set(p, []);
        projetos.get(p).push(m);
      }
    });

    for (const p of alvo) {
      const per = (periodos.get(p.id) ?? []).sort((x, y) => x[0] - y[0]);
      const bio = textoDeHtml(p.biografia);
      guardar(uf, {
        n: normalizarNome(p.nome_completo),
        u: normalizarNome(p.nome_parlamentar),
        casa: `Assembleia Legislativa ${CASA_SAPL[uf]}`,
        cargo: "Deputado estadual",
        periodos: per,
        desde: per[0]?.[0] ?? null,
        nasc: null,
        bio: bio.length > 40 ? (bio.length > 900 ? bio.slice(0, 897) + "…" : bio) : null,
        cargos: [],
        comissoes: [],
        ...resumirProjetos(projetos.get(p.id) ?? []),
        fonte: `https://${host}/parlamentar/${p.id}`,
      });
    }
    console.log(`sapl ${uf}: ${alvo.length} parlamentares, ${materias.size} matérias, ${[...projetos.values()].reduce((s, l) => s + l.length, 0)} autorias principais`);
  }
}

// ── ALBA (Assembleia Legislativa da Bahia) ─────────────────────────────────
// Páginas HTML: a legislatura atual e a galeria de ex-deputados (19ª, 2019–2023).
// O perfil traz a biografia oficial em campos (Nome, Profissão, Nascimento,
// Formação, Atividade Profissional, Mandato Eletivo, Filiação, Atividade
// Parlamentar) e os links das proposições nos DOIS sistemas da casa, cada um
// com um número diferente para a mesma pessoa — lemos os dois.

const ALBA = "https://www.al.ba.gov.br";

async function html(url) {
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(60000) });
      if (r.ok) return await r.text();
    } catch {}
    await new Promise((r) => setTimeout(r, 3000));
  }
  return "";
}

const linhasDe = (h) =>
  h
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, "\n")
    .replace(/&nbsp;|&ensp;/g, " ")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

/** O valor de um campo do perfil: a linha (ou linhas) depois do rótulo, até o próximo rótulo. */
function campo(linhas, rotulo, rotulos) {
  const i = linhas.findIndex((l) => l.replace(/:$/, "").toLowerCase() === rotulo.toLowerCase());
  if (i < 0) return null;
  const fora = [];
  for (let j = i + 1; j < linhas.length && !rotulos.some((r) => linhas[j].replace(/:$/, "").toLowerCase() === r.toLowerCase()) && linhas[j] !== "-->"; j++) fora.push(linhas[j]);
  return fora.join(" ").replace(/\s+/g, " ").trim() || null;
}

async function alba() {
  const listas = [
    [`${ALBA}/deputados/legislatura-atual`, /\/deputados\/deputado-legislatura-atual\/\d+/g],
    [`${ALBA}/deputados/ex-deputados-estaduais/legislatura/19`, /\/deputados\/ex-deputado-estadual\/\d+/g],
  ];
  const perfis = new Map(); // caminho → nome parlamentar
  for (const [url, re] of listas) {
    const h = await html(url);
    for (const m of h.matchAll(new RegExp(`href="(${re.source})"[\\s\\S]{0,200}?<span>([^<]+)</span>`, "g"))) perfis.set(m[1], m[2].trim());
  }
  const ROTULOS = ["Nome", "Profissão", "Nascimento", "Filiação", "Sexo", "Estado Civil", "Formação Educacional", "Atividade Profissional", "Mandato Eletivo", "Filiação Partidária", "Atividade Parlamentar", "Imprimir"];
  let n = 0;
  await emFila([...perfis], 3, async ([caminho, nomeParl]) => {
    const h = await html(`${ALBA}${caminho}`);
    if (!h) return;
    const ls = linhasDe(h);
    const nome = campo(ls, "Nome", ROTULOS) ?? nomeParl;
    const mandato = campo(ls, "Mandato Eletivo", ROTULOS);
    const atividade = campo(ls, "Atividade Parlamentar", ROTULOS);
    const bio = [
      campo(ls, "Profissão", ROTULOS) && `Profissão: ${campo(ls, "Profissão", ROTULOS)}.`,
      campo(ls, "Formação Educacional", ROTULOS),
      campo(ls, "Atividade Profissional", ROTULOS),
      mandato,
      campo(ls, "Filiação Partidária", ROTULOS) && `Filiação partidária: ${campo(ls, "Filiação Partidária", ROTULOS).replace(/;\s*$/, "")}.`,
    ]
      .filter(Boolean)
      .join(" ");
    // Proposições: os dois sistemas.
    const projetos = [];
    const vistos = new Set();
    for (const m of new Set([...h.matchAll(/href="(\/atividade-legislativa(?:-nova)?\/proposicoes\?deputado=\d+)"/g)].map((x) => x[1]))) {
      for (let pag = 1; pag <= 5; pag++) {
        const lista = linhasDe(await html(`${ALBA}${m}&tipo=PL.&size=100&page=${pag}`));
        let novos = 0;
        for (let i = 0; i < lista.length - 1; i++) {
          const cod = /^(PL\.?|PEC|PLC)\/([\d.]+)\/(\d{4})$/.exec(lista[i]);
          if (!cod || vistos.has(lista[i])) continue;
          vistos.add(lista[i]);
          novos++;
          if (Number(cod[3]) < 2019) continue;
          projetos.push({ t: `PL ${cod[2]}/${cod[3]}`, e: lista[i + 1], d: cod[3], lei: false, l: `${ALBA}${m}` });
        }
        if (novos < 100) break;
      }
    }
    const nasc = campo(ls, "Nascimento", ROTULOS);
    const desde = Number(/(\d{4})\s*-\s*\d{4}/.exec(mandato ?? "")?.[1]) || null;
    guardar("BA", {
      n: normalizarNome(nome),
      u: normalizarNome(nomeParl),
      casa: "Assembleia Legislativa da Bahia",
      cargo: "Deputado estadual",
      periodos: [...(mandato ?? "").matchAll(/(\d{4})\s*-\s*(\d{4})/g)].map((x) => [Number(x[1]), Number(x[2])]),
      desde,
      nasc: nasc ? nasc.replace(/^\d{2}\/\d{2}\/\d{4},\s*/, "") : null,
      bio: bio.length > 40 ? (bio.length > 900 ? bio.slice(0, 897) + "…" : bio) : null,
      cargos: atividade ? atividade.replace(/^Na Assembleia Legislativa,\s*/i, "").split(/\.\s+(?=[A-ZÁÉÍÓÚ]{3})/).map((s) => semCaixaAlta(s.trim().replace(/\.$/, ""))).filter(Boolean).slice(0, 6) : [],
      comissoes: [],
      ...resumirProjetos(projetos),
      fonte: `${ALBA}${caminho}`,
    });
    n++;
  });
  console.log(`alba: ${n} deputados`);
}

// ── ALESP (Assembleia Legislativa de São Paulo) ────────────────────────────
// API do portal novo (a mesma que a página da ALESP usa):
//   /parlamentar-portal/?size=2000   todos, com as legislaturas de cada um
//   /biografia/<matrícula>           txHistorico = biografia em HTML
//   /autores/autores-proposituras    autor de projeto ↔ matrícula (ids diferentes!)
//   /processo?listaIdAutor=&listaIdTipoProcesso=1|2|5   PL, PLC e PEC do autor
// Nome: só o parlamentar (sem o completo) — o perfil liga pelo nome de urna.

const ALESP = "https://legis-api-portal-prd.al.sp.gov.br";

async function jsonDe(url) {
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (r.ok) return await r.json();
    } catch {}
    await new Promise((ok) => setTimeout(ok, 2000 * (t + 1)));
  }
  return null;
}

async function sp() {
  const legs = new Map(((await jsonDe(`${ALESP}/legislaturas/todos`)) ?? []).map((l) => [l.nuLegislatura, [Number(l.dtInicio.slice(0, 4)), Number(l.dtFim.slice(0, 4))]]));
  const todos = (await jsonDe(`${ALESP}/parlamentar-portal/?page=0&size=3000`))?.content ?? [];
  const autorPorMatricula = new Map(((await jsonDe(`${ALESP}/autores/autores-proposituras`)) ?? []).filter((a) => a.matricula).map((a) => [a.matricula, a.id]));
  const recentes = todos.filter((d) => d.listaLegislaturas.some((l) => l >= 19));
  let n = 0;
  await emFila(recentes, 4, async (d) => {
    const bio = await jsonDe(`${ALESP}/biografia/${d.nuMatricula}`);
    const projetos = [];
    const autor = autorPorMatricula.get(d.nuMatricula);
    // O campo transformadoNorma vem vazio na lista; o FILTRO funciona. Por isso
    // uma segunda consulta só com o que virou lei.
    const processos = async (extra) => {
      const saida = [];
      for (let pag = 0; pag < 20; pag++) {
        const j = await jsonDe(`${ALESP}/processo?listaIdAutor=${autor}&listaIdTipoProcesso=1&listaIdTipoProcesso=2&listaIdTipoProcesso=5&flPropositura=true${extra}&page=${pag}&size=200&sort=desc`);
        saida.push(...(j?.content ?? []));
        if (!j || j.last !== false) break;
      }
      return saida;
    };
    if (autor) {
      const leis = new Set((await processos("&transformadoNorma=true")).map((x) => x.idProcesso));
      for (const x of await processos("")) {
        // listaIdAutor traz também o que a pessoa só assinou junto (20 coautores
        // num projeto da bancada); as outras casas contam só o autor principal.
        if (x.anoProcesso < 2019 || x.numeroAutorPrincipal !== d.nuMatricula) continue;
        projetos.push({ t: x.descricao, e: x.resumo ?? "", d: x.dtPublicacao ?? String(x.anoProcesso), lei: leis.has(x.idProcesso), l: `https://www.al.sp.gov.br${x.urlProcesso}` });
      }
    }
    const periodos = d.listaLegislaturas.map((l) => legs.get(l)).filter(Boolean).sort((a, b) => a[0] - b[0]);
    const texto = textoDeHtml(bio?.txHistorico?.replace(/&lt;br&gt;/g, " ").replace(/&([a-z])(acute|grave|tilde|circ|cedil);/gi, (_, l, k) => (l + { acute: "\u0301", grave: "\u0300", tilde: "\u0303", circ: "\u0302", cedil: "\u0327" }[k]).normalize("NFC")));
    guardar("SP", {
      n: normalizarNome(d.txNomeParlamentar),
      u: normalizarNome(d.txNomeParlamentar),
      casa: "Assembleia Legislativa de São Paulo",
      cargo: "Deputado estadual",
      periodos,
      desde: periodos[0]?.[0] ?? null,
      nasc: null,
      bio: texto.length > 40 ? (texto.length > 900 ? texto.slice(0, 897) + "…" : texto) : null,
      cargos: [d.areaAtuacao && `Áreas de atuação: ${d.areaAtuacao.split(/[;\n]+/).map((x) => x.trim()).filter(Boolean).join(", ")}`, d.baseEleitoral && `Base eleitoral: ${d.baseEleitoral}`].filter(Boolean),
      comissoes: [],
      ...resumirProjetos(projetos),
      fonte: `https://www.al.sp.gov.br/deputado/?matricula=${d.nuMatricula}`,
    });
    n++;
  });
  console.log(`sp: ${n} deputados`);
}

// ── ALMG (Assembleia Legislativa de Minas Gerais) ──────────────────────────
// API de dados abertos (dadosabertos.almg.gov.br/api/v2, ?formato=json):
//   /legislaturas/<n>/deputados/situacao/<1..6>   quem exerceu na legislatura
//   /legislaturas/<n>/deputados/<id>               nome completo (nomeServidor),
//      naturalidade, vidaProfissionalPolitica, atuacaoParlamentar
//   /proposicoes/pesquisa/direcionada?tipo=PL&ano=  100 por página; autor em
//      texto ("Deputada Lohanna  PV"), situação TNJUR = virou norma

const ALMG = "https://dadosabertos.almg.gov.br/api/v2";
const LEG_MG = { 19: [2019, 2023], 20: [2023, 2027] };
const semTitulo = (s) => normalizarNome((s ?? "").trim().split("\n")[0].replace(/\s{2,}.*$/, "").replace(/^deputad[oa]\s+/i, ""));

async function mg() {
  const deps = new Map(); // id → { legs, nome }
  for (const leg of Object.keys(LEG_MG))
    for (let sit = 1; sit <= 6; sit++)
      for (const d of (await jsonDe(`${ALMG}/legislaturas/${leg}/deputados/situacao/${sit}?formato=json`))?.listaDeputado ?? []) {
        const x = deps.get(d.id) ?? { legs: new Set(), nome: d.nome };
        x.legs.add(Number(leg));
        deps.set(d.id, x);
      }
  // Projetos: PL, PLC e PEC de 2019 em diante, agrupados pelo nome do autor.
  const porAutor = new Map();
  const consultas = [];
  for (const tipo of ["PL", "PLC", "PEC"]) for (const ano of ANOS) consultas.push([tipo, ano]);
  await emFila(consultas, 3, async ([tipo, ano]) => {
    for (let pag = 1; pag <= 60; pag++) {
      const r = (await jsonDe(`${ALMG}/proposicoes/pesquisa/direcionada?tipo=${tipo}&ano=${ano}&formato=json&tp=100&p=${pag}`))?.resultado;
      for (const x of r?.listaItem ?? []) {
        const autor = semTitulo(x.autor);
        if (!porAutor.has(autor)) porAutor.set(autor, []);
        porAutor.get(autor).push({ t: `${tipo} ${x.numero}/${x.ano}`, e: x.ementa ?? "", d: x.dataPublicacao ?? String(ano), lei: x.siglaSituacao === "TNJUR", l: `https://www.almg.gov.br/projetos-de-lei/${tipo}/${x.numero}/${x.ano}` });
      }
      if (!r || pag * 100 >= r.noOcorrencias) break;
    }
  });
  let n = 0;
  await emFila([...deps], 3, async ([id, x]) => {
    const legs = [...x.legs].sort();
    const det = (await jsonDe(`${ALMG}/legislaturas/${legs.at(-1)}/deputados/${id}?formato=json`))?.deputado ?? {};
    const limpo = (t) => (t ?? "").replace(/\s+/g, " ").replace(/\.\./g, ".").trim();
    const bio = [det.atividadeProfissional && `Profissão: ${det.atividadeProfissional}.`, limpo(det.vidaProfissionalPolitica)].filter(Boolean).join(" ");
    const atuacao = limpo(det.atuacaoParlamentar).replace(/^Na ALMG,\s*/i, "");
    guardar("MG", {
      n: normalizarNome(det.nomeServidor ?? x.nome),
      u: normalizarNome(x.nome),
      casa: "Assembleia Legislativa de Minas Gerais",
      cargo: "Deputado estadual",
      periodos: legs.map((l) => LEG_MG[l]),
      desde: LEG_MG[legs[0]][0],
      nasc: det.naturalidadeMunicipio ? `${det.naturalidadeMunicipio} (${det.naturalidadeUf})` : null,
      bio: bio.length > 40 ? (bio.length > 900 ? bio.slice(0, 897) + "…" : bio) : null,
      cargos: atuacao ? atuacao.split(/\.\s+(?=[A-ZÁÉÍÓÚ])/).map((c) => c.replace(/\.$/, "")).filter(Boolean).slice(0, 5) : [],
      comissoes: [],
      ...resumirProjetos(porAutor.get(normalizarNome(x.nome)) ?? []),
      fonte: `https://www.almg.gov.br/deputados/conheca_deputados/deputados-info.html?idDep=${id}&leg=${legs.at(-1)}`,
    });
    n++;
  });
  console.log(`mg: ${n} deputados, ${[...porAutor.values()].reduce((s, l) => s + l.length, 0)} projetos`);
}

// ── ALEPE (Assembleia Legislativa de Pernambuco) ───────────────────────────
// dadosabertos.alepe.pe.gov.br/api/v1: /parlamentares/ (só os atuais, nome e
// partido) e /proposicoes/projetos/?ano= (XML, com autores e legislatura).
// Quem já saiu entra pelos projetos que assinou. Biografia, nome civil e
// naturalidade: página alepe.pe.gov.br/parlamentar/<slug>/ (o slug sai do nome).
// A situação (virou lei ou não) não vem nos dados abertos.

const ALEPE = "https://dadosabertos.alepe.pe.gov.br/api/v1";
const LEG_PE = { "DÉCIMA NONA": [2019, 2023], "VIGÉSIMA": [2023, 2027] };
const slug = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

async function pe() {
  const pessoas = new Map(); // nome normalizado → { nome, legs:Set, projetos:[] }
  const pessoa = (nome) => {
    const k = normalizarNome(nome);
    if (!pessoas.has(k)) pessoas.set(k, { nome, legs: new Set(), projetos: [] });
    return pessoas.get(k);
  };
  for (const d of (await jsonDe(`${ALEPE}/parlamentares/`)) ?? []) pessoa(d.nomeParlamentar).legs.add("VIGÉSIMA");
  const TIPOS = { "PROJETO DE LEI ORDINÁRIA": "PL", "PROJETO DE LEI COMPLEMENTAR": "PLC", "PROPOSTA DE EMENDA A CONSTITUIÇÃO": "PEC" };
  await emFila(ANOS, 2, async (ano) => {
    const xml = await html(`${ALEPE}/proposicoes/projetos/?ano=${ano}`);
    for (const [, attrs, corpo] of xml.matchAll(/<projeto ([^>]*)>([\s\S]*?)<\/projeto>/g)) {
      const a = (n) => (new RegExp(`${n}="([^"]*)"`).exec(attrs)?.[1] ?? "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").trim();
      const sigla = TIPOS[a("tipo")];
      if (!sigla) continue;
      const primeiro = /<autor nome="([^"]*)" tipo="DEPUTADO"/.exec(corpo)?.[1];
      if (!primeiro) continue;
      const p = pessoa(primeiro);
      if (LEG_PE[a("legislatura")]) p.legs.add(a("legislatura"));
      const [dd, mm, aa] = a("dataPublicacao").split("/");
      p.projetos.push({ t: `${sigla} ${a("numero")}/${a("ano")}`, e: a("ementa"), d: aa ? `${aa}-${mm}-${dd}` : a("ano"), lei: false, l: `https://www.alepe.pe.gov.br/parlamentar/${slug(primeiro)}/` });
    }
  });
  let n = 0;
  await emFila([...pessoas.values()], 3, async (p) => {
    const url = `https://www.alepe.pe.gov.br/parlamentar/${slug(p.nome)}/`;
    const ls = linhasDe(await html(url));
    const i = ls.indexOf("Perfil Parlamentar");
    const fim = ls.findIndex((x, j) => j > i && /^(Ver mais|Informações Complementares)$/.test(x));
    const bio = i >= 0 ? ls.slice(i + 2, fim > i ? fim : i + 12).filter((x) => !/^\*|^&nbsp;$/.test(x) && x.length > 12).join(" ") : "";
    const depois = (rotulo) => {
      const k = ls.indexOf(rotulo);
      return k >= 0 && !/:$/.test(ls[k + 1] ?? ":") ? ls[k + 1] : null;
    };
    const legs = [...p.legs].map((l) => LEG_PE[l]).filter(Boolean).sort((a, b) => a[0] - b[0]);
    if (!legs.length) return;
    guardar("PE", {
      n: normalizarNome(depois("Nome civil:") ?? p.nome),
      u: normalizarNome(p.nome),
      casa: "Assembleia Legislativa de Pernambuco",
      cargo: "Deputado estadual",
      periodos: legs,
      desde: legs[0][0],
      nasc: depois("Naturalidade:"),
      bio: bio.length > 40 ? (bio.length > 900 ? bio.slice(0, 897) + "…" : bio) : null,
      cargos: [],
      comissoes: [],
      ...resumirProjetos(p.projetos),
      fonte: url,
    });
    n++;
  });
  console.log(`pe: ${n} deputados`);
}

// ── ALERJ (Assembleia Legislativa do Rio de Janeiro) ──────────────────────
// Lista por legislatura: /Deputados/QuemSao?Legislatura=<19|20> (19 = 2019–2023,
// 20 = 2023–2027); perfil /Deputados/PerfilDeputado/<id>?Legislatura=<n> com
// nascimento e biografia. Projetos: o sistema da ALERJ (Lotus Notes,
// alerjln1.alerj.rj.gov.br/scpro2327.nsf) derruba a conexão ao exportar — por
// ora o Rio entra sem projetos.

const ALERJ = "https://www.alerj.rj.gov.br";
const LEG_RJ = { 19: [2019, 2023], 20: [2023, 2027] };
const ACENTO = { acute: "\u0301", grave: "\u0300", tilde: "\u0303", circ: "\u0302", cedil: "\u0327", uml: "\u0308" };
const entidades = (t) =>
  (t ?? "")
    .replace(/&([a-zA-Z])(acute|grave|tilde|circ|cedil|uml);/g, (_, l, k) => (l + ACENTO[k]).normalize("NFC"))
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&(ldquo|rdquo|quot);/g, '"')
    .replace(/&(ndash|mdash);/g, "–")
    .replace(/&(nbsp|ordm|ordf);/g, (m) => (m === "&nbsp;" ? " " : m === "&ordm;" ? "º" : "ª"))
    .replace(/&amp;/g, "&");

async function rj() {
  const deps = new Map(); // id → { nome, legs }
  for (const leg of Object.keys(LEG_RJ)) {
    const h = await html(`${ALERJ}/Deputados/QuemSao?Legislatura=${leg}`);
    for (const m of h.matchAll(/PerfilDeputado\/(\d+)\?Legislatura=\d+">([^<]+)</g)) {
      const x = deps.get(m[1]) ?? { nome: entidades(m[2]).trim(), legs: new Set() };
      x.legs.add(Number(leg));
      deps.set(m[1], x);
    }
  }
  let n = 0;
  await emFila([...deps], 2, async ([id, x]) => {
    const legs = [...x.legs].sort();
    const url = `${ALERJ}/Deputados/PerfilDeputado/${id}?Legislatura=${legs.at(-1)}`;
    const ls = linhasDe(entidades(await html(url)));
    // Abas variam (BIOGRAFIA | ATUAÇÃO | CONTATOS | BASE HISTÓRICA, ou só as duas primeiras).
    let i = ls.indexOf("BIOGRAFIA");
    if (i >= 0) while (/^(ATUAÇÃO|CONTATOS|BASE HISTÓRICA)$/.test(ls[i + 1] ?? "")) i++;
    const fim = ls.findIndex((l, j) => j > i && /Legislatura \(|PARTIDO POL|^Legislaturas Anteriores$/.test(l));
    const bio = i >= 0 ? ls.slice(i + 1, fim > i ? fim : i + 10).filter((l) => l.length > 12).join(" ") : "";
    const k = ls.indexOf("NASCIMENTO");
    guardar("RJ", {
      n: normalizarNome(x.nome),
      u: normalizarNome(x.nome),
      casa: "Assembleia Legislativa do Rio de Janeiro",
      cargo: "Deputado estadual",
      periodos: legs.map((l) => LEG_RJ[l]),
      desde: LEG_RJ[legs[0]][0],
      nasc: k >= 0 && ls[k + 2] && ls[k + 2] !== "CONTATO" ? ls[k + 2] : null,
      bio: bio.length > 40 ? (bio.length > 900 ? bio.slice(0, 897) + "…" : bio) : null,
      cargos: [],
      comissoes: [],
      ...resumirProjetos([]),
      fonte: url,
    });
    n++;
  });
  console.log(`rj: ${n} deputados`);
}

// ── ASSEMBLEIAS SÓ EM HTML (deputados atuais, 2023–2027) ───────────────────
// Lista de deputados → perfil → nome (título da página) e biografia. Sem
// projetos: cada casa tem um sistema próprio, a ligar uma a uma depois.
// A biografia sai do texto depois de "Biografia" quando o perfil tem esse
// título; senão, dos parágrafos longos que falam da pessoa.

const CASAS_HTML = {
  PR: ["Assembleia Legislativa do Paraná", "https://www.assembleia.pr.leg.br/deputados/conheca", /deputados\/perfil\/[a-z0-9-]+/g, "https://www.assembleia.pr.leg.br/"],
  CE: ["Assembleia Legislativa do Ceará", "https://www.al.ce.gov.br/deputados", /\/deputados\/[a-z0-9-]+(?=")/g, "https://www.al.ce.gov.br"],
  ES: ["Assembleia Legislativa do Espírito Santo", "https://www.al.es.gov.br/Deputado/Lista", /\/Deputado\/(?!Lista)[A-Za-z0-9%-]+(?=")/g, "https://www.al.es.gov.br"],
  MT: ["Assembleia Legislativa de Mato Grosso", "https://www.al.mt.gov.br/parlamento/deputados", /\/parlamento\/deputados\/\d+\/perfil/g, "https://www.al.mt.gov.br"],
  RN: ["Assembleia Legislativa do Rio Grande do Norte", "https://www.al.rn.leg.br/deputados", /\/deputado\/\d+\/[a-z0-9-]+/g, "https://www.al.rn.leg.br"],
  // MA: o título da página é a profissão ("Advogado e empresário"): nome pelo endereço.
  MA: ["Assembleia Legislativa do Maranhão", "https://www.al.ma.leg.br/sitealema/deputados/", /\/sitealema\/deputado\/[a-z0-9-]+\//g, "https://www.al.ma.leg.br", true],
  TO: ["Assembleia Legislativa do Tocantins", "https://www.al.to.leg.br/perfil", /\/perfil\/parlamentar\/[^"]+\/\d+/g, "https://www.al.to.leg.br"],
  SE: ["Assembleia Legislativa de Sergipe", "https://aleselegis.al.se.leg.br/spl/parlamentares.aspx", /parlamentar\.aspx\?id=\d+/g, "https://aleselegis.al.se.leg.br/spl/"],
  GO: ["Assembleia Legislativa de Goiás", "https://portal.al.go.leg.br/deputados/em-exercicio", /\/deputados\/perfil\/\d+/g, "https://portal.al.go.leg.br"],
  AP: ["Assembleia Legislativa do Amapá", "https://www.al.ap.gov.br/pagina.php?pg=deputados", /pagina\.php\?pg=exibir_parlamentar&(?:amp;)?iddeputado=\d+/g, "https://www.al.ap.gov.br/"],
  SC: ["Assembleia Legislativa de Santa Catarina", "https://www.alesc.sc.gov.br/deputados", /\/deputado\/[a-z0-9-]+\//g, "https://www.alesc.sc.gov.br"],
};
const RUIDO = /cookie|javascript|navegador|copyright|todos os direitos|©|newsletter|whatsapp|clique|acesse|leia mais|saiba mais|política de privacidade|lgpd/i;

const GENERICO = /service unavailable|proxy error|n[aã]o encontrad|erro |assembleia|legislativ|p[aá]gina|proposi[cç]|leis de sua|atividade|^deputad[oa]s?$|mesa diretora|biografia|acesso r[aá]pido|^alese$|^perfil$/i;

/** O nome do deputado: o primeiro título que não é o da casa; senão o da aba
 *  ("Perfil de Fulano | …"), o texto do link na lista, ou o do endereço do perfil. */
function nomeDaPagina(h, caminho, daLista) {
  const aba = /<title>\s*Perfil d[eoa]s?\s+([^|<]+?)\s*[|<]/i.exec(h)?.[1];
  if (aba) return aba.trim();
  const titulos = [...h.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>|kt-widget__username[^>]*>([^<]+)/gi)].map((m) => (m[1] ?? m[2]).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim());
  const limpo = (t) => t.replace(/^(deputad[oa]s?( estadual)?|dep\.)\s+/i, "").trim();
  const bom = titulos.map(limpo).find((t) => t.length > 2 && t.length < 60 && !GENERICO.test(t));
  if (bom) return bom;
  if (daLista && !GENERICO.test(daLista)) return daLista;
  return nomeDoEndereco(caminho);
}
function nomeDoEndereco(caminho) {
  const doEndereco = decodeURIComponent(caminho.split(/[/?]/).filter((x) => /[a-zA-Z]{3}/.test(x) && !/^(deputados?|perfil|parlamentar|sitealema|parlamento)$/i.test(x)).at(-1) ?? "")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-+]/g, " ")
    .trim();
  return doEndereco.length > 2 && !GENERICO.test(doEndereco) ? doEndereco : null;
}

/** Linha que não é biografia: projeto de lei, nome de comissão em maiúsculas. */
const NAO_BIO = (l) => /\((orador|oradora|aparte)\)/i.test(l) || /^(altera|declara|disp[õo]e|institui|denomina|concede|autoriza|cria|estabelece)\b/i.test(l) || (l.replace(/[^A-ZÁÉÍÓÚÂÊÔÃÕÇ]/g, "").length > l.replace(/[^a-záéíóúâêôãõç]/g, "").length);

function biografiaDe(h, nome) {
  // Bloco "Biografia" do perfil, quando existe (id="biografia", aba tab_biografia…).
  const k = h.search(/id=["'](?:tab_)?biografia["']|parlamento--biografia/i);
  // O bloco termina na seção seguinte (na ALESC vêm logo depois projetos e discursos).
  const fimBloco = k >= 0 ? h.indexOf("</section>", k) : -1;
  const ls = linhasDe(k >= 0 ? h.slice(k, fimBloco > k ? Math.min(fimBloco, k + 15000) : k + 15000) : h);
  const i = k >= 0 ? -1 : ls.findIndex((l) => /^biografia:?$/i.test(l));
  const longas = (de) => ls.slice(de).filter((l) => l.length > 80 && !RUIDO.test(l) && !NAO_BIO(l));
  let partes = k >= 0 || i >= 0 ? longas(i + 1).slice(0, 6) : [];
  if (!partes.length && nome && k < 0) {
    const primeiro = normalizarNome(nome).split(" ")[0];
    partes = longas(0).filter((l) => normalizarNome(l).includes(primeiro) || /nasc|formad|eleit|mandato|graduad/i.test(l)).slice(0, 5);
  }
  const bio = partes.join(" ");
  return bio.length > 60 ? (bio.length > 900 ? bio.slice(0, 897) + "…" : bio) : null;
}

async function casasHtml() {
  for (const [uf, [casa, lista, padrao, base, nomePeloEndereco]] of Object.entries(CASAS_HTML)) {
    const pagLista = entidades(await html(lista));
    const perfis = [...new Set(pagLista.match(padrao) ?? [])];
    // Texto do link na lista (nome em letras, 2 a 6 palavras), usado se o perfil não disser o nome.
    const nomeNaLista = (caminho) => {
      const i = pagLista.indexOf(caminho);
      const trecho = i >= 0 ? linhasDe(pagLista.slice(i, i + 600).replace(/^[^>]*>/, ">")) : [];
      return trecho.find((t) => /^[\p{L}.' ]{4,60}$/u.test(t) && t.split(" ").length >= 2 && t.split(" ").length <= 6) ?? null;
    };
    let n = 0;
    await emFila(perfis, 2, async (caminho) => {
      const url = caminho.startsWith("http") ? caminho : new URL(caminho, base).href;
      const h = entidades(await html(url));
      const nome = nomePeloEndereco ? nomeDoEndereco(caminho) : nomeDaPagina(h, caminho, nomeNaLista(caminho));
      if (!nome) return;
      guardar(uf, {
        n: normalizarNome(nome),
        u: normalizarNome(nome),
        casa,
        cargo: "Deputado estadual",
        periodos: [[2023, 2027]],
        desde: 2023,
        nasc: (() => {
          const ls = linhasDe(h);
          const k = ls.findIndex((l) => /^(origem|naturalidade):?$/i.test(l));
          return k >= 0 && ls[k + 1] && ls[k + 1].length < 50 ? ls[k + 1] : null;
        })(),
        bio: biografiaDe(h, nome),
        cargos: [],
        comissoes: [],
        ...resumirProjetos([]),
        fonte: url,
      });
      n++;
    });
    console.log(`${uf}: ${n} de ${perfis.length} perfis`);
  }
}

// ── CASAS QUE SÓ MOSTRAM A LISTA COM O NAVEGADOR (RS, PA, DF) ──────────────
// A lista de deputados é montada por JavaScript: abre no Chrome sem janela
// (puppeteer-core). Onde o perfil já vem pronto no HTML (PA, DF), só a lista
// passa pelo navegador. Sem o puppeteer-core instalado, estas casas ficam de fora.
//   PUPPETEER_DE  package.json de uma pasta com puppeteer-core (padrão: videos-ia)
//   CHROME        caminho do Chrome

let _navegador = null;
async function navegador() {
  if (_navegador) return _navegador;
  const { createRequire } = await import("node:module");
  const puppeteer = createRequire(process.env.PUPPETEER_DE ?? "C:/Users/Emanuel Silva/videos-ia/package.json")("puppeteer-core");
  _navegador = await puppeteer.launch({ executablePath: process.env.CHROME ?? "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: "new" });
  return _navegador;
}
async function renderizado(url) {
  const pg = await (await navegador()).newPage();
  try {
    await pg.goto(url, { waitUntil: "networkidle2", timeout: 90000 });
    return await pg.content();
  } catch {
    return "";
  } finally {
    await pg.close();
  }
}
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const nomeDoTitulo = (h, sufixo) =>
  entidades(/<title>([^<]*)/i.exec(h)?.[1] ?? "")
    .replace(sufixo, "")
    .replace(/^deputad[oa]\s+/i, "")
    .replace(/\s+-\s+[A-Z][A-Za-z]*\s*$/, "") // " - MDB" (partido) no fim
    .trim();

async function casasRenderizadas() {
  try {
    await navegador();
  } catch (e) {
    console.log(`RS, PA, DF: sem navegador (${e.message.slice(0, 80)}) — puladas`);
    return;
  }
  const registro = (uf, casa, nome, periodos, h, url) =>
    nome &&
    !GENERICO.test(nome) &&
    guardar(uf, {
      n: normalizarNome(nome),
      u: normalizarNome(nome),
      casa,
      cargo: "Deputado estadual",
      periodos,
      desde: periodos[0][0],
      nasc: null,
      bio: biografiaDe(h, nome),
      cargos: [],
      comissoes: [],
      ...resumirProjetos([]),
      fonte: url,
    });

  // RS: lista e perfil renderizados.
  const rs = [...new Set((await renderizado("https://ww4.al.rs.gov.br/deputados")).match(/\/deputados\/\d+(?=["'])/g) ?? [])];
  for (const c of rs) {
    const url = `https://ww4.al.rs.gov.br${c}`;
    const h = entidades(await renderizado(url));
    registro("RS", "Assembleia Legislativa do Rio Grande do Sul", nomeDaPagina(h, c), [[2023, 2027]], h, url);
  }
  console.log(`RS: ${rs.length} perfis`);

  // PA: ids nas 'keys' do DevExpress; perfil em HTML.
  const pa = /'keys':\[([^\]]*)\]/.exec(await renderizado("https://www.alepa.pa.gov.br/Institucional/Deputados"))?.[1].match(/\d+/g) ?? [];
  await emFila(pa, 2, async (id) => {
    const url = `https://www.alepa.pa.gov.br/Institucional/Deputado/${id}`;
    const h = entidades(await html(url));
    registro("PA", "Assembleia Legislativa do Pará", nomeDoTitulo(h, /\s*-\s*ALEPA\s*$/), [[2023, 2027]], h, url);
  });
  console.log(`PA: ${pa.length} perfis`);

  // DF: lista com TODOS os distritais; ficam a 8ª (2019–2022) e a 9ª (2023–2026).
  // O site devolve 429 se pedir rápido: um por vez, com pausa.
  const LEG_DF = { 8: [2019, 2023], 9: [2023, 2027] };
  const df = new Map();
  for (const [, slugDf, leg] of (await renderizado("https://www.cl.df.gov.br/todos-os-deputados")).matchAll(/href="\/([a-z0-9-]+)\?legislatura=(\d+)"/g)) {
    if (!LEG_DF[leg]) continue;
    if (!df.has(slugDf)) df.set(slugDf, new Set());
    df.get(slugDf).add(Number(leg));
  }
  for (const [slugDf, legs] of df) {
    const ultima = Math.max(...legs);
    const url = `https://www.cl.df.gov.br/${slugDf}?legislatura=${ultima}`;
    const h = entidades(await html(url));
    registro("DF", "Câmara Legislativa do Distrito Federal", nomeDoTitulo(h, /\s*-\s*CLDF\s*$/), [...legs].sort().map((l) => LEG_DF[l]), h, url);
    await esperar(1500);
  }
  console.log(`DF: ${df.size} distritais`);
  await _navegador?.close();
  _navegador = null;
}

// ── ALEMS (Assembleia Legislativa de Mato Grosso do Sul) ───────────────────
// O site não tem lista de deputados: os perfis ficam em /Deputados/Visualizar/<id>
// com ids baixos (achados de 6 a 40 em 16/12/2026). Varre 1 a 150; 404 é rápido.
// Nome: a linha "Zé Teixeira - PL" logo antes do e-mail.

async function ms() {
  let n = 0;
  const ids = Array.from({ length: 150 }, (_, i) => i + 1);
  await emFila(ids, 4, async (id) => {
    const url = `https://al.ms.gov.br/Deputados/Visualizar/${id}`;
    let h = "";
    try {
      const r = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" }, signal: AbortSignal.timeout(30000) });
      if (r.ok) h = entidades(await r.text());
    } catch {}
    if (!h) return;
    const ls = linhasDe(h);
    const k = ls.findIndex((l, i) => /^.{3,50}\s-\s[A-Za-z]{2,15}$/.test(l) && /@/.test(ls[i + 1] ?? ""));
    if (k < 0) return;
    const nome = ls[k].replace(/\s+-\s+[A-Za-z]+$/, "").trim();
    guardar("MS", {
      n: normalizarNome(nome),
      u: normalizarNome(nome),
      casa: "Assembleia Legislativa de Mato Grosso do Sul",
      cargo: "Deputado estadual",
      periodos: [[2023, 2027]],
      desde: 2023,
      nasc: null,
      bio: biografiaDe(h, nome),
      cargos: [],
      comissoes: [],
      ...resumirProjetos([]),
      fonte: url,
    });
    n++;
  });
  console.log(`ms: ${n} deputados`);
}

// ── PROJETOS DAS CASAS CUJA FONTE DE BIOGRAFIA NÃO TRAZ PROJETOS ───────────
// Cada casa tem um sistema próprio (levantado em 16/12/2026). A pessoa vem da
// fonte da biografia (fontes/casasHtml.json, que precisa ter rodado antes) e
// sai daqui só com os projetos; a junção no fim liga os dois registros pelo
// nome. Só autoria principal, só PL, PLC e PEC, só de 2019 para cá.
//   SC  portalelegis.alesc.sc.gov.br  — filtro por deputado (endereço do perfil)
//   AP  elegis.al.ap.leg.br           — filtro por nome; lei = status Sancionado/Promulgada
//   SE, GO, ES  SPL ("consulta-producao.aspx?tipo=&autor=") — 100 por página por postback
//   CE  www2.al.ce.gov.br busca_nova.php — por nome (base64), legislaturas 30 e 31
//   RN  API eLegis (transparencialegislativa) — todos os processos, em lotes de 1.000
//   MA  API do ALEMALEGIS — todas as matérias, em lotes de 1.000
// TO e RR entram pelo SAPL, com o resto.

const ehLei = (s) => /transformad|norma jur|sancionad|promulgad/i.test(s ?? "");
const dataBr = (s) => {
  const m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(s ?? "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};

/** A pessoa da lista cujo nome é o do autor: igual, ou um contido no outro (só se for um só). */
function casarNome(autor, pessoas) {
  const a = normalizarNome(autor).replace(/^(deputad[oa]|dep|dra?|del)\s+/, "");
  if (!a) return null;
  const igual = pessoas.filter((p) => p.n === a || p.u === a);
  if (igual.length === 1) return igual[0];
  const dentro = pessoas.filter((p) => ` ${a} `.includes(` ${p.n} `) || ` ${p.n} `.includes(` ${a} `));
  return dentro.length === 1 ? dentro[0] : null;
}

function lerFonte(nome) {
  const arq = resolve(CACHE, "fontes", `${nome}.json`);
  return existsSync(arq) ? JSON.parse(readFileSync(arq, "utf8")) : {};
}

// Paginação do SPL (ASP.NET): pede 100 por página e segue o "próximo".
async function splTodos(url) {
  const ua = { "user-agent": "Mozilla/5.0" };
  const campos = (h) => Object.fromEntries([...h.matchAll(/<input type="hidden" name="([^"]+)" id="[^"]*" value="([^"]*)"/g)].map((m) => [m[1], m[2]]));
  let r;
  try {
    r = await fetch(url, { headers: ua, signal: AbortSignal.timeout(60000) });
  } catch {
    return [];
  }
  const cookie = r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; ");
  let h = await r.text();
  const post = async (alvo, extra = {}) => {
    try {
      const corpo = new URLSearchParams({ ...campos(h), __EVENTTARGET: alvo, __EVENTARGUMENT: "", ...extra });
      const r2 = await fetch(url, { method: "POST", headers: { ...ua, cookie, "content-type": "application/x-www-form-urlencoded" }, body: corpo, signal: AbortSignal.timeout(60000) });
      return r2.ok ? await r2.text() : "";
    } catch {
      return "";
    }
  };
  if (h.includes("ddl_ItensExibidos")) h = (await post("ctl00$ContentPlaceHolder1$ddl_ItensExibidos", { "ctl00$ContentPlaceHolder1$ddl_ItensExibidos": "100" })) || h;
  const itens = new Map();
  for (let pag = 0; pag < 30 && h; pag++) {
    const antes = itens.size;
    const ls = linhasDe(entidades(h));
    for (let i = 0; i < ls.length; i++) {
      const cab = /^(.+?)\s+n[°º]\s*(\d+)\/(\d{4})$/.exec(ls[i]);
      if (!cab) continue;
      const item = { tipo: cab[1], t: `${cab[1]} ${cab[2]}/${cab[3]}`, e: ls[i + 1] ?? "", ano: cab[3] };
      for (let j = i + 2; j < Math.min(ls.length, i + 40) && !/\s+n[°º]\s*\d+\/\d{4}$/.test(ls[j]); j++) {
        if (ls[j] === "ID:") item.id = ls[j + 1];
        if (ls[j] === "Data:") item.d = dataBr(ls[j + 1]);
        if (ls[j] === "Situação:") item.situacao = ls[j + 1];
        if (ls[j] === "Autor(es) da Proposição:") item.autor = ls[j + 1];
      }
      itens.set(item.id ?? item.t, item);
    }
    if (itens.size === antes || !h.includes("lbNext")) break;
    h = await post("ctl00$ContentPlaceHolder1$lbNext");
  }
  return [...itens.values()];
}

async function projetosAssembleias() {
  const bios = lerFonte("casasHtml");
  const emitir = (uf, pessoa, projetos, fonte) => {
    const lista = projetos.filter((p) => (p.d ?? "") >= "2019");
    if (!lista.length) return;
    guardar(uf, {
      n: pessoa.n,
      u: pessoa.u,
      casa: CASAS_HTML[uf][0],
      cargo: "Deputado estadual",
      periodos: [],
      desde: null,
      nasc: null,
      bio: null,
      cargos: [],
      comissoes: [],
      ...resumirProjetos(lista),
      fonte,
    });
  };
  const conta = (uf, porPessoa) => console.log(`projetos ${uf}: ${porPessoa.size} de ${(bios[uf] ?? []).length} deputados, ${[...porPessoa.values()].reduce((s, l) => s + l.length, 0)} projetos`);
  const juntar = (mapa, pessoa, p) => {
    if (!mapa.has(pessoa)) mapa.set(pessoa, []);
    mapa.get(pessoa).push(p);
  };

  // SC — o endereço do perfil (/deputado/<slug>/) é o filtro de iniciativa.
  {
    const SC = "https://portalelegis.alesc.sc.gov.br";
    const porPessoa = new Map();
    await emFila(bios.SC ?? [], 2, async (pessoa) => {
      const slugSc = /\/deputado\/([a-z0-9-]+)/.exec(pessoa.fonte)?.[1];
      if (!slugSc) return;
      for (const tipo of [1, 2, 7]) {
        for (let pag = 1; pag < 80; pag++) {
          const h = entidades(await html(`${SC}/proposicoes/processo-legislativo?iniciativa=${slugSc}&tipoPropositura=${tipo}&arquivados=1&page=${pag}`));
          for (const c of h.split(/class="card card-alesc/).slice(1)) {
            const [, cod, num] = /href="\/proposicoes\/([A-Za-z0-9]+)">([^<]+)</.exec(c) ?? [];
            if (!cod) continue;
            const rotulo = (r) => new RegExp(`fw-bold[^>]*>${r}</div>\\s*<div[^>]*>([\\s\\S]*?)</div>`).exec(c)?.[1] ?? "";
            const autores = [...rotulo("Autoria").matchAll(/<li>([^<]+)<\/li>/g)].map((m) => m[1]);
            if (autores.length > 1 && casarNome(autores[0], [pessoa]) !== pessoa) continue;
            juntar(porPessoa, pessoa, {
              t: num.replace(/\.?\/0*(\d+)\//, " $1/").trim(),
              e: (/fst-italic[^>]*>([\s\S]*?)<\/p>/.exec(c)?.[1] ?? "").replace(/<[^>]+>/g, "").trim(),
              d: dataBr(rotulo("Entrada")),
              lei: ehLei(rotulo("Situação atual")),
              l: `${SC}/proposicoes/${cod}`,
            });
          }
          if (!h.includes(`page=${pag + 1}`)) break;
        }
      }
    });
    for (const [p, l] of porPessoa) emitir("SC", p, l, `${SC}/proposicoes/processo-legislativo?iniciativa=${/\/deputado\/([a-z0-9-]+)/.exec(p.fonte)[1]}`);
    conta("SC", porPessoa);
  }

  // AP — filtro "origem" pelo nome da lista do próprio sistema.
  {
    const AP = "https://elegis.al.ap.leg.br/portal/proposicoes";
    const inicio = entidades(await html(AP));
    const i0 = inicio.indexOf('name="origem_select"');
    const nomes = [...inicio.slice(i0, inicio.indexOf("</select>", i0)).matchAll(/value="([^"]+)"/g)].map((m) => m[1]);
    const SIGLA = { 1: "PL", 2: "PLC", 4: "PEC" };
    const porPessoa = new Map();
    await emFila(nomes, 2, async (nome) => {
      const pessoa = casarNome(nome, bios.AP ?? []);
      if (!pessoa) return;
      const leis = new Set();
      const lista = [];
      for (const tipo of Object.keys(SIGLA)) {
        for (const status of ["", "3", "16"]) {
          for (let pag = 1; pag < 60; pag++) {
            const h = entidades(await html(`${AP}?origem=${encodeURIComponent(nome)}&tipo_proposicao=${tipo}&status=${status}&page=${pag}`));
            for (const [, data, numero, origem, ementa, id] of h.matchAll(/<tr>\s*<td>([^<]*)<\/td>\s*<td>([^<]*)<\/td>\s*<td>([^<]*)<\/td>\s*<td>([\s\S]*?)<\/td>[\s\S]*?proposicao\/(\d+)/g)) {
              if (status) {
                leis.add(id);
                continue;
              }
              if (casarNome(origem, [pessoa]) !== pessoa) continue;
              const d = dataBr(data);
              const num = /(\d+)\//.exec(numero)?.[1];
              lista.push({ t: `${SIGLA[tipo]} ${num}/${d?.slice(0, 4)}`, e: ementa.replace(/<[^>]+>/g, "").trim(), d, id, l: `https://elegis.al.ap.leg.br/portal/proposicao/${id}` });
            }
            if (!h.includes(`page=${pag + 1}`)) break;
          }
        }
      }
      for (const p of lista) juntar(porPessoa, pessoa, { ...p, lei: leis.has(p.id) });
    });
    for (const [p, l] of porPessoa) emitir("AP", p, l, AP);
    conta("AP", porPessoa);
  }

  // SE, GO, ES — o mesmo SPL. SE e GO: lista de parlamentares → perfil, com os
  // tipos e o código de autor de cada um. ES: a consulta por autor, com os nomes.
  const SPL = { SE: "https://aleselegis.al.se.leg.br/spl/", GO: "https://alegodigital.al.go.leg.br/spl/", ES: "https://www3.al.es.gov.br/spl/" };
  for (const [uf, base] of Object.entries(SPL)) {
    const consultas = []; // [nome, [urls]]
    if (uf === "ES") {
      const h = entidades(await html(`${base}consulta-autor.aspx`));
      for (const [, nome, autor] of h.matchAll(/card-title[^>]*>([^<(]+)\(\d+\)<\/div>[\s\S]*?consulta-producao\.aspx\?autor=(\d+)/g))
        consultas.push([nome.trim(), [5, 4].map((t) => `${base}consulta-producao.aspx?tipo=${t}&autor=${autor}`)]);
    } else {
      const h = entidades(await html(`${base}parlamentares.aspx`));
      const ids = new Map([...h.matchAll(/parlamentar\.aspx\?id=(\d+)' title='([^']+)'/g)].map((m) => [m[1], m[2]]));
      await emFila([...ids], 2, async ([id, nome]) => {
        if (!casarNome(nome, bios[uf] ?? [])) return;
        const p = entidades(await html(`${base}parlamentar.aspx?id=${id}`));
        const urls = [...p.matchAll(/consulta-producao\.aspx\?tipo=(\d+)&autor=(\d+)[^>]*>([\s\S]{0,300}?)<\/a>/g)]
          .filter((m) => /^\s*(projeto de lei|proposta de emenda)/i.test(m[3].replace(/<[^>]+>/g, " ")))
          .map((m) => `${base}consulta-producao.aspx?tipo=${m[1]}&autor=${m[2]}`);
        consultas.push([nome, [...new Set(urls)]]);
      });
    }
    const porPessoa = new Map();
    await emFila(consultas, 2, async ([nome, urls]) => {
      const pessoa = casarNome(nome, bios[uf] ?? []);
      if (!pessoa) return;
      for (const url of urls)
        for (const x of await splTodos(url)) {
          if (x.autor && casarNome(x.autor, [pessoa]) !== pessoa) continue;
          juntar(porPessoa, pessoa, { t: x.t, e: x.e, d: x.d ?? x.ano, lei: ehLei(x.situacao), l: x.id ? `${base}processo.aspx?id=${x.id}` : url });
        }
    });
    for (const [p, l] of porPessoa) emitir(uf, p, l, p.fonte);
    conta(uf, porPessoa);
  }

  // CE — o perfil traz o nome que a busca usa (em base64, no parâmetro "pesquisa").
  {
    const CE = "https://www2.al.ce.gov.br/legislativo/proposicoes/busca_nova.php";
    const SIGLA = { 1: "PL", 4: "PLC", 5: "PEC" };
    const porPessoa = new Map();
    await emFila(bios.CE ?? [], 2, async (pessoa) => {
      const b64 = /escolha=autor&(?:amp;)?pesquisa=([A-Za-z0-9+/=%]+)/.exec(await html(pessoa.fonte))?.[1];
      if (!b64) return;
      const nomeCe = Buffer.from(decodeURIComponent(b64), "base64").toString("utf8");
      const vistos = new Set();
      for (const desc of Object.keys(SIGLA))
        for (const leg of ["30_legislatura", "31_legislatura"])
          for (const opcao of ["D", "T"])
            for (let pag = 1; pag < 40; pag++) {
              const h = entidades(await html(`${CE}?descricao=${desc}&nome=${leg}&opcao=${opcao}&escolha=autor&pesquisa=${encodeURIComponent(decodeURIComponent(b64))}&pagina=${pag}`));
              for (const [, num, ano, autor, lei, ementa, ver] of h.matchAll(/col-proj">([^<]*)<\/td>\s*<td class="col-ano">([^<]*)<\/td>\s*<td class="col-autor">([^<]*)<\/td>\s*<td class="col-lei">([^<]*)<\/td>\s*<td class="col-ementa">([\s\S]*?)<\/td>[\s\S]*?href="(ver_nova\.php[^"]*)"/g)) {
                if (!normalizarNome(autor).startsWith(normalizarNome(nomeCe))) continue;
                const t = `${SIGLA[desc]} ${num.trim()}/20${ano.trim().padStart(2, "0")}`;
                if (vistos.has(t)) continue;
                vistos.add(t);
                juntar(porPessoa, pessoa, { t, e: ementa.trim(), d: `20${ano.trim().padStart(2, "0")}`, lei: /\d/.test(lei), l: `https://www2.al.ce.gov.br/legislativo/proposicoes/${ver}` });
              }
              if (!h.includes(`pagina=${pag + 1}`)) break;
            }
    });
    for (const [p, l] of porPessoa) emitir("CE", p, l, p.fonte);
    conta("CE", porPessoa);
  }

  // RN — API do eLegis: todos os processos, filtrados aqui.
  {
    const RN = "https://api-transparencialegislativa.al.rn.leg.br/elegis-api-transp-legislativa/processo";
    const porPessoa = new Map();
    for (let pag = 0; pag < 200; pag++) {
      const j = await jsonDe(`${RN}?pagina=${pag}&tamanhoPagina=1000`);
      const dados = j?.dados ?? [];
      for (const x of dados) {
        const sigla = x.propositura?.tipo?.sigla;
        if (!/^(PL|PLC|PEC)$/.test(sigla ?? "") || (x.dataEntrada ?? "") < "2019") continue;
        const pessoa = casarNome(x.iniciativa?.parlamentar?.nomeParlamentar ?? "", bios.RN ?? []);
        if (!pessoa) continue;
        juntar(porPessoa, pessoa, { t: `${sigla} ${x.propositura.numero}/${x.propositura.ano}`, e: (x.ementa ?? "").trim(), d: x.dataEntrada, lei: !!x.informacaoLei, l: `https://transparencialegislativa.al.rn.leg.br/projeto/${x.id}` });
      }
      if (dados.length < 1000) break;
    }
    for (const [p, l] of porPessoa) emitir("RN", p, l, p.fonte);
    conta("RN", porPessoa);
  }

  // MA — API do ALEMALEGIS: todas as matérias, filtradas aqui.
  {
    const MA = "https://alemalegis.al.ma.leg.br/api/v1/public/legislative-matter/filter/access";
    const SIGLA = { PLO: "PL", PLC: "PLC", PEC: "PEC" };
    const porPessoa = new Map();
    for (let pag = 0; pag < 200; pag++) {
      const j = await jsonDe(`${MA}?page=${pag}&size=1000&sort=id,desc`);
      for (const x of j?.content ?? []) {
        if (!SIGLA[x.matterTypeSigla] || Number(x.year) < 2019) continue;
        const pessoa = casarNome((x.authorNames ?? "").split(",")[0], bios.MA ?? []);
        if (!pessoa) continue;
        juntar(porPessoa, pessoa, { t: `${SIGLA[x.matterTypeSigla]} ${x.number}/${x.year}`, e: (x.ement ?? "").trim(), d: x.presentationDate ?? x.year, lei: (x.legalNorms ?? []).length > 0, l: "https://alemalegis.al.ma.leg.br/public-reports" });
      }
      if (!j || pag + 1 >= (j.totalPages ?? 0)) break;
    }
    for (const [p, l] of porPessoa) emitir("MA", p, l, p.fonte);
    conta("MA", porPessoa);
  }
}

// ── SAÍDA ───────────────────────────────────────────────────────────────────

// Cada fonte grava o seu resultado em .cache/mandatos/fontes/<fonte>.json; a
// saída por estado junta TODAS as fontes que já rodaram. Assim dá para refazer
// uma fonte (--so=alba) sem apagar o que as outras deram no mesmo estado.
// A mesma pessoa da mesma assembleia pode vir de duas fontes (biografia de
// uma, projetos de outra — ex.: TO no site e no SAPL). Junta pelo nome civil
// ou parlamentar: biografia e períodos de quem tem, projetos de quem tem mais.
// Câmara e Senado ficam de fora: lá a mesma pessoa é outro mandato.
const ESTADUAL = /estadual|distrital/i;
function juntarMesmaPessoa(lista) {
  const saida = [];
  const casa = (a, b) => [a.n, a.u].some((x) => x && (x === b.n || x === b.u));
  for (const r of lista) {
    const igual = ESTADUAL.test(r.cargo) && saida.find((s) => ESTADUAL.test(s.cargo) && casa(s, r));
    if (!igual) {
      saida.push({ ...r });
      continue;
    }
    const [maisProjetos] = [igual, r].sort((x, y) => y.total - x.total);
    const periodos = [...new Map([...igual.periodos, ...r.periodos].map((p) => [p.join("-"), p])).values()].sort((x, y) => x[0] - y[0]);
    Object.assign(igual, {
      n: [igual.n, r.n].sort((x, y) => y.length - x.length)[0],
      u: [igual.u, r.u].filter(Boolean).sort((x, y) => x.length - y.length)[0],
      casa: [igual.casa, r.casa].sort((x, y) => y.length - x.length)[0],
      periodos,
      desde: periodos[0]?.[0] ?? null,
      nasc: igual.nasc ?? r.nasc,
      bio: igual.bio ?? r.bio,
      cargos: [...new Set([...igual.cargos, ...r.cargos])],
      comissoes: [...new Set([...igual.comissoes, ...r.comissoes])],
      total: maisProjetos.total,
      homenagens: maisProjetos.homenagens,
      leis: maisProjetos.leis,
      temas: maisProjetos.temas,
      destaques: maisProjetos.destaques,
      fonte: igual.bio ? igual.fonte : r.bio ? r.fonte : igual.fonte,
    });
  }
  return saida;
}

const FONTES = { camara, senado, sapl, alba, sp, mg, pe, rj, casasHtml, casasRenderizadas, ms, projetosAssembleias };

async function main() {
  const PASTA_FONTES = resolve(CACHE, "fontes");
  mkdirSync(PASTA_FONTES, { recursive: true });
  for (const [nome, rodar] of Object.entries(FONTES)) {
    if (!SO.has(nome)) continue;
    porUf.clear();
    await rodar();
    writeFileSync(resolve(PASTA_FONTES, `${nome}.json`), JSON.stringify(Object.fromEntries(porUf)));
  }
  const junto = new Map();
  for (const nome of Object.keys(FONTES)) {
    const arq = resolve(PASTA_FONTES, `${nome}.json`);
    if (!existsSync(arq)) continue;
    for (const [uf, lista] of Object.entries(JSON.parse(readFileSync(arq, "utf8")))) junto.set(uf, [...(junto.get(uf) ?? []), ...lista]);
  }
  mkdirSync(SAIDA, { recursive: true });
  let soltos = 0;
  for (const [uf, lista] of junto) {
    const final = juntarMesmaPessoa(lista);
    soltos += lista.filter((r) => !r.periodos.length).length - final.filter((r) => !r.periodos.length).length;
    junto.set(uf, final.filter((r) => r.periodos.length));
    writeFileSync(resolve(SAIDA, `${uf}.json`), JSON.stringify(junto.get(uf)));
  }
  console.log(`junção: ${soltos} registros de projetos ligados a uma biografia`);
  console.log(`mandatos: ${[...junto.values()].reduce((s, l) => s + l.length, 0)} pessoas em ${junto.size} estados`);
}

await main();
