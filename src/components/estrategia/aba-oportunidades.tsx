"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowLeft, Lightbulb, Search, Target } from "lucide-react";
import { chave } from "@/lib/eleicao";
import APELIDOS_MUNICIPIOS from "@/lib/municipios-apelidos.json";
import { carregarIndiceBairros, carregarMalhaBairros, unidadeDe, type MalhaSalvador } from "@/lib/bairros-salvador";
import { ACIMA_DA_META, corDoVoto, faixasPotencial } from "@/lib/rampa-votos";
import { MapaVotos, type PinturaMapa } from "@/components/estrategia/mapa-votos";
import { BairrosSalvador } from "@/components/estrategia/bairros-salvador";
import type { RaioXCandidato } from "@/components/estrategia/painel-estrategia-eleitoral";
import { CAIXA, Carregando, SemDado, Titulo, fmt, pct } from "./comum";

// Oportunidades: onde há muito eleitor e pouco voto do candidato.
//
// A conta é uma só, em todos os níveis (cidade, bairro, local de votação):
//   votos em jogo = meta × eleitores − votos que ele já tem   (nunca negativo)
// A META é uma fatia do eleitorado, tirada do próprio candidato:
//   · "Sua média"  — a fatia que ele fez no conjunto (estado, ou a cidade).
//   · "Suas melhores" — a fatia que ele alcança nos lugares onde vai melhor,
//     até somar 25% do eleitorado. Ambiciosa, mas já provada por ele mesmo.
// Ponderar pelo eleitorado evita que três vilarejos de 800 eleitores com
// fatia alta virem a régua do estado inteiro.
//
// Na cidade, a meta é recalculada com os locais dela: a pergunta muda de
// "quais cidades" para "em que parte desta cidade" ele está abaixo de si mesmo.

type Meta = "media" | "melhores";
type Unidade = { nome: string; votos: number; aptos: number };
type ComPotencial = Unidade & { fatia: number; potencial: number };
type Local = { zona: number; nr?: number; local: string; bairro: string | null; votos: number; eleitores?: number | null };

const MUNICIPAIS = new Set(["VEREADOR", "PREFEITO", "VICE-PREFEITO"]);

/** Fatia do eleitorado que serve de meta, a partir das unidades (cidades ou locais). */
function calcularMeta(unidades: Unidade[], meta: Meta) {
  const us = unidades.filter((u) => u.aptos > 0);
  const totA = us.reduce((s, u) => s + u.aptos, 0);
  if (!totA) return 0;
  if (meta === "media") return us.reduce((s, u) => s + u.votos, 0) / totA;
  // Do mais forte para o mais fraco, até somar um quarto do eleitorado.
  const ord = [...us].sort((a, b) => b.votos / b.aptos - a.votos / a.aptos);
  let acum = 0;
  for (const u of ord) {
    acum += u.aptos;
    if (acum >= totA * 0.25) return u.votos / u.aptos;
  }
  return 0;
}

function comPotencial<T extends Unidade>(unidades: T[], meta: number): (T & ComPotencial)[] {
  return unidades
    .filter((u) => u.aptos > 0)
    .map((u) => ({ ...u, fatia: u.votos / u.aptos, potencial: Math.max(0, Math.round(meta * u.aptos - u.votos)) }));
}

const fatiaTxt = (f: number) => pct(f * 100, f * 100 < 10 ? 1 : 0);
const potTxt = (v: number) => (v > 0 ? `+${fmt(v)}` : "✓");

export function AbaOportunidades({ raioX, ufMapa }: { raioX: RaioXCandidato; ufMapa: string }) {
  const c = raioX.candidato;
  const base = raioX.base_por_municipio;
  const municipal = MUNICIPAIS.has(c.cargo);
  const cidadeDele = municipal ? (Object.keys(raioX.votos_por_municipio)[0] ?? null) : null;
  const [meta, setMeta] = useState<Meta>("media");
  const [cidade, setCidade] = useState<string | null>(cidadeDele);

  const seletorMeta = (
    <div className="inline-flex rounded-xl border border-tinta-200 bg-tinta-50 p-1 text-[12px]">
      {(["media", "melhores"] as const).map((m) => (
        <button
          key={m}
          onClick={() => setMeta(m)}
          className={`rounded-lg px-3 py-1.5 font-bold transition ${meta === m ? "bg-tinta-800 text-white" : "text-tinta-600"}`}
        >
          {m === "media" ? "Meta: sua média" : "Meta: suas melhores"}
        </button>
      ))}
    </div>
  );

  if (cidade)
    return (
      <OportunidadesCidade
        raioX={raioX}
        municipio={cidade}
        uf={ufMapa}
        meta={meta}
        seletorMeta={seletorMeta}
        onVoltar={municipal ? null : () => setCidade(null)}
      />
    );

  if (!base)
    return (
      <div className={CAIXA}>
        <SemDado>O eleitorado por cidade desta eleição ainda não foi importado: sem ele não há como medir o espaço que falta.</SemDado>
      </div>
    );

  return <OportunidadesEstado raioX={raioX} uf={ufMapa} meta={meta} seletorMeta={seletorMeta} onAbrir={setCidade} />;
}

function OportunidadesEstado({
  raioX,
  uf,
  meta,
  seletorMeta,
  onAbrir,
}: {
  raioX: RaioXCandidato;
  uf: string;
  meta: Meta;
  seletorMeta: ReactNode;
  onAbrir: (m: string) => void;
}) {
  const c = raioX.candidato;
  const unidades = useMemo<Unidade[]>(
    () =>
      Object.entries(raioX.base_por_municipio ?? {}).map(([nome, b]) => ({
        nome,
        aptos: b.aptos,
        votos: raioX.votos_por_municipio[nome] ?? 0,
      })),
    [raioX],
  );
  const alvo = useMemo(() => calcularMeta(unidades, meta), [unidades, meta]);
  const linhas = useMemo(() => comPotencial(unidades, alvo).sort((a, b) => b.potencial - a.potencial), [unidades, alvo]);
  const [busca, setBusca] = useState("");

  const abaixo = linhas.filter((l) => l.potencial > 0);
  const total = abaixo.reduce((s, l) => s + l.potencial, 0);
  const top10 = abaixo.slice(0, 10).reduce((s, l) => s + l.potencial, 0);
  const votos = unidades.reduce((s, u) => s + u.votos, 0);
  const faixas = faixasPotencial(abaixo.map((l) => l.potencial));

  const apelidos = (APELIDOS_MUNICIPIOS as Record<string, Record<string, string>>)[uf] ?? {};
  const chaveMalha = (m: string) => apelidos[chave(m)] ?? chave(m);
  const porChave = useMemo(() => new Map(linhas.map((l) => [chaveMalha(l.nome), l])), [linhas]); // eslint-disable-line react-hooks/exhaustive-deps

  const pintura: PinturaMapa = {
    cor: (k) => {
      const l = porChave.get(k);
      if (!l) return null;
      return l.potencial > 0 ? corDoVoto(l.potencial, faixas) : ACIMA_DA_META;
    },
    dica: (k) => {
      const l = porChave.get(k);
      if (!l) return "sem eleitorado nos dados";
      return l.potencial > 0
        ? `${fatiaTxt(l.fatia)} do eleitorado hoje · faltam ${fmt(l.potencial)} votos para a meta`
        : `${fatiaTxt(l.fatia)} do eleitorado · já acima da meta`;
    },
    legenda: [{ cor: ACIMA_DA_META, rotulo: "já acima da meta" }, ...faixas.map((f) => ({ cor: f.cor, rotulo: `faltam ${f.rotulo}` }))],
  };

  const filtro = busca.trim() ? chave(busca) : "";
  const lista = (filtro ? linhas.filter((l) => chave(l.nome).includes(filtro)) : abaixo).slice(0, 60);

  return (
    <div className="space-y-4">
      <div className={CAIXA}>
        <Titulo
          icone={<Target size={13} />}
          ajuda="aba-oportunidades"
          sobre={`Oportunidades em ${uf}`}
          titulo={`Onde ${c.nome_urna} tem mais espaço para crescer`}
          nota="Quantos votos faltam em cada cidade para chegar à meta. Cidade grande e fraca vai para o topo."
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          {seletorMeta}
          <p className="text-[12px] text-tinta-500">
            Meta: <b className="text-tinta-800">{fatiaTxt(alvo)} do eleitorado</b>
            {meta === "media" ? " — a fatia que ele fez no estado." : " — o nível que ele alcança nas cidades onde vai melhor."}
          </p>
        </div>
      </div>

      <ComoLer
        candidato={c.nome_urna}
        exemplo={abaixo[0] ?? null}
        artigo="em"
        alvo={alvo}
        meta={meta}
        ondeMeta={`em ${uf}`}
        lugares="todas as cidades"
      />

      <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
        <Numero rotulo="Votos hoje" valor={fmt(votos)} nota={`${c.ano} · ${c.cargo.toLowerCase()}`} />
        <Numero rotulo="Votos em jogo" valor={`+${fmt(total)}`} nota={votos ? `${pct((total / votos) * 100, 0)} a mais, batendo a meta` : "batendo a meta"} />
        <Numero rotulo="Cidades abaixo" valor={`${fmt(abaixo.length)} de ${fmt(linhas.length)}`} nota="abaixo da meta" />
        <Numero rotulo="Concentração" valor={total ? pct((top10 / total) * 100, 0) : "—"} nota="dos votos em jogo nas 10 primeiras" />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className={`${CAIXA} xl:col-span-7`}>
          <MapaVotos
            uf={uf}
            votosPorMunicipio={Object.fromEntries(linhas.map((l) => [l.nome, l.aptos]))}
            pintura={pintura}
            onAbrirMunicipio={(nome) => {
              const k = chave(nome);
              const achou = linhas.find((l) => chaveMalha(l.nome) === k || chave(l.nome) === k);
              if (achou) onAbrir(achou.nome);
            }}
          />
          <p className="mt-2 text-[11.5px] text-tinta-500">Clique numa cidade para ver em que bairros e locais de votação está o espaço.</p>
        </div>
        <div className={`${CAIXA} xl:col-span-5`}>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-tinta-500">Onde estão os votos em jogo</p>
          <div className="relative mb-3">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-tinta-400" />
            <input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Procurar cidade…"
              className="h-10 w-full rounded-xl border border-tinta-200 bg-white pl-9 pr-3 text-[13px] outline-none focus:border-tema"
            />
          </div>
          <Tabela linhas={lista} alvo={alvo} onAbrir={onAbrir} vazio={filtro ? "Nenhuma cidade com esse nome." : "Nenhuma cidade abaixo da meta."} />
        </div>
      </div>
    </div>
  );
}

/** Uma cidade por dentro: em que bairros e locais ele está abaixo do que faz na própria cidade. */
function OportunidadesCidade({
  raioX,
  municipio,
  uf,
  meta,
  seletorMeta,
  onVoltar,
}: {
  raioX: RaioXCandidato;
  municipio: string;
  uf: string;
  meta: Meta;
  seletorMeta: ReactNode;
  onVoltar: (() => void) | null;
}) {
  const c = raioX.candidato;
  const [dados, setDados] = useState<Local[] | null | undefined>(undefined);
  const [malha, setMalha] = useState<{ url: string; m: MalhaSalvador } | null>(null);

  useEffect(() => {
    let vivo = true;
    fetch(`/api/eleicao?${new URLSearchParams({ candidatoId: String(c.id), municipio, uf, todos: "1" })}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => vivo && setDados(j ? ((j.locais ?? []) as Local[]) : null))
      .catch(() => vivo && setDados(null));
    carregarIndiceBairros()
      .then((ind) => {
        const url = ind[uf]?.[municipio];
        if (url) return carregarMalhaBairros(url).then((m) => vivo && setMalha({ url, m }));
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [c.id, municipio, uf]);

  const locais = useMemo(
    () =>
      (dados ?? []).map((l) => ({
        nome: l.local,
        votos: l.votos,
        aptos: l.eleitores ?? 0,
        bairro: malha?.m.locais?.[`${l.zona}_${l.nr}`] ?? l.bairro,
      })),
    [dados, malha],
  );
  const semEleitorado = locais.filter((l) => !l.aptos).length;
  const alvo = useMemo(() => calcularMeta(locais, meta), [locais, meta]);
  const lP = useMemo(() => comPotencial(locais, alvo), [locais, alvo]);

  // Bairro: soma dos locais. O espaço do bairro é a soma do espaço dos locais
  // dele — o mesmo número que a lista de locais mostra, somado.
  const bP = useMemo(() => {
    const soma = new Map<string, ComPotencial>();
    for (const l of lP) {
      if (!l.bairro) continue;
      const b = soma.get(l.bairro) ?? { nome: l.bairro, votos: 0, aptos: 0, fatia: 0, potencial: 0 };
      b.votos += l.votos;
      b.aptos += l.aptos;
      b.potencial += l.potencial;
      soma.set(l.bairro, b);
    }
    return [...soma.values()].map((b) => ({ ...b, fatia: b.aptos ? b.votos / b.aptos : 0 }));
  }, [lP]);

  const un = unidadeDe(malha?.m);
  const total = lP.reduce((s, l) => s + l.potencial, 0);
  const votos = locais.reduce((s, l) => s + l.votos, 0);
  const faixas = faixasPotencial(bP.filter((b) => b.potencial > 0).map((b) => b.potencial));
  const ord = <T extends ComPotencial>(xs: T[]) => [...xs].filter((x) => x.potencial > 0).sort((a, b) => b.potencial - a.potencial);

  return (
    <div className="space-y-4">
      <div className={`${CAIXA} flex flex-wrap items-center justify-between gap-3`}>
        <div className="flex min-w-0 items-center gap-3">
          {onVoltar && (
            <button
              onClick={onVoltar}
              className="flex shrink-0 items-center gap-2 rounded-xl border border-tinta-200 bg-tinta-50 px-3 py-2 text-[12.5px] font-bold text-tinta-700 hover:bg-tinta-100"
            >
              <ArrowLeft size={16} /> {uf}
            </button>
          )}
          <div className="min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-500">
              <Target size={12} /> Oportunidades · {c.nome_urna}
            </p>
            <h2 className="text-[17px] font-bold leading-tight text-tinta-900">
              <span className="block truncate">{municipio}</span>
              {dados && locais.length > 0 && (
                <span className="block text-[13.5px] font-semibold tabular-nums text-tinta-600">
                  {fmt(votos)} votos · +{fmt(total)} em jogo
                </span>
              )}
            </h2>
          </div>
        </div>
        <div className="flex flex-col items-start gap-1 sm:items-end">
          {seletorMeta}
          {dados && locais.length > 0 && (
            <p className="text-[11.5px] text-tinta-500">
              Meta na cidade: <b className="text-tinta-800">{fatiaTxt(alvo)} do eleitorado de cada local</b>
            </p>
          )}
        </div>
      </div>

      {dados === undefined && (
        <div className={CAIXA}>
          <Carregando linhas={6} />
        </div>
      )}
      {dados === null && (
        <div className={CAIXA}>
          <SemDado>Não consegui ler os locais de votação desta cidade.</SemDado>
        </div>
      )}
      {dados && !locais.length && (
        <div className={CAIXA}>
          <SemDado>O detalhe por local de votação desta cidade ainda não foi gerado.</SemDado>
        </div>
      )}

      {dados && locais.length > 0 && (
        <>
          <ComoLer
            candidato={c.nome_urna}
            exemplo={ord(lP)[0] ?? null}
            artigo="no local"
            alvo={alvo}
            meta={meta}
            ondeMeta={`em ${municipio}`}
            lugares={`todos os ${un.varios} e locais de votação`}
          />
          {malha && bP.length > 0 && (
            <div className={CAIXA}>
              <Titulo
                sobre={`Por ${un.um}`}
                titulo={`Onde está o espaço em ${municipio}`}
                nota={`Votos que faltam para cada ${un.um} chegar à meta, somando os locais de votação dele. Toque num ${un.um} para ver o número.`}
              />
              <BairrosSalvador
                key={meta}
                url={malha.url}
                bairros={bP.map((b) => ({ nome: b.nome, votos: b.potencial }))}
                pintura={{
                  cor: (v) => (v > 0 ? corDoVoto(v, faixas) : ACIMA_DA_META),
                  legenda: [{ cor: ACIMA_DA_META, rotulo: "já acima da meta" }, ...faixas.map((f) => ({ cor: f.cor, rotulo: `faltam ${f.rotulo}` }))],
                  formatar: potTxt,
                  titulo: "Votos em jogo",
                  rodape: `${bP.filter((b) => b.potencial > 0).length} ${un.varios} abaixo da meta e ${bP.filter((b) => !b.potencial).length} acima.`,
                }}
              />
            </div>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <div className={CAIXA}>
              <Titulo sobre={un.varios} titulo={`Por ${un.um}`} />
              <Tabela linhas={ord(bP).slice(0, 40)} alvo={alvo} vazio={`Nenhum ${un.um} abaixo da meta.`} />
            </div>
            <div className={CAIXA}>
              <Titulo sobre="Locais de votação" titulo={`${fmt(locais.length)} locais`} />
              <Tabela linhas={ord(lP).slice(0, 60)} alvo={alvo} vazio="Nenhum local abaixo da meta." />
            </div>
          </div>
          {semEleitorado > 0 && (
            <p className="px-1 text-[11.5px] text-tinta-500">
              {semEleitorado} {semEleitorado === 1 ? "local não tem" : "locais não têm"} o eleitorado nos dados do TSE e {semEleitorado === 1 ? "ficou" : "ficaram"} fora da conta.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/**
 * A ideia da aba em linguagem de gente, com a conta feita nos números do
 * próprio candidato: o primeiro lugar da lista vira o exemplo. Quem nunca viu
 * "fatia do eleitorado" entende pelos três passos; quem já entendeu recolhe.
 */
function ComoLer({
  candidato,
  exemplo,
  artigo,
  alvo,
  meta,
  ondeMeta,
  lugares,
}: {
  candidato: string;
  exemplo: ComPotencial | null;
  artigo: string;
  alvo: number;
  meta: Meta;
  ondeMeta: string;
  lugares: string;
}) {
  const daMeta = meta === "media" ? `a fatia que ele fez ${ondeMeta}` : `o nível que ele alcança onde vai melhor ${ondeMeta}`;
  const nome = exemplo ? `${artigo} ${exemplo.nome}` : "";
  return (
    <details open className="group rounded-[20px] border border-[#f3d9a8] bg-[#fffaf0] p-5 sm:p-6">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-[15px] font-bold text-tinta-900">
          <Lightbulb size={17} className="text-[#c9661b]" /> O que é uma oportunidade?
        </span>
        <span className="text-[12px] font-semibold text-tinta-500 group-open:hidden">Mostrar</span>
        <span className="hidden text-[12px] font-semibold text-tinta-500 group-open:inline">Esconder</span>
      </summary>

      <p className="mt-3 max-w-3xl text-[13.5px] leading-relaxed text-tinta-700">
        É um lugar onde <b>muita gente vota</b> e <b>{candidato} ainda tem pouco voto</b> — comparado com o que ele mesmo já
        consegue em outros lugares. Se ele fizesse ali o que já faz no geral, ganharia mais votos. Essa diferença é o que
        chamamos de <b>votos em jogo</b>.
      </p>

      {exemplo && (
        <>
          <p className="mt-4 text-[11px] font-bold uppercase tracking-wider text-[#a5521a]">A conta, com um exemplo de verdade</p>
          <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
            <Passo n={1} titulo="Quantos votam ali">
              {artigo === "em" ? "Em" : artigo.charAt(0).toUpperCase() + artigo.slice(1)} <b>{exemplo.nome}</b> votam{" "}
              <b>{fmt(exemplo.aptos)}</b> eleitores.
            </Passo>
            <Passo n={2} titulo="Quanto ele já tem">
              {candidato} teve <b>{fmt(exemplo.votos)}</b> votos ali: <b>{fatiaTxt(exemplo.fatia)}</b> dos eleitores.
            </Passo>
            <Passo n={3} titulo="Quanto poderia ter">
              Com a meta de <b>{fatiaTxt(alvo)}</b> ({daMeta}), seriam <b>{fmt(Math.round(alvo * exemplo.aptos))}</b> votos.
            </Passo>
          </div>
          <p className="mt-3 rounded-xl bg-white px-4 py-3 text-[13.5px] text-tinta-800 ring-1 ring-[#f3d9a8]">
            A diferença — <b className="text-[#86390f]">+{fmt(exemplo.potencial)} votos</b> — são os votos em jogo {nome}. A aba faz
            essa conta para {lugares} e põe no topo onde a diferença é maior.
          </p>
        </>
      )}

      <div className="mt-4 grid gap-x-6 gap-y-2 text-[12.5px] leading-relaxed text-tinta-600 sm:grid-cols-2">
        <p>
          <b className="text-tinta-800">Por que a meta vem dele mesmo?</b>{" "}Porque é um nível que ele já provou que alcança. &quot;Sua
          média&quot; é a fatia que ele fez no total. &quot;Suas melhores&quot; é mais ambiciosa: o nível dos lugares onde ele vai melhor.
        </p>
        <p>
          <b className="text-tinta-800">Como ler o mapa e a lista.</b>{" "}Quanto mais escuro o laranja, mais votos em jogo. Verde-claro é
          onde ele já passou da meta. Na lista, &quot;Hoje&quot; é a fatia dos eleitores que já votou nele.
        </p>
        <p className="sm:col-span-2">
          <b className="text-tinta-800">Atenção:</b>{" "}é espaço, não promessa. Um lugar pode ser fraco por motivo que não muda fácil
          (reduto de adversário, outra região, outro perfil de eleitor). Use para escolher onde olhar primeiro.
        </p>
      </div>
    </details>
  );
}

function Passo({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-white p-3.5 ring-1 ring-[#f3d9a8]">
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-tinta-500">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#ee9b3b] text-[11px] text-white">{n}</span>
        {titulo}
      </p>
      <p className="mt-1.5 text-[13px] leading-snug text-tinta-700">{children}</p>
    </div>
  );
}

function Numero({ rotulo, valor, nota }: { rotulo: string; valor: string; nota: string }) {
  return (
    <div className="min-w-0 rounded-[20px] border border-tinta-200 bg-white p-4">
      <p className="text-[10.5px] font-bold uppercase tracking-wider text-tinta-500">{rotulo}</p>
      <p className="tabular mt-2 text-xl font-extrabold text-tinta-900">{valor}</p>
      <p className="text-[11px] text-tinta-500">{nota}</p>
    </div>
  );
}

/** Lugar · eleitores · fatia hoje · votos em jogo. No celular sai a coluna de eleitores, para o nome do local caber. */
function Tabela({ linhas, alvo, onAbrir, vazio }: { linhas: ComPotencial[]; alvo: number; onAbrir?: (nome: string) => void; vazio: string }) {
  if (!linhas.length) return <p className="text-[12px] text-tinta-500">{vazio}</p>;
  const maior = Math.max(...linhas.map((l) => l.potencial), 1);
  return (
    <div className="max-h-[440px] overflow-y-auto overscroll-contain pr-1">
      <div className="sticky top-0 z-[1] flex items-center gap-2 bg-white pb-1.5 text-[10px] font-bold uppercase tracking-wider text-tinta-400">
        <span className="min-w-0 flex-1">Lugar</span>
        <span className="hidden w-[64px] shrink-0 text-right sm:block">Eleitores</span>
        <span className="w-[52px] shrink-0 text-right">Hoje</span>
        <span className="w-[68px] shrink-0 text-right">Em jogo</span>
      </div>
      <div className="space-y-1">
        {linhas.map((l, i) => {
          const conteudo = (
            <>
              <span className="min-w-0 flex-1 text-left">
                <span className="line-clamp-2 block break-words leading-snug text-tinta-800" title={l.nome}>
                  {l.nome}
                </span>
                <span className="mt-0.5 block h-1 rounded-full bg-tinta-100">
                  <span className="block h-1 rounded-full bg-[#ee9b3b]" style={{ width: `${(l.potencial / maior) * 100}%` }} />
                </span>
              </span>
              <span className="tabular hidden w-[64px] shrink-0 text-right text-tinta-500 sm:block">{fmt(l.aptos)}</span>
              <span className={`tabular w-[52px] shrink-0 text-right ${l.fatia < alvo ? "text-tinta-500" : "text-[#11665a]"}`}>{fatiaTxt(l.fatia)}</span>
              <span className="tabular w-[68px] shrink-0 text-right font-bold text-[#86390f]">{potTxt(l.potencial)}</span>
            </>
          );
          return onAbrir ? (
            <button key={`${l.nome}-${i}`} onClick={() => onAbrir(l.nome)} className="flex w-full min-w-0 items-center gap-2 rounded-md py-0.5 text-[12px] hover:bg-tinta-50">
              {conteudo}
            </button>
          ) : (
            <div key={`${l.nome}-${i}`} className="flex min-w-0 items-center gap-2 py-0.5 text-[12px]">
              {conteudo}
            </div>
          );
        })}
      </div>
    </div>
  );
}
