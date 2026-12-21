import type { MetadataRoute } from "next";
import { headers } from "next/headers";
import { ANOS_ELEICAO } from "@/lib/eleicao-arquivos";
import UFS from "@/lib/ufs.json";

// O que o Google pode ler: as páginas públicas de candidato. A área logada já
// pede login; a API não é página.
//
// Em 20/12/2026 a Vercel pausou a conta: robôs abriram centenas de milhares de
// páginas de candidato em cinco dias. Daí as duas travas abaixo:
// - robôs de IA e de ferramentas de SEO ficam de fora: leem tudo e não trazem
//   visitante;
// - a imagem de compartilhamento não é para buscador: só WhatsApp, Instagram
//   e X precisam dela, e eles a pedem quando alguém manda o link.

export const dynamic = "force-dynamic";

const ROBOS_BARRADOS = [
  "GPTBot",
  "ChatGPT-User",
  "OAI-SearchBot",
  "ClaudeBot",
  "Claude-SearchBot",
  "anthropic-ai",
  "CCBot",
  "Google-Extended",
  "PerplexityBot",
  "Bytespider",
  "Amazonbot",
  "Applebot-Extended",
  "meta-externalagent",
  "FacebookBot",
  "Diffbot",
  "cohere-ai",
  "ImagesiftBot",
  "Omgilibot",
  "AhrefsBot",
  "SemrushBot",
  "MJ12bot",
  "DotBot",
  "PetalBot",
  "DataForSeoBot",
  "BLEXBot",
];

export default async function robots(): Promise<MetadataRoute.Robots> {
  const h = await headers();
  const base = `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const unidades = ["BR", ...UFS.map((u) => u.uf)];
  return {
    rules: [
      { userAgent: ROBOS_BARRADOS, disallow: "/" },
      { userAgent: "*", allow: "/", disallow: ["/api/", "/auth/", "/candidato/*/opengraph-image"] },
    ],
    sitemap: ANOS_ELEICAO.flatMap((ano) => unidades.flatMap((uf) => [0, 1].map((p) => `${base}/candidato/sitemap/${ano}-${uf}-${p}.xml`))),
  };
}
