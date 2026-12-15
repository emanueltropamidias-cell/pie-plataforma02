/**
 * Para onde mandar a pessoa depois de entrar — só caminho DENTRO do ManuFlow.
 *
 * Usado pela tela de login (`?proximo=`) e pelo retorno do Supabase
 * (`/auth/callback?next=`). Uma regra só, nos dois lugares: em 15/12/2026 a
 * tela de login conferia e o callback não, e `?next=.golpe.com` virava
 * `https://www.manuflow.site.golpe.com` — a pessoa entrava e caía fora.
 *
 * Recusa: o que não começa com "/", "//site" e "/\site" (o navegador lê os
 * dois como outro domínio) e qualquer caractere de controle.
 */
export function destinoSeguro(d: string | null | undefined, padrao = "/estrategia"): string {
  if (!d || !d.startsWith("/") || d.startsWith("//") || d.startsWith("/\\")) return padrao;
  if (/[\u0000-\u001f\u007f]/.test(d)) return padrao;
  return d;
}
