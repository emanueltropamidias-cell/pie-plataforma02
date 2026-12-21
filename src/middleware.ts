import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Mantém a sessão renovada entre as páginas.

/**
 * Quem está logado — com teto de paciência.
 *
 * `getUser()` é uma ida à rede ao servidor de autenticação. Quando ele
 * engasga, esta chamada fica pendurada e leva o middleware junto; a Vercel
 * corta em 25s e a plataforma inteira devolve 504.
 *
 * 2,5s é folga larga: a resposta saudável leva menos de 200ms.
 */
async function usuarioDaSessao(
  supabase: ReturnType<typeof createServerClient>,
): Promise<{ user: { id: string } | null; authExpirou: boolean }> {
  let alarme: ReturnType<typeof setTimeout> | undefined;
  try {
    const r = await Promise.race([
      supabase.auth.getUser(),
      new Promise<never>((_, rejeitar) => {
        alarme = setTimeout(() => rejeitar(new Error("auth-lenta")), 2500);
      }),
    ]);
    return { user: r.data.user, authExpirou: false };
  } catch {
    return { user: null, authExpirou: true };
  } finally {
    if (alarme) clearTimeout(alarme);
  }
}

/** Caminhos que visitante sem login pode abrir. Todo o resto pede login. */
const PUBLICOS = ["/login", "/pendente", "/privacidade", "/candidato", "/auth", "/api"];
const ARQUIVOS_PUBLICOS = /^\/(robots\.txt|sitemap.*\.xml|icon\.svg|opengraph-image.*|manifest.*)$/;

function caminhoPublico(caminho: string): boolean {
  if (caminho === "/" || ARQUIVOS_PUBLICOS.test(caminho)) return true;
  return PUBLICOS.some((p) => caminho === p || caminho.startsWith(p + "/"));
}

export async function middleware(request: NextRequest) {
  // ── VISITANTE SEM LOGIN EM PÁGINA PÚBLICA: NADA A CONFERIR ───────────────
  //
  // Em 20/12/2026 a conta da Vercel foi pausada por estourar o processamento
  // do plano gratuito: robôs de busca abriram centenas de milhares de páginas
  // de candidato, e cada abertura passava por aqui e ia ao servidor de
  // autenticação perguntar quem era — para um robô, que nunca tem sessão.
  // Sem cookie de sessão não há sessão para renovar nem usuário para ler.
  const caminhoPedido = request.nextUrl.pathname;
  const temSessao = request.cookies.getAll().some((c) => /^sb-.*-auth-token/.test(c.name));
  if (!temSessao && caminhoPublico(caminhoPedido)) {
    const resposta = NextResponse.next({ request });
    resposta.headers.set("x-caminho", caminhoPedido);
    return resposta;
  }

  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // UMA vez por requisição, e o resultado é reaproveitado embaixo. É uma
  // chamada de REDE ao servidor de autenticação, não uma conta local.
  //
  // ── AUTENTICAÇÃO LENTA NÃO PODE DERRUBAR A PLATAFORMA INTEIRA ─────────────
  //
  // Esta é a linha que produziu o 504 de 12/09 e de novo em 14/09, às 10h35,
  // com a equipe toda trabalhando:
  //
  //     504 GATEWAY_TIMEOUT · MIDDLEWARE_INVOCATION_TIMEOUT
  //
  // Quando o serviço de autenticação do Supabase fica lento (medido: 4,7s →
  // 15,7s → sem resposta), o middleware fica esperando. A Vercel corta em 25s
  // e devolve 504 — para TODA página, inclusive as que nem dependem de login.
  // Uma peça lenta derrubava o prédio.
  //
  // Agora ele desiste em 2,5 segundos e segue sem saber quem é. Isso é seguro
  // porque o middleware NÃO é a tranca: no domínio principal ele apenas lê o
  // usuário e põe um cabeçalho; quem barra visitante é a própria página, que
  // faz a sua verificação, e o RLS do banco por baixo. Sem o nome de quem
  // entrou, o pior que acontece é a pessoa ver a tela de login.
  //
  // Lento vira degradado, não vira queda.
  const { user, authExpirou } = await usuarioDaSessao(supabase);

  const caminho = request.nextUrl.pathname;

  // ── TRANCA NA PORTA, ANTES DA PÁGINA ────────────────────────────────────
  //
  // O layout de (app) manda visitante para o login, mas no Next 16 a página
  // renderiza EM PARALELO com o layout: a resposta 307 já saía com os dados
  // da tela no corpo (medido em 15/12: /noticias entregava 362 KB a quem não
  // tinha login). Aqui o visitante é barrado antes de qualquer página rodar.
  //
  // Lista do que é público, e não do que é fechado: tela nova nasce trancada.
  // Com a autenticação lenta, o critério cai para "tem cookie de sessão?" —
  // quem tem cookie segue e é conferido pelo layout e pelo RLS, como antes.
  const temCookieDeSessao = request.cookies.getAll().some((c) => /^sb-.*-auth-token/.test(c.name));
  const barrado = authExpirou ? !temCookieDeSessao : !user;
  if (barrado && !caminhoPublico(caminho)) {
    const destino = request.nextUrl.clone();
    destino.pathname = "/login";
    destino.search = caminho !== "/" ? `?proximo=${encodeURIComponent(caminho)}` : "";
    return NextResponse.redirect(destino);
  }

  // O caminho viaja num cabeçalho porque o layout do servidor não o enxerga
  // sozinho: é ele que devolve quem caiu no login para onde ia.
  if (authExpirou) supabaseResponse.headers.set("x-auth-lenta", "1");
  supabaseResponse.headers.set("x-caminho", caminho);
  return supabaseResponse;
}

export const config = {
  matcher: [
    // Arquivos estáticos (imagem e áudio) e /api/versao não passam por aqui:
    // não há sessão para renovar e cada passagem custaria uma ida ao servidor
    // de autenticação.
    "/((?!_next/static|_next/image|favicon.ico|api/versao|.*\\.(?:svg|png|jpg|jpeg|gif|webp|wav|mp3|ogg|m4a)$).*)",
  ],
};
