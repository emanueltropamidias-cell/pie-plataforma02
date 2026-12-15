import { AtSign, UserRound } from "lucide-react";
import type { LinkRede } from "@/lib/redes/links";
import { LinksRedes } from "@/components/redes/links-redes";
import { PartidosDaPessoa } from "@/components/redes/partidos-pessoa";

// "Quem é" + redes sociais: a história montada com o TSE e os @ clicáveis.
// Um bloco só para a página pública (/candidato/[id]) e para a área Perfil dos
// políticos (/estrategia/perfil): o texto muda num lugar e vale nos dois.

export function QuemE({
  nome,
  ano,
  historia,
  redes,
  feminino,
  partidos,
}: {
  nome: string;
  ano: number;
  historia: string[];
  redes: LinkRede[] | null;
  feminino: boolean;
  /** Uma linha por candidatura (ano, sigla), para a régua de partidos. */
  partidos: { ano: number; partido: string }[];
}) {
  return (
    <section className="grid gap-5 rounded-2xl border border-tinta-200 bg-white p-5 sm:p-6 lg:grid-cols-12">
      <div className="min-w-0 lg:col-span-7">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold">
          <UserRound size={17} className="text-tema" /> Quem é {nome}
        </h2>
        <div className="mt-2.5 space-y-2.5 text-[14px] leading-relaxed text-tinta-700">
          {historia.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-tinta-400">Montado com o registro de candidatura e os resultados oficiais do TSE.</p>
      </div>
      <div className="min-w-0 lg:col-span-5">
        <h2 className="flex items-center gap-2 text-[15px] font-extrabold">
          <AtSign size={17} className="text-tema" /> Redes sociais
        </h2>
        <div className="mt-2.5">
          {redes === null ? (
            <p className="text-[13px] text-tinta-500">As redes desta eleição ainda não foram importadas.</p>
          ) : redes.length ? (
            <LinksRedes links={redes} />
          ) : (
            <p className="text-[13px] text-tinta-500">
              {feminino ? "Ela" : "Ele"} não declarou nenhuma rede social no registro da candidatura.
            </p>
          )}
        </div>
        <p className="mt-3 text-[11px] leading-snug text-tinta-400">
          As redes que {feminino ? "a candidata" : "o candidato"} declarou ao TSE no registro de {ano}. Podem ter mudado depois.
        </p>
      </div>
      <div className="min-w-0 border-t border-tinta-100 pt-5 lg:col-span-12">
        <PartidosDaPessoa candidaturas={partidos} />
      </div>
    </section>
  );
}
