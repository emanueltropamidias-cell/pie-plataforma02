"use client";

import { useEffect, useState, type ReactNode } from "react";
import { Check, Copy, Download, Heart, Loader2, X } from "lucide-react";

// Botão "Planilha" com a compra embutida (R$ 67, Pix pelo Asaas — 15/12/2026).
//
// Quem já pagou (ou é admin) baixa direto. Quem não pagou vê o porquê, o preço,
// e o Pix ali mesmo; a tela pergunta ao servidor a cada poucos segundos e, quando
// o pagamento cai, baixa o arquivo sem a pessoa precisar fazer mais nada.
//
// A tranca de verdade está no servidor (/api/eleicao recusa o CSV de quem não
// pagou). Aqui é a porta educada.

type Pendente = { id: string; imagem: string; copiaECola: string; expira: string };
type Estado = { liberado: boolean; preco: number; pendente?: Pendente | null };

let cache: Promise<Estado> | null = null;
function lerEstado(forcar = false) {
  if (!cache || forcar)
    cache = fetch("/api/planilha", { cache: "no-store" })
      .then((r) => r.json())
      .catch(() => ({ liberado: false, preco: 67 }));
  return cache;
}

const reais = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

export function BotaoPlanilha({
  onBaixar,
  className,
  title,
  children,
}: {
  onBaixar: () => void;
  className?: string;
  title?: string;
  children: ReactNode;
}) {
  const [aberto, setAberto] = useState(false);
  const [checando, setChecando] = useState(false);

  async function clicar() {
    setChecando(true);
    const e = await lerEstado();
    setChecando(false);
    if (e.liberado) onBaixar();
    else setAberto(true);
  }

  return (
    <>
      <button type="button" onClick={clicar} className={className} title={title} disabled={checando}>
        {checando ? <Loader2 size={13} className="animate-spin" /> : null}
        {children}
      </button>
      {aberto && (
        <Compra
          onFechar={() => setAberto(false)}
          onLiberado={() => {
            setAberto(false);
            onBaixar();
          }}
        />
      )}
    </>
  );
}

function Compra({ onFechar, onLiberado }: { onFechar: () => void; onLiberado: () => void }) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [nome, setNome] = useState("");
  const [cpf, setCpf] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [gerando, setGerando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [pago, setPago] = useState(false);

  useEffect(() => {
    let vivo = true;
    lerEstado(true).then((e) => vivo && setEstado(e));
    return () => {
      vivo = false;
    };
  }, []);

  // Com Pix na tela, pergunta a cada 5 s se já caiu.
  const pendenteId = estado?.pendente?.id;
  useEffect(() => {
    if (!pendenteId || pago) return;
    const t = setInterval(async () => {
      const e = await lerEstado(true);
      if (e.liberado) {
        setPago(true);
        setTimeout(onLiberado, 1800);
      }
    }, 5000);
    return () => clearInterval(t);
  }, [pendenteId, pago, onLiberado]);

  async function gerar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro(null);
    setGerando(true);
    try {
      const r = await fetch("/api/planilha", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ nome, cpf }) });
      const j = await r.json();
      if (!r.ok) setErro(j.erro ?? "Não consegui gerar o Pix agora.");
      else if (j.liberado) {
        cache = Promise.resolve({ liberado: true, preco: estado?.preco ?? 67 });
        onLiberado();
      } else setEstado((e) => ({ liberado: false, preco: e?.preco ?? 67, pendente: j.pendente }));
    } catch {
      setErro("Sem conexão. Tente de novo.");
    }
    setGerando(false);
  }

  const preco = estado?.preco ?? 67;
  const pendente = estado?.pendente;

  return (
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-4" onClick={onFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Baixar planilhas do ManuFlow"
        className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 shadow-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button onClick={onFechar} aria-label="Fechar" className="absolute right-4 top-4 rounded-full p-1.5 text-tinta-400 hover:bg-tinta-100 hover:text-tinta-700">
          <X size={18} />
        </button>

        {pago ? (
          <div className="py-6 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[#e3f4d0] text-[#3d6b0f]">
              <Check size={28} />
            </span>
            <p className="mt-4 text-[20px] font-extrabold text-tinta-900">Pagamento recebido! 🎉</p>
            <p className="mt-1 text-[13.5px] text-tinta-600">Obrigado por apoiar o ManuFlow. Sua planilha já está baixando — e daqui pra frente é só clicar.</p>
          </div>
        ) : (
          <>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-tema/10 text-tema">
              <Download size={20} />
            </span>
            <h2 className="mt-3 text-[20px] font-extrabold tracking-[-0.02em] text-tinta-900">Leve os dados para a sua planilha</h2>
            <p className="mt-1.5 text-[13.5px] leading-relaxed text-tinta-600">
              Ver tudo no ManuFlow continua de graça. Baixar em planilha custa <b className="text-tinta-900">{reais(preco)}</b>, uma vez só — e libera
              todas as planilhas da plataforma na sua conta.
            </p>
            <p className="mt-2 flex items-start gap-1.5 text-[12.5px] text-tinta-500">
              <Heart size={14} className="mt-0.5 shrink-0 text-[#d4537a]" /> É o que ajuda a manter o projeto no ar e crescendo.
            </p>

            {estado === null && (
              <div className="mt-6 flex justify-center">
                <Loader2 className="animate-spin text-tinta-400" />
              </div>
            )}

            {estado && !pendente && (
              <form onSubmit={gerar} className="mt-5 space-y-3">
                <label className="block">
                  <span className="text-[12px] font-semibold text-tinta-700">Nome completo</span>
                  <input
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    required
                    autoComplete="name"
                    className="mt-1 h-11 w-full rounded-xl border border-tinta-200 px-3 text-[14px] outline-none focus:border-tema"
                  />
                </label>
                <label className="block">
                  <span className="text-[12px] font-semibold text-tinta-700">CPF</span>
                  <input
                    value={cpf}
                    onChange={(e) => setCpf(e.target.value.replace(/[^\d.\-]/g, "").slice(0, 14))}
                    required
                    inputMode="numeric"
                    placeholder="000.000.000-00"
                    className="mt-1 h-11 w-full rounded-xl border border-tinta-200 px-3 text-[14px] outline-none focus:border-tema"
                  />
                  <span className="mt-1 block text-[11.5px] text-tinta-500">O banco exige o CPF para emitir o Pix. Ele vai direto para o Asaas e não fica guardado no ManuFlow.</span>
                </label>
                {erro && <p className="rounded-lg bg-[#fdecea] px-3 py-2 text-[12.5px] text-[#a8322a]">{erro}</p>}
                <button
                  type="submit"
                  disabled={gerando}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-tema text-[14px] font-bold text-white transition hover:opacity-90 disabled:opacity-60"
                >
                  {gerando && <Loader2 size={16} className="animate-spin" />}
                  Gerar Pix de {reais(preco)}
                </button>
              </form>
            )}

            {pendente && (
              <div className="mt-5 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element -- QR em base64 vindo do Asaas */}
                <img src={pendente.imagem} alt="QR Code do Pix" className="mx-auto h-52 w-52 rounded-xl ring-1 ring-tinta-200" />
                <p className="mt-3 text-[12.5px] text-tinta-600">Abra o app do seu banco, escolha Pix e aponte a câmera. Ou copie o código:</p>
                <button
                  onClick={async () => {
                    await navigator.clipboard.writeText(pendente.copiaECola).catch(() => {});
                    setCopiado(true);
                    setTimeout(() => setCopiado(false), 2500);
                  }}
                  className="mt-2 inline-flex items-center gap-2 rounded-xl border border-tinta-200 px-4 py-2.5 text-[13px] font-bold text-tinta-800 hover:bg-tinta-50"
                >
                  {copiado ? <Check size={15} className="text-[#3d6b0f]" /> : <Copy size={15} />}
                  {copiado ? "Copiado!" : "Copiar código Pix"}
                </button>
                <p className="mt-4 flex items-center justify-center gap-2 text-[12.5px] text-tinta-500">
                  <Loader2 size={14} className="animate-spin" /> Esperando o pagamento — libera sozinho assim que cair.
                </p>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
