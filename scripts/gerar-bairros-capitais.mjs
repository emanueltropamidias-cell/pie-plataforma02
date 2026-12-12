// Mapa de bairros das capitais, do IBGE (Censo 2022), no formato do mapa de
// Salvador — 10/12/2026.
//
//   node scripts/gerar-bairros-capitais.mjs            todas as capitais
//   node scripts/gerar-bairros-capitais.mjs MG SP      só estas
//
// Fonte: malha de bairros do Censo 2022 (geoftp.ibge.gov.br … censo_2022/
// bairros/shp/BR/BR_bairros_CD2022.zip), baixada em .cache/ibge.
//
// Saída: public/bairros/<UF>/<CHAVE DA CIDADE>.json
//   { w, h, bairros: [{ nome, cx, cy, area, partes }], locais: { "zona_nº": bairro } }
// e public/bairros/indice.json { UF: { "NOME DA CIDADE NO TSE": "/bairros/…json" } }.
//
// O PULO DO GATO: o bairro de cada local de votação sai da COORDENADA do local
// (ponto dentro do polígono), e não do nome que o TSE escreve — em Salvador
// foram dezenas de apelidos à mão para casar nome com desenho. Os locais vêm
// dos arquivos de scripts/gerar-eleicao-locais.mjs dos três anos.
//
// Sem dependência nova: shapefile lido aqui mesmo (só polígono) e d3-geo, que
// o projeto já usa.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { geoMercator, geoPath, geoContains } from "d3-geo";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const IBGE = resolve(RAIZ, ".cache/ibge");

// Capitais sem bairro oficial no IBGE usam a divisão que a prefeitura e o
// próprio IBGE usam no lugar (mesmo Censo 2022, pasta distritos/ ou subdistritos/):
// São Paulo → 96 distritos · Brasília → 33 regiões administrativas ·
// Goiânia → 64 unidades territoriais de planejamento.
// São Luís, Rio Branco e Palmas não têm divisão nenhuma e ficam com o mapa de pontos.
const FONTE_PADRAO = { arq: "BR_bairros_CD2022", campo: "NM_BAIRRO", unidade: "bairro" };
const FONTES = {
  SP: { arq: "BR_distritos_CD2022", campo: "NM_DIST", unidade: "distrito" },
  DF: { arq: "BR_subdistritos_CD2022", campo: "NM_SUBDIST", unidade: "região administrativa" },
  GO: { arq: "BR_subdistritos_CD2022", campo: "NM_SUBDIST", unidade: "região", limpar: /^U\.T\.P\.\s*/ },
};

const CAPITAIS = {
  AC: "RIO BRANCO", AL: "MACEIÓ", AM: "MANAUS", AP: "MACAPÁ", BA: "SALVADOR", CE: "FORTALEZA",
  DF: "BRASÍLIA", ES: "VITÓRIA", GO: "GOIÂNIA", MA: "SÃO LUÍS", MG: "BELO HORIZONTE", MS: "CAMPO GRANDE",
  MT: "CUIABÁ", PA: "BELÉM", PB: "JOÃO PESSOA", PE: "RECIFE", PI: "TERESINA", PR: "CURITIBA",
  RJ: "RIO DE JANEIRO", RN: "NATAL", RO: "PORTO VELHO", RR: "BOA VISTA", RS: "PORTO ALEGRE",
  SC: "FLORIANÓPOLIS", SE: "ARACAJU", SP: "SÃO PAULO", TO: "PALMAS",
};
// Código IBGE do estado: os dois primeiros dígitos do CD_MUN. Filtrar por nome
// não basta — há Palmas no PR, Campo Grande no RN e Belém na PB.
const COD_UF = { RO: "11", AC: "12", AM: "13", RR: "14", PA: "15", AP: "16", TO: "17", MA: "21", PI: "22", CE: "23", RN: "24", PB: "25", PE: "26", AL: "27", SE: "28", BA: "29", MG: "31", ES: "32", RJ: "33", SP: "35", PR: "41", SC: "42", RS: "43", MS: "50", MT: "51", GO: "52", DF: "53" };
const pedidas = process.argv.slice(2).map((s) => s.toUpperCase());
// Salvador fica com o mapa próprio (public/salvador-bairros.json), já curado à mão.
const ufs = pedidas.length ? pedidas : Object.keys(CAPITAIS).filter((u) => u !== "BA");
const chave = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]+/g, " ").trim();

// ── shapefile: .dbf (atributos) e .shp (polígonos) ────────────────────────
function lerDbf(arq) {
  const b = readFileSync(arq);
  const nReg = b.readUInt32LE(4);
  const tamCab = b.readUInt16LE(8);
  const tamReg = b.readUInt16LE(10);
  const campos = [];
  for (let p = 32; b[p] !== 0x0d; p += 32) {
    campos.push({ nome: b.toString("latin1", p, p + 11).replace(/\0.*$/, ""), tam: b[p + 16] });
  }
  const regs = [];
  for (let i = 0; i < nReg; i++) {
    let p = tamCab + i * tamReg + 1;
    const r = {};
    for (const c of campos) {
      r[c.nome] = b.toString("utf8", p, p + c.tam).trim();
      p += c.tam;
    }
    regs.push(r);
  }
  return regs;
}

// Uma forma só, pelo índice (.shx): o .shp de distritos tem 336 MB e ler tudo
// para memória como pares de número não cabe.
function lerForma(shp, shx, i) {
  const p = shx.readUInt32BE(100 + i * 8) * 2;
  {
    const c = p + 8;
    const tipo = shp.readInt32LE(c);
    const b = shp;
    if (tipo === 5 || tipo === 15) {
      const nPartes = b.readInt32LE(c + 36);
      const nPontos = b.readInt32LE(c + 40);
      const ini = [];
      for (let i = 0; i < nPartes; i++) ini.push(b.readInt32LE(c + 44 + i * 4));
      const base = c + 44 + nPartes * 4;
      const aneis = ini.map((s, i) => {
        const e = i + 1 < nPartes ? ini[i + 1] : nPontos;
        const anel = [];
        for (let k = s; k < e; k++) anel.push([b.readDoubleLE(base + k * 16), b.readDoubleLE(base + k * 16 + 8)]);
        return anel;
      });
      return aneis;
    }
    return null;
  }
}

const malhas = new Map();
function malha(arq) {
  if (!malhas.has(arq)) {
    console.log(`Lendo ${arq} do IBGE…`);
    malhas.set(arq, {
      atributos: lerDbf(resolve(IBGE, `${arq}.dbf`)),
      shp: readFileSync(resolve(IBGE, `${arq}.shp`)),
      shx: readFileSync(resolve(IBGE, `${arq}.shx`)),
    });
  }
  return malhas.get(arq);
}

/** Anéis do shapefile → MultiPolygon: horário abre polígono, anti-horário é buraco. */
function paraGeo(aneis) {
  const area = (a) => a.reduce((s, [x1, y1], i) => { const [x2, y2] = a[(i + 1) % a.length]; return s + (x2 - x1) * (y2 + y1); }, 0);
  const polis = [];
  for (const a of aneis) {
    if (area(a) > 0 || !polis.length) polis.push([a]);
    else polis[polis.length - 1].push(a);
  }
  return { type: "Feature", properties: {}, geometry: { type: "MultiPolygon", coordinates: polis } };
}


const SAIDA = resolve(RAIZ, "public/bairros");
const arqIndice = resolve(SAIDA, "indice.json");
// { UF: { "NOME NO TSE": "/endereço/da/malha.json" } }. Salvador entra fixo:
// o mapa dela é o curado à mão, fora desta pasta.
const indice = existsSync(arqIndice) ? JSON.parse(readFileSync(arqIndice, "utf8")) : {};
indice.BA = { ...(indice.BA ?? {}), SALVADOR: "/salvador-bairros.json" };

for (const uf of ufs) {
  const cidade = CAPITAIS[uf];
  const fonte = FONTES[uf] ?? FONTE_PADRAO;
  const m = malha(fonte.arq);
  const doMun = [];
  m.atributos.forEach((a, i) => {
    if (a.CD_MUN.startsWith(COD_UF[uf]) && chave(a.NM_MUN) === chave(cidade)) {
      const f = lerForma(m.shp, m.shx, i);
      if (f) doMun.push({ a, f });
    }
  });
  if (doMun.length < 2) {
    console.log(`${uf} ${cidade}: o IBGE não tem bairros desta cidade`);
    continue;
  }
  const nomeDe = (a) => (fonte.limpar ? a[fonte.campo].replace(fonte.limpar, "") : a[fonte.campo]);
  const feats = doMun.map(({ a, f }) => ({ ...paraGeo(f), properties: { nome: nomeDe(a) } }));
  const fc = { type: "FeatureCollection", features: feats };

  // Largura fixa de 900, altura pela proporção da cidade (como Salvador).
  const W = 900;
  const proj0 = geoMercator().fitWidth(W, fc);
  const [[, y0], [, y1]] = geoPath(proj0).bounds(fc);
  const H = Math.round(Math.min(1100, Math.max(500, y1 - y0)));
  const proj = geoMercator().fitSize([W, H], fc);
  const caminho = geoPath(proj);

  const bairros = feats.map((f) => {
    const partes = [];
    for (const poli of f.geometry.coordinates)
      for (const anel of poli) {
        let ultimo = null;
        const pts = [];
        for (const c of anel) {
          const [x, y] = proj(c);
          // Descarta ponto a menos de 0,6 do anterior: a malha do IBGE tem
          // detalhe muito além do que a tela mostra, e o arquivo ficaria pesado.
          if (ultimo && Math.hypot(x - ultimo[0], y - ultimo[1]) < 0.6) continue;
          pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
          ultimo = [x, y];
        }
        if (pts.length >= 3) partes.push(pts.join(" "));
      }
    const [cx, cy] = caminho.centroid(f);
    return { nome: f.properties.nome, cx: +cx.toFixed(1), cy: +cy.toFixed(1), area: +caminho.area(f).toFixed(1), partes };
  });

  // Locais de votação → bairro, pela coordenada, nos três anos.
  const locais = {};
  let semCoord = 0, fora = 0, total = 0, porNome = 0;
  // Sem coordenada (Manaus, Belém, Macapá, Porto Velho, Boa Vista não têm
  // nenhuma), o bairro sai do nome que o TSE escreve — se for igual ao do
  // desenho, ignorando acento, caixa e qualificativo ("(VENDA NOVA - PARTE)").
  const porChaveNome = new Map(feats.map((f) => [chave(f.properties.nome), f.properties.nome]));
  const nomeTseParaDesenho = (b) => {
    if (!b) return null;
    const k = chave(b), enxuto = chave(b.replace(/\s*\(.*\)\s*$/, "").replace(/\s+-\s+PARTE.*$/i, ""));
    return porChaveNome.get(k) ?? porChaveNome.get(enxuto) ?? null;
  };
  for (const ano of [2022, 2024, 2026]) {
    const pasta = resolve(RAIZ, ".cache/eleicao-arquivos", String(ano), "locais", uf);
    if (!existsSync(resolve(pasta, "indice.json"))) continue;
    const idx = JSON.parse(readFileSync(resolve(pasta, "indice.json"), "utf8"));
    const nomeTse = Object.keys(idx).find((n) => chave(n) === chave(cidade));
    if (!nomeTse) continue;
    const arq = JSON.parse(readFileSync(resolve(pasta, `${idx[nomeTse]}.json`), "utf8"));
    for (const [zona, nr, , bairroTse, , lat, lon] of arq.l) {
      const k = `${zona}_${nr}`;
      if (locais[k]) continue;
      total++;
      const dentro = lat !== null && lon !== null ? feats.find((f) => geoContains(f, [lon, lat])) : null;
      if (dentro) { locais[k] = dentro.properties.nome; continue; }
      const pelo = nomeTseParaDesenho(bairroTse);
      if (pelo) { locais[k] = pelo; porNome++; continue; }
      if (lat === null || lon === null) semCoord++;
      else fora++;
    }
  }

  mkdirSync(resolve(SAIDA, uf), { recursive: true });
  const nomeArq = chave(cidade).replace(/ /g, "-");
  const json = JSON.stringify({ w: W, h: H, unidade: fonte.unidade, bairros, locais });
  writeFileSync(resolve(SAIDA, uf, `${nomeArq}.json`), json);
  indice[uf] = { ...(indice[uf] ?? {}), [cidade]: `/bairros/${uf}/${nomeArq}.json` };
  console.log(
    `${uf} ${cidade}: ${bairros.length} × ${fonte.unidade}, ${(json.length / 1024).toFixed(0)} KB · locais: ${total}, ` +
      `${Object.keys(locais).length} no mapa (${porNome} pelo nome), ${semCoord} sem coordenada nem nome, ${fora} fora dos bairros`,
  );
}
writeFileSync(arqIndice, JSON.stringify(indice));
