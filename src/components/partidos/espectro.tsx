import Link from "next/link";
import { FAIXAS, faixaDe, rotuloPartido, slugPartido, type Partido } from "@/lib/partidos";
import { SeloPartido } from "@/components/redes/partidos-pessoa";

// Os partidos em atividade arrumados entre esquerda e direita: uma coluna por
// faixa do estudo (Bolognesi, Ribeiro e Codato, 2023), do mais à esquerda para
// o mais à direita dentro dela. No celular as colunas viram linhas.

export function EspectroPartidos({ partidos }: { partidos: Partido[] }) {
  const comNota = partidos.filter((p) => p.nota !== undefined).sort((a, b) => a.nota! - b.nota!);
  const semNota = partidos.filter((p) => p.nota === undefined);
  return (
    <div>
      <div className="grid gap-2 lg:grid-cols-7">
        {FAIXAS.map((f) => {
          const aqui = comNota.filter((p) => faixaDe(p.nota!).rotulo === f.rotulo);
          return (
            <div key={f.rotulo} className="flex min-w-0 flex-col rounded-xl border border-tinta-200 bg-white">
              <div className="h-1.5 rounded-t-xl" style={{ background: f.cor }} />
              <p className="px-3 pt-2 text-[11px] font-bold uppercase tracking-[0.08em] text-tinta-600">{f.rotulo}</p>
              <ul className="flex flex-wrap gap-1.5 p-2 lg:flex-col lg:flex-nowrap">
                {aqui.map((p) => (
                  <li key={p.sigla}>
                    <Link
                      href={`/partidos/${slugPartido(p)}`}
                      title={`${p.nome}: nota ${p.nota!.toLocaleString("pt-BR")}`}
                      className="flex h-12 min-w-[84px] items-center justify-center rounded-lg border border-transparent bg-tinta-50/60 px-2 transition hover:border-tinta-300 hover:bg-white"
                    >
                      <SeloPartido p={p} sigla={p.sigla} tamanho={26} />
                    </Link>
                  </li>
                ))}
                {!aqui.length && <li className="px-1 py-2 text-[11.5px] text-tinta-400">nenhum partido ativo</li>}
              </ul>
            </div>
          );
        })}
      </div>
      {semNota.length > 0 && (
        <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-tinta-200 bg-white px-3 py-2.5">
          <span className="text-[11.5px] font-semibold text-tinta-500">Criados depois da pesquisa (2018), ainda sem posição:</span>
          {semNota.map((p) => (
            <Link key={p.sigla} href={`/partidos/${slugPartido(p)}`} className="flex h-10 items-center rounded-lg px-2 hover:bg-tinta-50" title={p.nome}>
              <SeloPartido p={p} sigla={p.sigla} tamanho={22} />
              <span className="sr-only">{rotuloPartido(p)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
