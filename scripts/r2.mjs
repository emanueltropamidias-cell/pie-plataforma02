// Envio para o Cloudflare R2, onde moram os arquivos públicos da Estratégia.
//
// ── POR QUE O R2, E NÃO O STORAGE DO SUPABASE ───────────────────────────────
//
// Em 10/12/2026 o Supabase gratuito bloqueou o projeto INTEIRO (login
// incluso) por passar de 1 GB de arquivos. Os arquivos de eleição eram ~660 MB
// disso, e o índice deles (`storage.objects`, 89 mil linhas) ocupava mais
// 115 MB do banco de 0,5 GB. O R2 gratuito dá 10 GB e não cobra por download.
//
// Credenciais em `.env.r2.local` (fora do git):
//
//   R2_URL_PUBLICA        https://pub-….r2.dev  (a mesma vai para a Vercel
//                         como NEXT_PUBLIC_ELEICAO_URL)
//   R2_ACCESS_KEY_ID      token "Leitura e gravação de objetos" do bucket
//   R2_SECRET_ACCESS_KEY
//   R2_ENDPOINT           https://<conta>.r2.cloudflarestorage.com
//
// Assinatura AWS v4 escrita à mão para não trazer o SDK da AWS (dezenas de
// pacotes) só para um PUT.

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import crypto from "node:crypto";

export const BUCKET_R2 = "manuflow-eleicao";

export function lerR2(raiz) {
  const env = {};
  try {
    for (const l of readFileSync(resolve(raiz, ".env.r2.local"), "utf8").split(/\r?\n/)) {
      const i = l.indexOf("=");
      if (i > 0 && !l.trimStart().startsWith("#"))
        env[l.slice(0, i).trim()] = l.slice(i + 1).trim().replace(/^["']|["']$/g, "");
    }
  } catch {
    /* tratado abaixo */
  }
  const faltam = ["R2_URL_PUBLICA", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_ENDPOINT"].filter(
    (k) => !env[k],
  );
  if (faltam.length) {
    console.error(`\n.env.r2.local sem ${faltam.join(", ")}. Nada foi enviado.\n`);
    process.exit(1);
  }
  return env;
}

const sha = (d) => crypto.createHash("sha256").update(d).digest("hex");
const hmac = (k, d) => crypto.createHmac("sha256", k).update(d).digest();

/** Grava `corpo` em `chave` do bucket. Devolve o status HTTP. */
export async function putR2(env, chave, corpo, tipo = "application/json") {
  const host = new URL(env.R2_ENDPOINT).host;
  const uri = `/${BUCKET_R2}/${chave.split("/").map(encodeURIComponent).join("/")}`;
  const amz = new Date().toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dia = amz.slice(0, 8);
  const hashCorpo = sha(corpo);
  const cabecalhos = {
    "cache-control": "public, max-age=3600",
    "content-type": tipo,
    host,
    "x-amz-content-sha256": hashCorpo,
    "x-amz-date": amz,
  };
  const nomes = Object.keys(cabecalhos).sort();
  const canonico = [
    "PUT",
    uri,
    "",
    nomes.map((n) => `${n}:${cabecalhos[n]}\n`).join(""),
    nomes.join(";"),
    hashCorpo,
  ].join("\n");
  const escopo = `${dia}/auto/s3/aws4_request`;
  const assinar = ["AWS4-HMAC-SHA256", amz, escopo, sha(canonico)].join("\n");
  const k = hmac(hmac(hmac(hmac(`AWS4${env.R2_SECRET_ACCESS_KEY}`, dia), "auto"), "s3"), "aws4_request");
  const assinatura = crypto.createHmac("sha256", k).update(assinar).digest("hex");
  const { host: _h, ...enviar } = cabecalhos;
  const r = await fetch(`https://${host}${uri}`, {
    method: "PUT",
    body: corpo,
    headers: {
      ...enviar,
      Authorization: `AWS4-HMAC-SHA256 Credential=${env.R2_ACCESS_KEY_ID}/${escopo}, SignedHeaders=${nomes.join(";")}, Signature=${assinatura}`,
    },
  });
  await r.arrayBuffer();
  return r.status;
}
