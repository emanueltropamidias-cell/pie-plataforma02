import { ExternalLink, Newspaper } from "lucide-react";
import type { NoticiaPolitico as Noticia } from "@/lib/noticias-politico";

// "Na imprensa": as notícias mais recentes com o nome do político. Vem do
// Google Notícias (src/lib/noticias-politico.ts); o texto avisa que pode haver homônimo.

const quando = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }).replace(".", "") : "";

export function NaImprensa({ nome, noticias }: { nome: string; noticias: Noticia[] }) {
  return (
    <section className="rounded-2xl border border-tinta-200 bg-white p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-[15px] font-extrabold">
        <Newspaper size={17} className="text-tema" /> Na imprensa
      </h2>
      {noticias.length ? (
        <ul className="mt-3 divide-y divide-tinta-100">
          {noticias.map((n) => (
            <li key={n.link}>
              <a href={n.link} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-3 py-2.5">
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-semibold leading-snug text-tinta-800 group-hover:text-tema">{n.titulo}</span>
                  <span className="mt-0.5 block text-[11.5px] text-tinta-400">
                    {n.veiculo}
                    {n.data && ` · ${quando(n.data)}`}
                  </span>
                </span>
                <ExternalLink size={14} className="mt-0.5 shrink-0 text-tinta-300 group-hover:text-tema" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-[13px] text-tinta-500">Nenhuma notícia recente encontrada com o nome {nome}.</p>
      )}
      <p className="mt-3 text-[11px] text-tinta-400">Google Notícias. Só entra a notícia com o nome de urna completo e mais um sinal desta pessoa: partido, número ou o lugar da disputa junto de assunto político.</p>
    </section>
  );
}
