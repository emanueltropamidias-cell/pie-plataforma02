import { BadgeCheck, ExternalLink, Landmark } from "lucide-react";
import type { Mandato } from "@/lib/eleicao-arquivos";
import { nomeBonito } from "./campanha";

// "Mandato e bandeiras": o que a pessoa fez com o mandato que já teve — casa,
// período, cargos, comissões e os temas dos projetos que apresentou.
// Dados de scripts/gerar-mandatos.mjs (Câmara, Senado e assembleias já lidas).

const ANO_ATUAL = new Date().getFullYear();

function noFeminino(cargo: string, feminino: boolean) {
  return feminino ? cargo.replace(/^Deputado/, "Deputada").replace(/^Senador$/, "Senadora").replace(/^Vereador/, "Vereadora") : cargo;
}

const periodo = ([a, b]: [number, number]) => (b > ANO_ATUAL ? `desde ${a}` : `${a}–${b}`);

/** Mandatos seguidos viram um só: 2019–2023 + 2023–2027 → "desde 2019". */
function periodos(lista: [number, number][]) {
  const juntos: [number, number][] = [];
  for (const [a, b] of [...lista].sort((x, y) => x[0] - y[0])) {
    const ult = juntos.at(-1);
    if (ult && a <= ult[1]) ult[1] = Math.max(ult[1], b);
    else juntos.push([a, b]);
  }
  return juntos.map(periodo).join(", ");
}

function leitura(nome: string, m: Mandato, feminino: boolean) {
  const emExercicio = m.periodos.some(([, b]) => b > ANO_ATUAL);
  const cargo = noFeminino(m.cargo, feminino).toLowerCase();
  const quando = periodos(m.periodos);
  const partes = [`${nomeBonito(nome)} ${emExercicio ? "é" : "foi"} ${cargo} (${m.casa}, ${quando}).`];
  const proprios = m.total - m.homenagens;
  if (proprios > 0) {
    const temas = m.temas.slice(0, 3).map(([t]) => t.toLowerCase());
    const lista = temas.length > 1 ? `${temas.slice(0, -1).join(", ")} e ${temas.at(-1)}` : temas[0];
    partes.push(
      `Apresentou ${proprios} ${proprios === 1 ? "projeto" : "projetos"}${m.leis ? `, ${m.leis} ${m.leis === 1 ? "virou lei" : "viraram lei"}` : ""}` +
        (lista ? `; as bandeiras que mais aparecem são ${lista}.` : "."),
    );
  }
  return partes.join(" ");
}

function UmMandato({ nome, m, feminino }: { nome: string; m: Mandato; feminino: boolean }) {
  const maior = m.temas[0]?.[1] ?? 0;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[13.5px] font-bold text-tinta-800">
          {noFeminino(m.cargo, feminino)} · {m.casa}
          <span className="ml-2 font-semibold text-tinta-400">{periodos(m.periodos)}</span>
        </p>
        <a href={m.fonte} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[11.5px] font-semibold text-tema hover:underline">
          Ficha oficial <ExternalLink size={12} />
        </a>
      </div>

      <p className="text-[13.5px] leading-relaxed text-tinta-700">{leitura(nome, m, feminino)}</p>

      {m.temas.length > 0 && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-400">Bandeiras, pelos projetos apresentados</h3>
          <ul className="mt-2 space-y-1.5">
            {m.temas.map(([t, n]) => (
              <li key={t} className="flex items-center gap-3 text-[12.5px]">
                <span className="w-44 shrink-0 truncate font-semibold text-tinta-700">{t}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-tinta-100">
                  <span className="block h-full rounded-full bg-tema" style={{ width: `${(n / maior) * 100}%` }} />
                </span>
                <span className="w-8 shrink-0 text-right tabular-nums text-tinta-500">{n}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {m.destaques.length > 0 && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-400">Projetos em destaque</h3>
          <ul className="mt-1 divide-y divide-tinta-100">
            {m.destaques.map((d) => (
              <li key={d.t + d.e}>
                <a href={d.l} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] leading-snug text-tinta-800 group-hover:text-tema">{d.e}</span>
                    <span className="mt-0.5 flex items-center gap-2 text-[11.5px] text-tinta-400">
                      {d.t}
                      {d.lei && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-50 px-1.5 py-px font-bold text-emerald-700">
                          <BadgeCheck size={11} /> virou lei
                        </span>
                      )}
                    </span>
                  </span>
                  <ExternalLink size={13} className="mt-0.5 shrink-0 text-tinta-300 group-hover:text-tema" />
                </a>
              </li>
            ))}
          </ul>
          {m.homenagens > 0 && (
            <p className="mt-1 text-[11.5px] text-tinta-400">
              Fora da conta: {m.homenagens} {m.homenagens === 1 ? "projeto de homenagem" : "projetos de homenagem"} (títulos, nomes de rua, utilidade pública).
            </p>
          )}
        </div>
      )}

      {(m.cargos.length > 0 || m.comissoes.length > 0) && (
        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-[0.12em] text-tinta-400">Cargos e comissões</h3>
          <ul className="mt-1.5 space-y-1 text-[12.5px] text-tinta-700">
            {m.cargos.slice(0, 5).map((c) => (
              <li key={c} className="line-clamp-2">· {c}</li>
            ))}
          </ul>
          {m.comissoes.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {m.comissoes.slice(0, 8).map((c) => (
                <span key={c} className="rounded-full border border-tinta-200 bg-tinta-50 px-2.5 py-0.5 text-[11.5px] text-tinta-600">
                  {c}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {m.bio && (
        <details className="group rounded-xl bg-tinta-50 px-3.5 py-2.5">
          <summary className="cursor-pointer text-[12.5px] font-bold text-tinta-700">Biografia oficial</summary>
          <p className="mt-2 text-[12.5px] leading-relaxed text-tinta-600">{m.bio}</p>
        </details>
      )}
    </div>
  );
}

export function MandatoEBandeiras({ nome, mandatos, feminino }: { nome: string; mandatos: Mandato[]; feminino: boolean }) {
  if (!mandatos.length) return null;
  return (
    <section className="rounded-2xl border border-tinta-200 bg-white p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-[15px] font-extrabold">
        <Landmark size={17} className="text-tema" /> Mandato e bandeiras
      </h2>
      <div className="mt-4 space-y-6 divide-y divide-tinta-100 [&>*+*]:pt-6">
        {mandatos.map((m) => (
          <UmMandato key={m.casa + m.desde} nome={nome} m={m} feminino={feminino} />
        ))}
      </div>
      <p className="mt-4 text-[11px] text-tinta-400">
        Projetos e cargos tirados dos portais oficiais da casa legislativa. As bandeiras vêm dos temas das ementas — cada projeto pode contar em mais de um tema.
      </p>
    </section>
  );
}
