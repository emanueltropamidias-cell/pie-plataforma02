import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { bancoServico, liberarPlanilha } from "@/lib/acesso-planilha";
import { PAGO } from "@/lib/asaas";

// Aviso de pagamento do Asaas.
//
// O Asaas manda o token cadastrado no webhook no header `asaas-access-token`.
// Sem ele igual a ASAAS_WEBHOOK_TOKEN, nada acontece: é o que impede alguém de
// chamar esta rota fingindo que pagou. O token NÃO é a chave da API (a própria
// documentação pede que sejam diferentes).
//
// Entrega "pelo menos uma vez": o mesmo evento pode chegar de novo. O id do
// evento entra em asaas_eventos antes de qualquer efeito; repetido, só confirma.
// Responder 200 rápido também importa: erro repetido faz o Asaas pausar a fila.

export const dynamic = "force-dynamic";

function tokenConfere(recebido: string | null) {
  const esperado = process.env.ASAAS_WEBHOOK_TOKEN;
  if (!esperado || !recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

type Evento = {
  id?: string;
  event?: string;
  payment?: { id?: string; status?: string; externalReference?: string | null };
};

export async function POST(request: Request) {
  if (!tokenConfere(request.headers.get("asaas-access-token"))) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  const ev = (await request.json().catch(() => null)) as Evento | null;
  if (!ev?.id || !ev.event) return NextResponse.json({ ok: true, ignorado: "sem id" });

  const db = bancoServico();
  const { error: repetido } = await db.from("asaas_eventos").insert({ id: ev.id, tipo: ev.event });
  // Chave duplicada = já processado.
  if (repetido) return NextResponse.json({ ok: true, repetido: true });

  const pg = ev.payment;
  if (!pg?.id || !pg.status) return NextResponse.json({ ok: true });

  // Só cobrança que nós mesmos criamos (está em pagamentos) e do mesmo usuário
  // que o Asaas devolve em externalReference.
  const { data: nosso } = await db.from("pagamentos").select("user_id").eq("id", pg.id).maybeSingle();
  if (!nosso || (pg.externalReference && pg.externalReference !== nosso.user_id)) {
    return NextResponse.json({ ok: true, ignorado: "cobrança desconhecida" });
  }

  if (PAGO.has(pg.status)) await liberarPlanilha(pg.id, nosso.user_id, pg.status);
  else await db.from("pagamentos").update({ status: pg.status }).eq("id", pg.id);

  return NextResponse.json({ ok: true });
}
