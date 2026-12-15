import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { bancoServico, liberarPlanilha, temAcessoPlanilha } from "@/lib/acesso-planilha";
import { ErroAsaas, PAGO, PRECO_PLANILHA, cpfValido, criarCliente, criarCobrancaPlanilha, lerCobranca, qrDaCobranca } from "@/lib/asaas";

// Planilha paga (R$ 67, Pix pelo Asaas).
//
//   GET  → { liberado, preco, pendente? }   a tela pergunta se pode baixar
//   POST { nome, cpf } → { pendente }       gera o Pix de quem quer comprar
//
// "pendente" = a última cobrança ainda em aberto, com o QR. Se o webhook do
// Asaas se perder, o GET pergunta ao Asaas se ela foi paga e libera na hora:
// quem pagou nunca fica preso esperando um aviso que não veio.

export const dynamic = "force-dynamic";

type Pendente = { id: string; imagem: string; copiaECola: string; expira: string };

async function usuario() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  return { supabase, user };
}

async function pendenteDe(userId: string): Promise<Pendente | "pago" | null> {
  const db = bancoServico();
  const { data: p } = await db
    .from("pagamentos")
    .select("id, status, criado_em")
    .eq("user_id", userId)
    .eq("tipo", "planilha")
    .order("criado_em", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!p) return null;
  // Cobrança vence em 24 h; mais velha que isso, a pessoa gera outra.
  if (Date.now() - new Date(p.criado_em).getTime() > 24 * 3600 * 1000) return null;
  const agora = await lerCobranca(p.id);
  if (PAGO.has(agora.status)) {
    await liberarPlanilha(p.id, userId, agora.status);
    return "pago";
  }
  if (agora.status !== "PENDING") return null;
  return { id: p.id, ...(await qrDaCobranca(p.id)) };
}

export async function GET() {
  const { supabase, user } = await usuario();
  if (!user) return NextResponse.json({ erro: "Entre na sua conta." }, { status: 401 });
  if (await temAcessoPlanilha(supabase, user.id)) return NextResponse.json({ liberado: true, preco: PRECO_PLANILHA });
  try {
    const pendente = await pendenteDe(user.id);
    if (pendente === "pago") return NextResponse.json({ liberado: true, preco: PRECO_PLANILHA });
    return NextResponse.json({ liberado: false, preco: PRECO_PLANILHA, pendente });
  } catch (e) {
    // Sem Asaas configurado ou fora do ar: a tela ainda sabe que não está liberado.
    console.error("planilha GET:", e instanceof Error ? e.message : e);
    return NextResponse.json({ liberado: false, preco: PRECO_PLANILHA, pendente: null });
  }
}

export async function POST(request: Request) {
  const { supabase, user } = await usuario();
  if (!user) return NextResponse.json({ erro: "Entre na sua conta." }, { status: 401 });
  if (await temAcessoPlanilha(supabase, user.id)) return NextResponse.json({ liberado: true });

  const corpo = (await request.json().catch(() => ({}))) as { nome?: string; cpf?: string };
  const nome = (corpo.nome ?? "").trim().slice(0, 120);
  const cpf = (corpo.cpf ?? "").replace(/\D/g, "");
  if (nome.split(/\s+/).length < 2) return NextResponse.json({ erro: "Escreva o nome completo." }, { status: 400 });
  if (!cpfValido(cpf)) return NextResponse.json({ erro: "Esse CPF não é válido. Confira os números." }, { status: 400 });

  try {
    const aberta = await pendenteDe(user.id);
    if (aberta === "pago") return NextResponse.json({ liberado: true });
    if (aberta) return NextResponse.json({ liberado: false, pendente: aberta });

    const db = bancoServico();
    // Mesmo cliente do Asaas nas próximas tentativas (o CPF não é guardado aqui).
    const { data: antiga } = await db.from("pagamentos").select("cliente_asaas").eq("user_id", user.id).limit(1).maybeSingle();
    const cliente = antiga?.cliente_asaas ?? (await criarCliente(nome, cpf, user.email));
    const cobranca = await criarCobrancaPlanilha(cliente, user.id);
    const { error } = await db.from("pagamentos").insert({
      id: cobranca.id,
      user_id: user.id,
      tipo: "planilha",
      valor: cobranca.value,
      status: cobranca.status,
      cliente_asaas: cliente,
    });
    if (error) throw new Error(`gravar cobrança: ${error.message}`);
    return NextResponse.json({ liberado: false, pendente: { id: cobranca.id, ...(await qrDaCobranca(cobranca.id)) } });
  } catch (e) {
    const msg = e instanceof ErroAsaas ? e.message : "Não consegui gerar o Pix agora. Tente de novo em instantes.";
    console.error("planilha POST:", e instanceof Error ? e.message : e);
    return NextResponse.json({ erro: msg }, { status: 502 });
  }
}
