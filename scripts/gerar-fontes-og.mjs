// Gera src/lib/fontes-og.ts com as fontes da imagem de compartilhamento
// embutidas em base64. Rodar: node scripts/gerar-fontes-og.mjs
//
// Por quê: na Cloudflare (desde 21/12/2026) o servidor não tem disco — o
// readFile de assets/fontes dava "no such file" e a imagem saía com erro 500.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const b64 = (peso) => readFileSync(join(raiz, `assets/fontes/InterTight-${peso}.ttf`)).toString("base64");
const saida = `// GERADO por scripts/gerar-fontes-og.mjs a partir de assets/fontes. Não editar.
// Fontes da imagem de compartilhamento (Inter Tight 500 e 800, recortadas).

const deBase64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)).buffer;

export const interTight500 = () => deBase64("${b64(500)}");
export const interTight800 = () => deBase64("${b64(800)}");
`;
writeFileSync(join(raiz, "src/lib/fontes-og.ts"), saida);
console.log("src/lib/fontes-og.ts gerado");
