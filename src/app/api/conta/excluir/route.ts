import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apagarConta, conferirExclusao, servicoSupabase } from "@/lib/apagar-conta";

// A pessoa exclui a PRÓPRIA conta (Configurações → Excluir minha conta).
// Direito do titular pela LGPD, prometido na página de privacidade.
//
// Só apaga quem está logado, e só a si mesmo: o id vem da sessão, nunca do
// corpo. O corpo traz o e-mail digitado como confirmação — o mesmo da sessão,
// ou nada acontece.

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  let corpo: { confirmacao?: string };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
  }
  const digitado = (corpo.confirmacao ?? "").trim().toLowerCase();
  if (!digitado || digitado !== (user.email ?? "").toLowerCase())
    return NextResponse.json({ erro: "Digite o seu e-mail exatamente como aparece para confirmar." }, { status: 400 });

  const admin = servicoSupabase();
  if (!admin) return NextResponse.json({ erro: "Falta SUPABASE_SERVICE_ROLE_KEY na Vercel." }, { status: 500 });

  const conferido = await conferirExclusao(admin, user.id);
  if ("erro" in conferido) return NextResponse.json({ erro: conferido.erro }, { status: conferido.status });

  const erro = await apagarConta(admin, user.id);
  if (erro) return NextResponse.json({ erro }, { status: 500 });

  // A sessão do navegador ainda aponta para um login que não existe mais.
  await supabase.auth.signOut();
  return NextResponse.json({ ok: true });
}
