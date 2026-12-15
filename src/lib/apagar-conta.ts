import { createClient as criarServico, type SupabaseClient } from "@supabase/supabase-js";

// Apagar uma conta — um caminho só para os dois gestos que existem:
//   · o administrador exclui alguém     (/api/equipe/excluir)
//   · a pessoa exclui a própria conta   (/api/conta/excluir — direito da LGPD)
//
// Roda só no servidor, com a chave de serviço: apagar login não é algo que a
// chave pública faça.

export function servicoSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return url && chave ? criarServico(url, chave, { auth: { persistSession: false } }) : null;
}

export type ContaAlvo = { id: string; nome: string | null; email: string | null; role: string; status: string };

/** A conta, ou um erro pronto para a tela. Barra o último administrador ativo. */
export async function conferirExclusao(
  admin: SupabaseClient,
  id: string,
): Promise<{ perfil: ContaAlvo } | { erro: string; status: number }> {
  const { data: perfil } = await admin
    .from("profiles")
    .select("id, nome, email, role, status")
    .eq("id", id)
    .maybeSingle();
  if (!perfil) return { erro: "Conta não encontrada.", status: 404 };

  // O último admin não sai: sem administrador, ninguém mais gerencia contas.
  if (perfil.role === "admin") {
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("status", "ativo");
    if ((count ?? 0) <= 1)
      return { erro: "Esta é a última conta de administrador ativa. Promova outra antes.", status: 400 };
  }
  return { perfil: perfil as ContaAlvo };
}

/** Apaga o login e o perfil. Devolve a mensagem de erro, ou null. */
export async function apagarConta(admin: SupabaseClient, id: string): Promise<string | null> {
  const { error } = await admin.auth.admin.deleteUser(id);
  if (error) return `Não consegui excluir o login: ${error.message}`;
  // Explícito, porque não dá para contar com o efeito em cascata: se `profiles`
  // não tiver `on delete cascade`, a pessoa sumiria do login e continuaria na
  // lista — o que é pior que não ter apagado.
  await admin.from("profiles").delete().eq("id", id);
  return null;
}
