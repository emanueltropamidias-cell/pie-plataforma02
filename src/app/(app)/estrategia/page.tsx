import { candidaturaInicial, cobertura as lerCobertura, raioX as raioXDoArquivo } from "@/lib/eleicao-arquivos";
import { PainelEstrategiaEleitoral } from "@/components/estrategia/painel-estrategia-eleitoral";

// Central de Estratégia e Inteligência Eleitoral.
//
// O painel eleitoral do TSE (2022, 2024, 2026, Brasil inteiro) ocupa a aba
// inteira. Desde 10/12/2026 só dados públicos: sem base de campanha, sem
// "candidatura da casa".

export const dynamic = "force-dynamic";

export default async function CentralEstrategia({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; aba?: string }>;
}) {
  const params = await searchParams;
  // Candidato pedido na URL ou o mais votado do país (`candidaturaInicial`).
  // Os votos vêm dos arquivos do TSE no R2 (src/lib/eleicao-arquivos.ts).
  // Link antigo (`?c=1627`, código do banco) não acha ninguém nos arquivos:
  // cai no candidato inicial em vez de abrir a tela vazia.
  const pedido = params.c ? Number(params.c) : NaN;
  let raioX = Number.isFinite(pedido) ? await raioXDoArquivo(pedido) : null;
  if (!raioX) {
    const id = await candidaturaInicial();
    raioX = id ? await raioXDoArquivo(id) : null;
  }

  // O que existe, por ano e estado (manifesto de cada eleição): a tela só
  // oferece isso.
  //
  // Falha aqui NÃO é "nada importado". Em 20/10/2026 a leitura falhou e a
  // tela marcou 2022, 2024 e 2026 como "sem dados", com tudo guardado. A
  // falha chega como `null`, e o painel avisa em vez de esconder.
  const cobertura = await lerCobertura().catch((e) => {
    console.error("cobertura eleitoral falhou:", e);
    return null;
  });

  return (
    <div className="mx-auto max-w-[1360px] px-4 py-5 sm:px-8 sm:py-9">
      {/* ── PAINEL VISUAL DE DADOS ELEITORAIS E MAPA DE CALOR ──────── */}
      <div>
        {raioX ? (
          <PainelEstrategiaEleitoral
            candidatoInicial={raioX}
            cobertura={cobertura && cobertura.length ? cobertura : null}
            abaInicial={params.aba}
          />
        ) : (
          <div className="rounded-[20px] border border-tinta-200 bg-white p-8 text-center text-tinta-500">
            Carregando dados eleitorais...
          </div>
        )}
      </div>
    </div>
  );
}
