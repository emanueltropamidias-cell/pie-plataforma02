import { createClient } from "@/lib/supabase/server";
import { Cabecalho } from "@/components/ui/pagina";
import { CaixaSugestoes, type Sugestao } from "@/components/sugestoes/caixa-sugestoes";

// Sugestões de quem usa o ManuFlow (tabela `sugestoes`, migração 0067).
// A pessoa vê as dela; o administrador vê todas e responde. Quem decide o que
// cada um enxerga é o RLS — esta página só pede tudo e mostra o que vier.

export const metadata = { title: "Sugestões · ManuFlow" };

export default async function SugestoesPage({
  searchParams,
}: {
  searchParams: Promise<{ tela?: string }>;
}) {
  const { tela } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: eu } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user?.id ?? "")
    .maybeSingle();
  const admin = eu?.role === "admin" && eu?.status === "ativo";

  const { data, error } = await supabase
    .from("sugestoes")
    .select("id, user_id, tipo, texto, tela, situacao, resposta, criada_em, atualizada_em")
    .order("criada_em", { ascending: false })
    .limit(300);

  // Tabela ainda não criada no banco (0067 pendente): a tela avisa em vez de quebrar.
  const semTabela = error?.code === "PGRST205" || error?.code === "42P01";

  // Para o admin, quem mandou cada uma.
  let autores: Record<string, string> = {};
  if (admin && data?.length) {
    const ids = [...new Set(data.map((s) => s.user_id as string))];
    const { data: perfis } = await supabase.from("profiles").select("id, nome, email").in("id", ids);
    autores = Object.fromEntries((perfis ?? []).map((p) => [p.id, (p.nome || p.email || "—") as string]));
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-5 py-8 sm:px-8 sm:py-10">
      <Cabecalho
        sobretitulo="Conta"
        titulo="Sugestões"
        descricao={
          admin
            ? "Tudo o que as pessoas mandaram. Mude a situação e responda — quem mandou vê a resposta aqui."
            : "Viu algo errado ou teve uma ideia? Conte aqui. Você acompanha cada sugestão nesta mesma tela."
        }
      />
      <CaixaSugestoes
        sugestoes={(data ?? []) as Sugestao[]}
        admin={admin}
        meuId={user?.id ?? ""}
        autores={autores}
        semTabela={semTabela}
        telaInicial={tela?.slice(0, 200) ?? ""}
      />
    </div>
  );
}
