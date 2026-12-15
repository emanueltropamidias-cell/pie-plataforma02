import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { apagarConta, conferirExclusao, servicoSupabase } from "@/lib/apagar-conta";

// Excluir a conta de alguém (só administrador). Em duas etapas: a primeira
// chamada devolve o nome para a confirmação; a segunda, com `confirmado`, apaga
// o login e o perfil. Ninguém apaga a própria conta nem o último admin ativo.

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ erro: "Não autenticado." }, { status: 401 });

  const { data: eu } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", user.id)
    .maybeSingle();

  if (eu?.role !== "admin" || eu?.status !== "ativo") {
    return NextResponse.json(
      { erro: "Só administrador exclui conta." },
      { status: 403 },
    );
  }

  let corpo: { id?: string; confirmado?: boolean };
  try {
    corpo = await req.json();
  } catch {
    return NextResponse.json({ erro: "Dados inválidos." }, { status: 400 });
  }

  const alvo = corpo.id ?? "";
  if (!alvo) return NextResponse.json({ erro: "Falta o id." }, { status: 400 });

  // Apagar a própria conta derruba quem está apagando no meio do gesto, e
  // deixa a plataforma possivelmente sem administrador.
  if (alvo === user.id) {
    return NextResponse.json(
      { erro: "Você não pode excluir a própria conta." },
      { status: 400 },
    );
  }

  const admin = servicoSupabase();
  if (!admin)
    return NextResponse.json({ erro: "Falta SUPABASE_SERVICE_ROLE_KEY na Vercel." }, { status: 500 });

  const conferido = await conferirExclusao(admin, alvo);
  if ("erro" in conferido)
    return NextResponse.json({ erro: conferido.erro }, { status: conferido.status });
  const { perfil } = conferido;

  // Primeira etapa: só o nome, para a confirmação.
  if (!corpo.confirmado) {
    return NextResponse.json({ previa: true, nome: perfil.nome ?? perfil.email });
  }

  const erro = await apagarConta(admin, alvo);
  if (erro) return NextResponse.json({ erro }, { status: 500 });

  return NextResponse.json({ ok: true, nome: perfil.nome ?? perfil.email });
}
