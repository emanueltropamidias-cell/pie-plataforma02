import { createClient as criarServico, type SupabaseClient } from "@supabase/supabase-js";

// Quem pode baixar planilha: quem pagou (tabela acesso_planilha, migração 0063)
// e os administradores. A mesma regra vale na rota que entrega o CSV e na tela,
// que só decide se mostra o botão de baixar ou o de comprar.

export async function temAcessoPlanilha(supabase: SupabaseClient, userId: string) {
  const [{ data: acesso }, { data: perfil }] = await Promise.all([
    supabase.from("acesso_planilha").select("user_id").eq("user_id", userId).maybeSingle(),
    supabase.from("profiles").select("role").eq("id", userId).maybeSingle(),
  ]);
  return !!acesso || perfil?.role === "admin";
}

/**
 * Cliente com a chave de serviço: passa por cima da RLS. Só para o que nenhum
 * usuário pode fazer sozinho — registrar cobrança e liberar acesso.
 */
export function bancoServico() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) throw new Error("Falta SUPABASE_SERVICE_ROLE_KEY na Vercel.");
  return criarServico(url, chave, { auth: { persistSession: false } });
}

/** Libera o acesso de quem pagou. Idempotente: pagar (ou avisar) duas vezes não quebra nada. */
export async function liberarPlanilha(pagamentoId: string, userId: string, status: string) {
  const db = bancoServico();
  await db.from("pagamentos").update({ status, pago_em: new Date().toISOString() }).eq("id", pagamentoId);
  await db.from("acesso_planilha").upsert({ user_id: userId, pagamento_id: pagamentoId }, { onConflict: "user_id", ignoreDuplicates: true });
}
