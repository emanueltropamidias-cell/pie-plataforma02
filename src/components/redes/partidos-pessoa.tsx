import Link from "next/link";
import { ArrowRight, Flag } from "lucide-react";
import { FAIXAS, FONTE_IDEOLOGIA, faixaDe, formadoPor, partidoDeHoje, rotuloPartido, slugPartido, passagens, type Partido } from "@/lib/partidos";

// Os partidos por onde a pessoa passou, com logo e número, e onde o partido
// atual fica entre esquerda e direita. A régua é a de um estudo acadêmico
// citado na tela (src/lib/partidos.ts), nunca classificação do ManuFlow.

const fmtNota = (n: number) => n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function SeloPartido({ p, sigla, tamanho = 40 }: { p: Partido | null; sigla: string; tamanho?: number }) {
  if (p?.logo)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/partidos/${p.logo}`} alt={`Logo do ${p.sigla}`} style={{ height: tamanho, maxWidth: tamanho * 2.6 }} className="w-auto object-contain" />
    );
  return (
    <span
      className="inline-flex items-center justify-center rounded-full font-extrabold text-white"
      style={{ width: tamanho, height: tamanho, background: p?.cor ?? "#8a8578", fontSize: tamanho * 0.4 }}
      aria-label={`Partido ${sigla}`}
    >
      {p?.numero ?? sigla.slice(0, 2)}
    </span>
  );
}

function Faixa({ nota }: { nota: number }) {
  const f = faixaDe(nota);
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-tinta-200 bg-white px-2 py-0.5 text-[10.5px] font-bold text-tinta-700">
      <span className="h-2 w-2 rounded-full" style={{ background: f.cor }} />
      {f.rotulo}
    </span>
  );
}

export function PartidosDaPessoa({ candidaturas }: { candidaturas: { ano: number; partido: string }[] }) {
  const lista = passagens(candidaturas);
  if (!lista.length) return null;
  const atual = lista[lista.length - 1];
  const pa = atual.partido;
  const creditos = [...new Set(lista.map((x) => x.partido?.logo && x.partido.credito).filter(Boolean))] as string[];

  return (
    <div>
      <h2 className="flex items-center gap-2 text-[15px] font-extrabold">
        <Flag size={17} className="text-tema" /> {lista.length > 1 ? `Partidos por onde passou` : "Partido"}
      </h2>

      <ol className="mt-3 flex flex-wrap items-stretch gap-2">
        {lista.map((x, i) => {
          const hoje = x.partido?.virou ? partidoDeHoje(x.partido) : null;
          const eAtual = i === lista.length - 1;
          return (
            <li key={`${x.sigla}${x.de}`} className="flex items-center gap-2">
              {i > 0 && <ArrowRight size={15} className="shrink-0 text-tinta-300" />}
              <Link
                href={x.partido ? `/partidos/${slugPartido(x.partido)}` : "/partidos"}
                title="Ver o partido"
                className={`flex min-w-[132px] flex-col gap-2 rounded-xl border p-3 transition hover:border-tinta-400 ${eAtual ? "border-tema bg-tinta-50" : "border-tinta-200 bg-white"}`}
              >
                <div className="flex h-10 items-center">
                  <SeloPartido p={x.partido} sigla={x.sigla} />
                </div>
                <div>
                  <p className="text-[13px] font-extrabold leading-tight text-tinta-900">
                    {x.partido ? `${x.partido.numero} · ` : ""}
                    {x.partido ? rotuloPartido(x.partido) : x.sigla}
                  </p>
                  <p className="text-[11.5px] text-tinta-500">
                    {x.de === x.ate ? x.de : `${x.de} a ${x.ate}`}
                    {eAtual && lista.length > 1 ? " · atual" : ""}
                  </p>
                  {hoje && hoje.sigla !== x.partido?.sigla && <p className="mt-0.5 text-[11px] font-semibold text-tinta-500">hoje {hoje.nome}</p>}
                </div>
                {x.partido?.nota !== undefined && <Faixa nota={x.partido.nota} />}
              </Link>
            </li>
          );
        })}
      </ol>

      <ReguaPartido p={pa} sigla={atual.sigla} />

      <p className="mt-3 text-[11px] leading-snug text-tinta-400">
        Esquerda e direita:{" "}
        <a href={FONTE_IDEOLOGIA.url} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-tinta-600">
          {FONTE_IDEOLOGIA.curta}
        </a>
        . Não é classificação do ManuFlow. Logos: marcas dos partidos, só para identificá-los (Wikimedia Commons e Wikipedia).
        {creditos.length ? ` ${creditos.join(" · ")}.` : ""}
      </p>
    </div>
  );
}

export function ReguaPartido({ p, sigla }: { p: Partido | null; sigla: string }) {
  const nome = p?.nome ?? sigla;
  if (!p || p.nota === undefined) {
    return (
      <div className="mt-4 rounded-xl bg-tinta-50 px-4 py-3 text-[12.5px] leading-relaxed text-tinta-600">
        O {p?.nome ?? sigla} foi criado depois de 2018, ano da pesquisa com cientistas políticos usada aqui. Por isso ainda não tem
        posição própria entre esquerda e direita.
        {p && formadoPor(p).length
          ? ` Nasceu da união de ${formadoPor(p)
              .map((x) => `${x.sigla} (${faixaDe(x.nota!).rotulo}, nota ${fmtNota(x.nota!)})`)
              .join(" e ")}.`
          : ""}
        {p?.doutrina ? ` No próprio nome, se declara ${p.doutrina}.` : ""}
      </div>
    );
  }
  const f = faixaDe(p.nota);
  const pos = `${(p.nota / 10) * 100}%`;
  return (
    <div className="mt-4 rounded-xl bg-tinta-50 px-4 py-3.5">
      <p className="text-[13px] leading-relaxed text-tinta-700">
        <b className="text-tinta-900">{nome}</b>: <b style={{ color: f.cor === "#c9c4bb" ? "#6b665d" : f.cor }}>{f.rotulo}</b>, nota{" "}
        {fmtNota(p.nota)} de 0 a 10{p.notaComo ? ` (avaliado como ${p.notaComo}, nome do partido na época da pesquisa)` : ""}.
        {p.doutrina ? ` No próprio nome, se declara ${p.doutrina}.` : ""}
      </p>
      <div className="relative mt-3 pt-7">
        <div
          className="absolute top-0 -translate-x-1/2 whitespace-nowrap rounded bg-tinta-900 px-1.5 py-0.5 text-[10px] font-bold text-white"
          style={{ left: `clamp(28px, ${pos}, calc(100% - 28px))` }}
        >
          {rotuloPartido(p)}
        </div>
        <div className="relative">
          <div className="flex h-2.5 overflow-hidden rounded-full">
            {FAIXAS.map((x, i) => {
              const de = i === 0 ? 0 : FAIXAS[i - 1].ate;
              return <span key={x.rotulo} style={{ width: `${((x.ate - de) / 10) * 100}%`, background: x.cor }} />;
            })}
          </div>
          <span
            className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white bg-tinta-900 shadow"
            style={{ left: pos }}
          />
        </div>
        <div className="mt-1.5 flex justify-between text-[10px] font-semibold text-tinta-500">
          <span>extrema-esquerda</span>
          <span className="hidden sm:inline">centro</span>
          <span>extrema-direita</span>
        </div>
      </div>
    </div>
  );
}

/** As candidaturas como a régua de partidos precisa: das com voto (2022+) e das do registro (2010–2020). */
export function candidaturasParaPartidos(
  trajetoria: { ano: number; turno: number; partido_sigla: string }[],
  anteriores: { ano: number; partido: string }[],
  atual: { ano: number; partido_sigla: string },
) {
  const lista = [
    ...anteriores.map((a) => ({ ano: a.ano, partido: a.partido })),
    ...trajetoria.filter((t) => t.turno === 1).map((t) => ({ ano: t.ano, partido: t.partido_sigla })),
  ];
  if (!lista.some((x) => x.ano === atual.ano)) lista.push({ ano: atual.ano, partido: atual.partido_sigla });
  return lista;
}
