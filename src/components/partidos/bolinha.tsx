import type { Partido } from "@/lib/partidos";

// A logo do partido dentro de um círculo branco, do mesmo tamanho para todos:
// serve para a régua de esquerda e direita e para a grade de escolha da
// vitrine. Logo larga (PT, UP) encolhe para caber; sem logo, o número na cor.

export function BolinhaPartido({ p, tamanho = 44, anel = false }: { p: Partido; tamanho?: number; anel?: boolean }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border bg-white shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
      style={{ width: tamanho, height: tamanho, borderColor: anel ? p.cor : "var(--tinta-200)", borderWidth: anel ? 2 : 1 }}
    >
      {p.logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/partidos/${p.logo}`} alt={`Logo do ${p.sigla}`} className="object-contain" style={{ maxWidth: "70%", maxHeight: "70%" }} />
      ) : (
        <span
          className="inline-flex h-full w-full items-center justify-center font-extrabold text-white"
          style={{ background: p.cor, fontSize: tamanho * 0.36 }}
          aria-label={`Partido ${p.sigla}`}
        >
          {p.numero}
        </span>
      )}
    </span>
  );
}
