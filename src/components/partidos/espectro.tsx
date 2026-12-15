import Link from "next/link";
import { FAIXAS, faixaDe, rotuloPartido, slugPartido, type Partido } from "@/lib/partidos";
import { BolinhaPartido } from "@/components/partidos/bolinha";

// Os partidos em atividade numa régua contínua de 0 (extrema-esquerda) a 10
// (extrema-direita): cada bolinha fica exatamente na nota que o estudo deu
// (Bolognesi, Ribeiro e Codato, 2023), presa à régua por um fio. Quando duas
// notas são próximas demais, a segunda sobe uma linha — a posição na
// horizontal nunca muda. Substitui as 7 colunas, que espremiam e não deixavam
// ver a distância entre os partidos (pedido do Emanuel em 15/12/2026).
// No celular a régua rola de lado em vez de encolher.

const BOLINHA = 36;
const LINHA = 42; // altura de cada andar
const LARGURA_MIN = 960; // px; abaixo disso rola de lado
// Distância mínima, em pontos da nota, para dois partidos ficarem no mesmo andar.
const FOLGA = ((BOLINHA + 6) / LARGURA_MIN) * 10;

const fmtNota = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function EspectroPartidos({ partidos }: { partidos: Partido[] }) {
  const comNota = partidos.filter((p) => p.nota !== undefined).sort((a, b) => a.nota! - b.nota!);
  const semNota = partidos.filter((p) => p.nota === undefined);

  // Empilha: cada partido vai para o andar mais baixo onde cabe.
  const ultimoDoAndar: number[] = [];
  const posicoes = comNota.map((p) => {
    let andar = ultimoDoAndar.findIndex((n) => p.nota! - n >= FOLGA);
    if (andar === -1) andar = ultimoDoAndar.length;
    ultimoDoAndar[andar] = p.nota!;
    return { p, andar };
  });
  const andares = Math.max(1, ultimoDoAndar.length);

  // Larguras das 7 faixas na régua (4,49 arredonda para 4,5 para fechar sem buraco).
  const fins = FAIXAS.map((f) => (f.ate === 4.49 ? 4.5 : f.ate));
  const faixas = FAIXAS.map((f, i) => ({ ...f, largura: fins[i] - (i ? fins[i - 1] : 0) }));

  return (
    <div>
      <p className="mb-2 text-[11.5px] font-semibold text-tinta-500 sm:hidden">Arraste a régua para o lado para ver a direita →</p>
      <div className="-mx-1 overflow-x-auto px-1 pb-1">
        <div style={{ minWidth: LARGURA_MIN }} className="px-1">
          <div className="relative" style={{ height: andares * LINHA + 10 }}>
            {/* fios */}
            {posicoes.map(({ p, andar }) => (
              <span
                key={`fio-${p.sigla}`}
                className="absolute bottom-0 w-px bg-tinta-300"
                style={{ left: `${p.nota! * 10}%`, height: andar * LINHA + BOLINHA / 2 + 6 }}
                aria-hidden
              />
            ))}
            {/* bolinhas */}
            {posicoes.map(({ p, andar }) => (
              <Link
                key={p.sigla}
                href={`/partidos/${slugPartido(p)}`}
                title={`${p.nome} · nota ${fmtNota(p.nota!)} (${faixaDe(p.nota!).rotulo})`}
                className="group absolute -translate-x-1/2 transition hover:z-20 hover:scale-110 focus-visible:z-20"
                style={{ left: `${p.nota! * 10}%`, bottom: andar * LINHA + 6, zIndex: 10 - andar }}
              >
                <BolinhaPartido p={p} tamanho={BOLINHA} />
                <span className="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap rounded-md bg-tinta-900 px-2 py-0.5 text-[11px] font-bold text-white opacity-0 shadow transition group-hover:opacity-100 group-focus-visible:opacity-100">
                  {rotuloPartido(p)} · {fmtNota(p.nota!)}
                </span>
              </Link>
            ))}
          </div>

          {/* a régua */}
          <div className="flex h-3 gap-[2px] overflow-hidden rounded-full">
            {faixas.map((f) => (
              <span key={f.rotulo} style={{ width: `${f.largura * 10}%`, background: f.cor }} />
            ))}
          </div>
          <div className="relative mt-1 h-4 text-[10px] font-semibold text-tinta-400">
            {[0, 2, 4, 6, 8, 10].map((n) => (
              <span
                key={n}
                className={`absolute tabular ${n === 0 ? "" : n === 10 ? "-translate-x-full" : "-translate-x-1/2"}`}
                style={{ left: `${n * 10}%` }}
              >
                {n}
              </span>
            ))}
          </div>
          <div className="flex">
            {faixas.map((f) => (
              <span
                key={f.rotulo}
                className="px-0.5 text-center text-[10.5px] font-bold uppercase leading-tight tracking-[0.04em] text-tinta-600"
                style={{ width: `${f.largura * 10}%` }}
              >
                {f.rotulo}
              </span>
            ))}
          </div>
        </div>
      </div>

      {semNota.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-2 rounded-xl border border-dashed border-tinta-200 bg-white px-3 py-2.5">
          <span className="text-[11.5px] font-semibold text-tinta-500">Criados depois da pesquisa (2018), ainda sem nota:</span>
          {semNota.map((p) => (
            <Link key={p.sigla} href={`/partidos/${slugPartido(p)}`} title={p.nome} className="transition hover:scale-110">
              <BolinhaPartido p={p} tamanho={34} />
              <span className="sr-only">{rotuloPartido(p)}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
