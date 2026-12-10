// Identidade do ManuFlow num lugar só.
//
// Até 10/12/2026 isto era `candidato.ts`: a plataforma nasceu para uma campanha
// e cada instalação dizia de quem era. Virou um site público, de um dono só.

export const SITE = {
  nome: "ManuFlow",
  descricao: "Dados eleitorais do Brasil, abertos para todo mundo.",
  /** Endereço público, sem barra no fim. */
  url: (process.env.NEXT_PUBLIC_SITE_URL?.trim() || "https://manuflow.site").replace(/\/+$/, ""),
  /** Imagem de prévia quando o link é compartilhado, e fundo do login. */
  capa: "/marca/manuflow/capa.jpg",
  /** Canal de contato sobre dados pessoais (LGPD). Vazio = ainda não definido. */
  contato: process.env.NEXT_PUBLIC_CONTATO_EMAIL?.trim() ?? "",
} as const;

/** Estado aberto quando nada foi escolhido. */
export const UF_INICIAL = "BA";
