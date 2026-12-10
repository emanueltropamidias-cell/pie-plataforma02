import { NextResponse } from "next/server";
import { createClient as criarServico } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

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

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const chave = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !chave) {
    return NextResponse.json(
      { erro: "Falta SUPABASE_SERVICE_ROLE_KEY na Vercel." },
      { status: 500 },
    );
  }
  const admin = criarServico(url, chave, { auth: { persistSession: false } });

  const { data: perfil } = await admin
    .from("profiles")
    .select("id, nome, email, role, status")
    .eq("id", alvo)
    .maybeSingle();

  if (!perfil)
    return NextResponse.json(
      { erro: "Conta não encontrada." },
      { status: 404 },
    );

  // O último admin não sai: sem administrador, ninguém aprova conta nova.
  if (perfil.role === "admin") {
    const { count } = await admin
      .from("profiles")
      .select("id", { count: "exact", head: true })
      .eq("role", "admin")
      .eq("status", "ativo");
    if ((count ?? 0) <= 1) {
      return NextResponse.json(
        {
          erro: "Esta é a última conta de administrador ativa. Promova outra antes.",
        },
        { status: 400 },
      );
    }
  }

  // Primeira etapa: só o nome, para a confirmação.─────────────────────────────────────────────────────────────
  if (!corpo.confirmado) {
    return NextResponse.json({ previa: true, nome: perfil.nome ?? perfil.email });
  }

  const { error: erroAuth } = await admin.auth.admin.deleteUser(alvo);
  if (erroAuth) {
    return NextResponse.json(
      { erro: `Não consegui excluir o login: ${erroAuth.message}` },
      { status: 500 },
    );
  }

  // Explícito, porque não dá para contar com o efeito em cascata: se a tabela
  // `profiles` não foi criada com `on delete cascade`, a pessoa sumiria do
  // login e continuaria na lista, o que é pior que não ter apagado.
  await admin.from("profiles").delete().eq("id", alvo);

  return NextResponse.json({ ok: true, nome: perfil.nome ?? perfil.email });
}
