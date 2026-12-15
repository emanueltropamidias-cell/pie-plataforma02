// Asaas: cobrança por Pix da planilha (R$ 67) e QR Code de doação.
//
// Decisão do Emanuel, 15/12/2026: "Eu tenho uma conta no Asaas, então vamos
// usar ela". Recebe no CPF dele.
//
// SÓ NO SERVIDOR (nunca importar de componente "use client"): a chave do Asaas movimenta dinheiro.
// Ela vem de ASAAS_API_KEY (Vercel e .env.asaas.local) e nunca vai para o
// navegador nem para o log.
//
// Documentação usada (docs.asaas.com):
//   POST /customers                 cliente (nome + CPF, exigido para cobrar)
//   POST /payments                  cobrança, billingType PIX
//   GET  /payments/{id}/pixQrCode   QR dinâmico da cobrança (paga uma vez só)
//   webhook PAYMENT_RECEIVED        chega com o token no header asaas-access-token

export const PRECO_PLANILHA = 67;

const BASE = process.env.ASAAS_AMBIENTE === "sandbox" ? "https://api-sandbox.asaas.com/v3" : "https://api.asaas.com/v3";

export class ErroAsaas extends Error {}

async function chamar<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const chave = process.env.ASAAS_API_KEY;
  if (!chave) throw new ErroAsaas("Falta ASAAS_API_KEY na Vercel.");
  const r = await fetch(BASE + caminho, {
    ...init,
    headers: { "Content-Type": "application/json", "User-Agent": "ManuFlow", access_token: chave, ...(init.headers ?? {}) },
    cache: "no-store",
  });
  const corpo = await r.json().catch(() => null);
  if (!r.ok) {
    // A mensagem do Asaas é para gente ("CPF inválido"); o resto do corpo não vai adiante.
    const msg = (corpo as { errors?: { description?: string }[] } | null)?.errors?.[0]?.description;
    throw new ErroAsaas(msg || `Asaas respondeu ${r.status}`);
  }
  return corpo as T;
}

export async function criarCliente(nome: string, cpf: string, email?: string | null) {
  const c = await chamar<{ id: string }>("/customers", {
    method: "POST",
    body: JSON.stringify({ name: nome, cpfCnpj: cpf, email: email || undefined, notificationDisabled: true }),
  });
  return c.id;
}

export async function criarCobrancaPlanilha(cliente: string, userId: string) {
  const amanha = new Date(Date.now() + 24 * 3600 * 1000).toISOString().slice(0, 10);
  return chamar<{ id: string; status: string; value: number }>("/payments", {
    method: "POST",
    body: JSON.stringify({
      customer: cliente,
      billingType: "PIX",
      value: PRECO_PLANILHA,
      dueDate: amanha,
      description: "ManuFlow — acesso às planilhas de dados eleitorais",
      // Volta no webhook: é por ele que se sabe de quem é o pagamento.
      externalReference: userId,
    }),
  });
}

export async function qrDaCobranca(id: string) {
  const q = await chamar<{ encodedImage: string; payload: string; expirationDate: string }>(`/payments/${id}/pixQrCode`);
  return { imagem: `data:image/png;base64,${q.encodedImage}`, copiaECola: q.payload, expira: q.expirationDate };
}

export async function lerCobranca(id: string) {
  return chamar<{ id: string; status: string; externalReference: string | null }>(`/payments/${id}`);
}

/** Status do Asaas que querem dizer "o dinheiro entrou". */
export const PAGO = new Set(["RECEIVED", "CONFIRMED", "RECEIVED_IN_CASH"]);

/** CPF com os dígitos verificadores certos (sem isso o Asaas recusa, com mensagem pior). */
export function cpfValido(entrada: string) {
  const d = entrada.replace(/\D/g, "");
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const dv = (n: number) => {
    let s = 0;
    for (let i = 0; i < n; i++) s += Number(d[i]) * (n + 1 - i);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}
