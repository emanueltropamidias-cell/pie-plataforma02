import { Banknote, HandCoins, Landmark, Receipt } from "lucide-react";
import type { Bens, Financas } from "@/lib/eleicao-arquivos";
import { reais } from "@/lib/formato";

// "Dinheiro da campanha": de onde veio, quem doou, onde gastou e o patrimônio
// declarado. Vale para QUALQUER candidato, eleito ou não — é o que mais conta
// sobre quem nunca teve mandato. Tudo da prestação de contas e da declaração
// de bens do TSE (gerar-eleicao-extras.mjs --so=financas,bens).

const TIPO_DOADOR = { p: "pessoa", r: "partido", c: "candidato", s: "recurso próprio" } as const;

/** "REPUBLICANOS - BAHIA - ESTADUAL" → "Republicanos - Bahia - Estadual"; siglas curtas ficam. */
export function nomeBonito(s: string) {
  return s
    .toLowerCase()
    .split(" ")
    .map((p, i) => (i > 0 && /^(de|da|do|das|dos|e)$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ")
    .replace(/\b(Pt|Psd|Psdb|Pl|Pp|Psb|Pdt|Mdb|Psol|Pcdob|Pv|Br)\b/g, (m) => m.toUpperCase());
}

/** Uma frase que lê o financiamento, em vez de só listar. */
function leitura(f: Financas, feminino: boolean) {
  const total = f.fontes.reduce((s, [, v]) => s + v, 0);
  if (!total) return null;
  const [maior, valor] = f.fontes[0];
  const parte = Math.round((100 * valor) / total);
  const publico = f.fontes.filter(([k]) => k.startsWith("Fundo")).reduce((s, [, v]) => s + v, 0);
  const pPublico = Math.round((100 * publico) / total);
  const a = feminino ? "a" : "o";
  if (pPublico >= 70) return `Campanha bancada com dinheiro público: ${pPublico}% veio dos fundos eleitoral e partidário, repassados pelo partido.`;
  if (maior === "Doações de pessoas" && parte >= 50) return `Campanha sustentada por doadores: ${parte}% veio de doações de pessoas.`;
  if (maior === "Dinheiro próprio" && parte >= 50) return `Campanha bancada pel${a} própri${a} candidat${a}: ${parte}% foi dinheiro próprio.`;
  return `A maior fonte foi ${maior.toLowerCase()}, com ${parte}% do total.`;
}

function Barras({ itens, cor = "bg-tema" }: { itens: [string, number][]; cor?: string }) {
  const total = itens.reduce((s, [, v]) => s + v, 0) || 1;
  return (
    <ul className="space-y-2">
      {itens.map(([rotulo, valor]) => (
        <li key={rotulo}>
          <div className="flex items-baseline justify-between gap-3 text-[12.5px]">
            <span className="min-w-0 truncate text-tinta-700">{rotulo}</span>
            <span className="shrink-0 font-bold tabular-nums text-tinta-800">
              {reais(valor)} <span className="font-normal text-tinta-400">· {Math.round((100 * valor) / total)}%</span>
            </span>
          </div>
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-tinta-100">
            <div className={`h-full rounded-full ${cor}`} style={{ width: `${Math.max(2, (100 * valor) / total)}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

function Bloco({ icone: Icone, titulo, children }: { icone: typeof Banknote; titulo: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <h3 className="mb-3 flex items-center gap-2 text-[13px] font-extrabold text-tinta-800">
        <Icone size={15} className="text-tema" /> {titulo}
      </h3>
      {children}
    </div>
  );
}

const Vazio = ({ children }: { children: React.ReactNode }) => <p className="text-[13px] text-tinta-500">{children}</p>;

export function DinheiroDaCampanha({
  ano,
  financas,
  bens,
  feminino,
}: {
  ano: number;
  financas: Financas | null;
  bens: Bens | null;
  feminino: boolean;
}) {
  const ele = feminino ? "Ela" : "Ele";
  const frase = financas ? leitura(financas, feminino) : null;
  const historico = bens?.historico.filter((h) => h.total > 0) ?? [];
  const primeiro = historico[0];
  const variacao = primeiro && bens && bens.total > 0 && primeiro.ano !== ano && primeiro.total > 0 ? (bens.total - primeiro.total) / primeiro.total : null;

  return (
    <section className="rounded-2xl border border-tinta-200 bg-white p-5 sm:p-6">
      <h2 className="flex items-center gap-2 text-[15px] font-extrabold">
        <Banknote size={17} className="text-tema" /> Dinheiro da campanha de {ano}
      </h2>
      {frase && <p className="mt-1.5 text-[14px] leading-relaxed text-tinta-700">{frase}</p>}

      <div className="mt-5 grid gap-6 lg:grid-cols-3">
        <Bloco icone={Landmark} titulo="De onde veio">
          {financas === null ? (
            <Vazio>A prestação de contas de {ano} ainda não foi importada.</Vazio>
          ) : financas.fontes.length ? (
            <Barras itens={financas.fontes} />
          ) : (
            <Vazio>{ele} não declarou receitas na prestação de contas.</Vazio>
          )}
        </Bloco>

        <Bloco icone={HandCoins} titulo="Maiores doadores">
          {financas?.doadores.length ? (
            <ol className="space-y-2">
              {financas.doadores.map((d) => (
                <li key={d.nome + d.tipo} className="flex items-baseline justify-between gap-3 text-[12.5px]">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-tinta-800">{nomeBonito(d.nome)}</span>
                    <span className="text-[11px] text-tinta-400">{TIPO_DOADOR[d.tipo]}</span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums text-tinta-800">{reais(d.valor)}</span>
                </li>
              ))}
            </ol>
          ) : (
            <Vazio>Sem doadores declarados.</Vazio>
          )}
        </Bloco>

        <Bloco icone={Receipt} titulo="Onde gastou">
          {financas?.gastos.length ? <Barras itens={financas.gastos} cor="bg-tinta-500" /> : <Vazio>Sem gastos declarados.</Vazio>}
        </Bloco>
      </div>

      <div className="mt-6 border-t border-tinta-100 pt-5">
        <h3 className="mb-2 flex items-center gap-2 text-[13px] font-extrabold text-tinta-800">
          <Landmark size={15} className="text-tema" /> Patrimônio declarado
        </h3>
        {bens === null ? (
          <Vazio>A declaração de bens de {ano} ainda não foi importada.</Vazio>
        ) : !bens.declarou || bens.total === 0 ? (
          // O arquivo do TSE só lista quem declarou algum bem: ausência não é "declarou zero".
          <Vazio>
            Nenhum bem declarado ao TSE em {ano}.
            {historico.length > 0 && ` Antes: ${historico.map((h) => `${reais(h.total)} em ${h.ano}`).join(", ")}.`}
          </Vazio>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="text-[24px] font-extrabold tabular-nums tracking-tight">{reais(bens.total)}</p>
              {historico.length > 1 && (
                <p className="mt-0.5 text-[12.5px] text-tinta-600">
                  {historico.map((h) => `${h.ano}: ${reais(h.total)}`).join(" · ")}
                  {variacao !== null && (
                    <span className={`ml-1 font-bold ${variacao >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                      ({variacao >= 0 ? "+" : ""}
                      {Math.round(variacao * 100)}% desde {primeiro!.ano})
                    </span>
                  )}
                </p>
              )}
            </div>
            <ul className="space-y-1 text-[12.5px] text-tinta-700">
              {bens.tipos.map(([tipo, valor]) => (
                <li key={tipo} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">{tipo.replace(/\s*[:(].*$/, "")}</span>
                  <span className="shrink-0 tabular-nums">{reais(valor)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <p className="mt-4 text-[11px] text-tinta-400">
        Prestação de contas e declaração de bens entregues ao TSE. Valores declarados pel{feminino ? "a candidata" : "o candidato"}; o TSE não confere o
        valor de mercado dos bens.
      </p>
    </section>
  );
}
