import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppSidebar } from "@/components/app-sidebar";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // Toda a área logada é protegida. Quem cai fora volta para onde ia depois
  // de entrar (o caminho vem do middleware, no cabeçalho x-caminho).
  if (!user) {
    const ia = (await headers()).get("x-caminho");
    redirect(ia && ia !== "/" ? `/login?proximo=${encodeURIComponent(ia)}` : "/login");
  }

  // Trava de aprovação: conta precisa estar "ativa".
  //
  // Só a ausência da TABELA libera a passagem — isso existe para não trancar
  // ninguém de fora enquanto a migração não rodou. Ausência da LINHA agora
  // bloqueia: antes ela passava direto, e quem entrasse por um caminho que não
  // cria perfil (login social, por exemplo) caía dentro da plataforma inteira
  // sem aprovação de ninguém e sem aparecer na lista de usuários do admin.
  //
  // Qualquer OUTRO erro tranca. Antes bastava a consulta falhar — RLS negando,
  // timeout, banco fora do ar — para a trava virar passe livre, porque um erro
  // qualquer zerava a condição inteira. Agora só o código de tabela inexistente
  // (42P01 / PGRST205) passa; o resto cai em /pendente.
  const { data: perfil, error: perfilErro } = await supabase
    .from("profiles")
    .select("status, role")
    .eq("id", user.id)
    .maybeSingle();

  const tabelaNaoExiste =
    perfilErro?.code === "42P01" || perfilErro?.code === "PGRST205";

  if (!tabelaNaoExiste && perfil?.status !== "ativo") redirect("/pendente");

  // ── A ALTURA MORA AQUI, E ISSO IMPORTA NO CELULAR ──────────────────────────
  //
  // `h-dvh` + `overflow-y-auto` no <main> faz duas coisas ao mesmo tempo:
  //
  //   · a tela nunca passa da altura do aparelho, então a página em si NÃO
  //     rola — quem rola é o conteúdo, por dentro;
  //   · e uma tela que se declara `h-full`, como a caixa de entrada, recebe
  //     exatamente o espaço que sobra.
  //
  // Antes era `min-h-dvh` com `pt-14`: a barra do celular empurrava 56px para
  // baixo e a caixa pedia a tela INTEIRA em cima disso. Dava tela + 56px, a
  // página inteira balançava, e o campo de escrever caía abaixo da dobra
  // justamente quando o teclado subia.
  return (
    <div className="area-app fundo-app flex h-dvh bg-tinta-50">
      <AppSidebar userEmail={user.email} papel={perfil?.role ?? undefined} />
      <main className="folha-app h-dvh min-w-0 flex-1 overflow-y-auto pt-14 md:pt-0">
        {children}
      </main>
    </div>
  );
}
