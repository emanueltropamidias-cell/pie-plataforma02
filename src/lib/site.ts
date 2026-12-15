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
  /**
   * Suporte e canal de dados pessoais (LGPD) — definido em 15/12/2026.
   * Aparece no rodapé/contato da página inicial e na de privacidade. A variável
   * de ambiente só existe para trocar sem mexer no código.
   */
  contato: process.env.NEXT_PUBLIC_CONTATO_EMAIL?.trim() || "manuflow.contato@gmail.com",
} as const;

/** Estado aberto quando nada foi escolhido. */
export const UF_INICIAL = "BA";
