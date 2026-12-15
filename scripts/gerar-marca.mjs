// Gera os arquivos da marca a partir do desenho em
// src/components/marca/logo-manuflow.tsx (fonte única).
//
//   node scripts/gerar-marca.mjs
//
// Escreve: src/app/icon.svg (ícone da aba), public/marca/manuflow/simbolo.svg,
// public/marca/manuflow/logo.svg (claro), public/marca/manuflow-cor.svg (claro)
// e public/marca/manuflow-branca.svg (para fundo escuro).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const fonte = fs.readFileSync(path.join(raiz, "src/components/marca/logo-manuflow.tsx"), "utf8");
const pega = (nome) => {
  const m = fonte.match(new RegExp(`export const ${nome} = ("?)([^";]+)\\1;`));
  if (!m) throw new Error(`Constante ${nome} não encontrada em logo-manuflow.tsx`);
  return m[2];
};
const COR = pega("MARCA_COR"), PINO = pega("MARCA_PINO"), M = pega("MARCA_M"), TRACO = pega("MARCA_M_TRACO"), TRACO_ICONE = pega("MARCA_M_TRACO_ICONE");

const simbolo = (pino, letra, traco = TRACO) =>
  `<path d="${PINO}" fill="${pino}"/><path d="${M}" fill="none" stroke="${letra}" stroke-width="${traco}" stroke-linecap="round" stroke-linejoin="round"/>`;

const icone = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">${simbolo(COR, "#FFFFFF")}</svg>\n`;
// Ícone da aba: traço mais grosso e, em navegador escuro, pino branco com M petróleo.
const iconeAba = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><style>.p{fill:${COR}}.m{stroke:#FFFFFF}@media (prefers-color-scheme: dark){.p{fill:#FFFFFF}.m{stroke:${COR}}}</style><path class="p" d="${PINO}"/><path class="m" d="${M}" fill="none" stroke-width="${TRACO_ICONE}" stroke-linecap="round" stroke-linejoin="round"/></svg>\n`;

// Símbolo + nome. O nome usa Inter Tight quando instalada; senão, a sans do sistema.
const logo = (pino, letra, texto) => `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="72" viewBox="0 0 300 72">
  <g transform="translate(4 4)">${simbolo(pino, letra)}</g>
  <text x="78" y="50" font-family="'Inter Tight', Inter, system-ui, sans-serif" font-size="40" letter-spacing="-1.6" fill="${texto}"><tspan font-weight="800">Manu</tspan><tspan font-weight="300" fill-opacity="0.7">Flow</tspan></text>
</svg>\n`;

const saidas = {
  "src/app/icon.svg": iconeAba,
  "public/marca/manuflow/simbolo.svg": icone,
  "public/marca/manuflow/logo.svg": logo(COR, "#FFFFFF", "#16201F"),
  "public/marca/manuflow-cor.svg": logo(COR, "#FFFFFF", "#16201F"),
  "public/marca/manuflow-branca.svg": logo("#FFFFFF", COR, "#FFFFFF"),
};
for (const [arq, conteudo] of Object.entries(saidas)) {
  fs.writeFileSync(path.join(raiz, arq), conteudo);
  console.log("escrito", arq);
}
