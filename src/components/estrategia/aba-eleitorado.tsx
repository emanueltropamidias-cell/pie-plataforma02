"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Lightbulb, Users, X } from "lucide-react";
import { chave } from "@/lib/eleicao";
import APELIDOS_MUNICIPIOS from "@/lib/municipios-apelidos.json";
import { RAMPA_PERFIL } from "@/lib/rampa-votos";
import { MapaVotos, type PinturaMapa } from "@/components/estrategia/mapa-votos";
import type { RaioXCandidato } from "@/components/estrategia/painel-estrategia-eleitoral";
import { CAIXA, Carregando, SemDado, Titulo, fmt, pct } from "./comum";

// Eleitorado: quem vota, e em que tipo de cidade o candidato vai melhor.
//
// O voto é secreto: ninguém sabe em quem a mulher de 30 anos votou. O que o TSE
// publica é o perfil do eleitorado de cada cidade (gênero, idade, escolaridade).
// Daí saem duas leituras, as duas por CIDADE e nunca por pessoa:
//   · "Onde ele tem voto": o perfil médio das cidades, pesado pelos votos dele.
//     Se metade dos votos veio de cidades com 60% de mulheres, isso puxa a média.
//   · O cruzamento: as cidades em quatro grupos do mesmo tamanho (em eleitores),
//     do menos ao mais jovem, por exemplo, e a fatia que ele fez em cada grupo.
// Por isso a tela fala sempre em "cidades mais jovens", nunca em "os jovens
// votam nele" — essa segunda frase o dado não sustenta.

type PerfilCidade = { t: number; g: Record<string, number>; i: number[]; e: number[] };
type PerfilEstado = Record<string, PerfilCidade>;

const MUNICIPAIS = new Set(["VEREADOR", "PREFEITO", "VICE-PREFEITO"]);
const FAIXAS_IDADE = ["16 a 24", "25 a 34", "35 a 44", "45 a 59", "60 a 69", "70 ou mais"];
const ESCOLARIDADE = ["Analfabeto", "Lê e escreve", "Fundamental", "Médio", "Superior"];

type Recorte = "mulheres" | "jovens" | "idosos" | "superior" | "fundamental";
const RECORTES: { id: Recorte; rotulo: string; mais: string; menos: string; de: (p: PerfilCidade) => number }[] = [
  { id: "mulheres", rotulo: "Mulheres", mais: "com mais mulheres", menos: "com menos mulheres", de: (p) => p.g.FEMININO ?? 0 },
  { id: "jovens", rotulo: "Jovens (16 a 24)", mais: "mais jovens", menos: "menos jovens", de: (p) => p.i[0] ?? 0 },
  { id: "idosos", rotulo: "60 anos ou mais", mais: "mais velhas", menos: "menos velhas", de: (p) => (p.i[4] ?? 0) + (p.i[5] ?? 0) },
  { id: "superior", rotulo: "Ensino superior", mais: "com mais diploma", menos: "com menos diploma", de: (p) => p.e[4] ?? 0 },
  {
    id: "fundamental",
    rotulo: "Até o fundamental",
    mais: "com menos estudo",
    menos: "com mais estudo",
    de: (p) => (p.e[0] ?? 0) + (p.e[1] ?? 0) + (p.e[2] ?? 0),
  },
];

const fatia = (p: PerfilCidade, r: (typeof RECORTES)[number]) => (p.t ? r.de(p) / p.t : 0);
const pctTxt = (f: number) => pct(f * 100, f * 100 < 10 ? 1 : 0);

/** Soma o perfil de várias cidades, com peso (eleitores ou votos). */
function somar(cidades: { p: PerfilCidade; peso: number }[]) {
  const g = { FEMININO: 0, MASCULINO: 0 };
  const i = FAIXAS_IDADE.map(() => 0);
  const e = ESCOLARIDADE.map(() => 0);
  let pesoTotal = 0;
  for (const { p, peso } of cidades) {
    if (!p.t || !peso) continue;
    const k = peso / p.t;
    pesoTotal += peso;
    g.FEMININO += (p.g.FEMININO ?? 0) * k;
    g.MASCULINO += (p.g.MASCULINO ?? 0) * k;
    p.i.forEach((n, j) => (i[j] += n * k));
    p.e.forEach((n, j) => (e[j] += n * k));
  }
  const d = pesoTotal || 1;
  return {
    peso: pesoTotal,
    mulheres: g.FEMININO / d,
    homens: g.MASCULINO / d,
    idade: i.map((n) => n / d),
    escolaridade: e.map((n) => n / d),
  };
}
type Retrato = ReturnType<typeof somar>;

function usePerfilEstado(ano: number, uf: string) {
  const [estado, setEstado] = useState<{ k: string; dados: PerfilEstado | null } | null>(null);
  const k = `${ano}|${uf}`;
  useEffect(() => {
    let vivo = true;
    fetch(`/api/eleicao?${new URLSearchParams({ perfil_estado: "1", ano: String(ano), uf })}`)
      .then((r) => (r.ok ? r.json() : { dados: null }))
      .then((j) => vivo && setEstado({ k, dados: (j?.dados ?? null) as PerfilEstado | null }))
      .catch(() => vivo && setEstado({ k, dados: null }));
    return () => {
      vivo = false;
    };
  }, [ano, uf, k]);
  return estado?.k === k ? estado.dados : undefined;
}

export function AbaEleitorado({ raioX, ufMapa }: { raioX: RaioXCandidato; ufMapa: string }) {
  const c = raioX.candidato;
  const perfil = usePerfilEstado(c.ano, ufMapa);
  const municipal = MUNICIPAIS.has(c.cargo);

  if (perfil === undefined)
    return (
      <div className={CAIXA}>
        <Carregando linhas={4} />
      </div>
    );
  if (!perfil || !Object.keys(perfil).length)
    return (
      <div className={CAIXA}>
        <SemDado>O perfil do eleitorado de {ufMapa} em {c.ano} ainda não foi importado.</SemDado>
      </div>
    );

  if (municipal) {
    const cidade = Object.keys(raioX.votos_por_municipio)[0] ?? c.nm_ue;
    return <EleitoradoCidade raioX={raioX} perfil={perfil} uf={ufMapa} cidade={cidade} />;
  }
  return <EleitoradoEstado raioX={raioX} perfil={perfil} uf={ufMapa} />;
}

// ── Estado ─────────────────────────────────────────────────────────────────

function EleitoradoEstado({ raioX, perfil, uf }: { raioX: RaioXCandidato; perfil: PerfilEstado; uf: string }) {
  const c = raioX.candidato;
  const [recorteId, setRecorteId] = useState<Recorte>("jovens");
  const [aberta, setAberta] = useState<string | null>(null);
  const recorte = RECORTES.find((r) => r.id === recorteId)!;

  // Votos do candidato pela chave do nome, para casar com o arquivo de perfil.
  const votosPorChave = useMemo(() => {
    const m = new Map<string, number>();
    for (const [nome, v] of Object.entries(raioX.votos_por_municipio)) m.set(chave(nome), (m.get(chave(nome)) ?? 0) + v);
    return m;
  }, [raioX]);

  const cidades = useMemo(
    () => Object.entries(perfil).map(([nome, p]) => ({ nome, p, votos: votosPorChave.get(chave(nome)) ?? 0 })),
    [perfil, votosPorChave],
  );
  const doEstado = useMemo(() => somar(cidades.map((x) => ({ p: x.p, peso: x.p.t }))), [cidades]);
  const doCandidato = useMemo(() => somar(cidades.map((x) => ({ p: x.p, peso: x.votos }))), [cidades]);

  // Quatro grupos com o mesmo número de eleitores, do menor ao maior valor do recorte.
  const grupos = useMemo(() => {
    const ord = [...cidades].filter((x) => x.p.t > 0).sort((a, b) => fatia(a.p, recorte) - fatia(b.p, recorte));
    const total = ord.reduce((s, x) => s + x.p.t, 0);
    const gs = [0, 1, 2, 3].map(() => ({ cidades: 0, eleitores: 0, votos: 0, de: Infinity, ate: 0 }));
    let acum = 0;
    for (const x of ord) {
      const g = gs[Math.min(3, Math.floor((acum / total) * 4))];
      acum += x.p.t;
      g.cidades += 1;
      g.eleitores += x.p.t;
      g.votos += x.votos;
      const f = fatia(x.p, recorte);
      g.de = Math.min(g.de, f);
      g.ate = Math.max(g.ate, f);
    }
    return gs.map((g) => ({ ...g, fatia: g.eleitores ? g.votos / g.eleitores : 0 }));
  }, [cidades, recorte]);

  const totalVotos = cidades.reduce((s, x) => s + x.votos, 0);
  const apelidos = (APELIDOS_MUNICIPIOS as Record<string, Record<string, string>>)[uf] ?? {};
  const chaveMalha = (m: string) => apelidos[chave(m)] ?? chave(m);
  const porChave = useMemo(() => new Map(cidades.map((x) => [chaveMalha(x.nome), x])), [cidades]); // eslint-disable-line react-hooks/exhaustive-deps

  // Cortes do mapa: quintis da fatia do recorte entre as cidades.
  const cortes = useMemo(() => {
    const v = cidades.map((x) => fatia(x.p, recorte)).sort((a, b) => a - b);
    return [0.2, 0.4, 0.6, 0.8].map((q) => v[Math.floor(q * (v.length - 1))] ?? 0);
  }, [cidades, recorte]);
  const corDe = (f: number) => RAMPA_PERFIL[cortes.filter((x) => f > x).length];
  const pintura: PinturaMapa = {
    cor: (k) => {
      const x = porChave.get(k);
      return x ? corDe(fatia(x.p, recorte)) : null;
    },
    dica: (k) => {
      const x = porChave.get(k);
      if (!x) return "sem perfil nos dados";
      return `${pctTxt(fatia(x.p, recorte))} do eleitorado · ${recorte.rotulo.toLowerCase()} · ${c.nome_urna}: ${fmt(x.votos)} votos`;
    },
    legenda: RAMPA_PERFIL.map((cor, i) => ({
      cor,
      rotulo: i === 0 ? `até ${pctTxt(cortes[0])}` : i === 4 ? `acima de ${pctTxt(cortes[3])}` : `${pctTxt(cortes[i - 1])} a ${pctTxt(cortes[i])}`,
    })),
  };

  const cidadeAberta = aberta ? cidades.find((x) => x.nome === aberta) : null;
  const melhor = grupos.reduce((a, b) => (b.fatia > a.fatia ? b : a), grupos[0]);
  const [g1, , , g4] = grupos;
  const razao = g1.fatia && g4.fatia ? g4.fatia / g1.fatia : 0;
  const leitura =
    !totalVotos
      ? null
      : razao > 1.25
        ? `${c.nome_urna} vai melhor nas cidades ${recorte.mais}: ${pctTxt(g4.fatia)} do eleitorado, contra ${pctTxt(g1.fatia)} nas ${recorte.menos}.`
        : razao && razao < 0.8
          ? `${c.nome_urna} vai melhor nas cidades ${recorte.menos}: ${pctTxt(g1.fatia)} do eleitorado, contra ${pctTxt(g4.fatia)} nas ${recorte.mais}.`
          : `Por esse recorte, quase não muda: ${c.nome_urna} faz parecido nas cidades ${recorte.mais} e nas ${recorte.menos}.`;

  return (
    <div className="space-y-4">
      <div className={CAIXA}>
        <Titulo
          icone={<Users size={13} />}
          ajuda="aba-eleitorado"
          sobre={`Eleitorado de ${uf} · ${c.ano}`}
          titulo={`Quem vota em ${uf}, e onde ${c.nome_urna} encaixa`}
          nota={`${fmt(doEstado.peso)} eleitores em ${fmt(cidades.length)} cidades, pelo cadastro do TSE.`}
        />
        <ComoLer candidato={c.nome_urna} />
      </div>

      <div className={CAIXA}>
        <p className="text-[11px] font-bold uppercase tracking-wider text-tinta-500">O retrato</p>
        <p className="mt-0.5 text-[12.5px] text-tinta-600">
          <Marca cor="bg-tinta-300" /> eleitorado de {uf} <span className="mx-1.5 text-tinta-300">·</span>
          <Marca cor="bg-[#7258a3]" /> cidades onde {c.nome_urna} tem voto, pesadas pelos votos
        </p>
        <RetratoComparado a={doEstado} b={totalVotos ? doCandidato : null} />
      </div>

      <div className="grid gap-4 xl:grid-cols-12">
        <div className={`${CAIXA} xl:col-span-7`}>
          <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-tinta-500">O cruzamento: escolha um recorte</p>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {RECORTES.map((r) => (
              <button
                key={r.id}
                onClick={() => setRecorteId(r.id)}
                className={`rounded-full border px-3 py-1.5 text-[12px] font-bold transition ${
                  r.id === recorteId ? "border-[#45306e] bg-[#45306e] text-white" : "border-tinta-200 bg-white text-tinta-600 hover:bg-tinta-50"
                }`}
              >
                {r.rotulo}
              </button>
            ))}
          </div>
          <MapaVotos
            uf={uf}
            votosPorMunicipio={Object.fromEntries(cidades.map((x) => [x.nome, x.p.t]))}
            pintura={pintura}
            onAbrirMunicipio={(nome) => {
              const k = chave(nome);
              const achou = cidades.find((x) => chaveMalha(x.nome) === k || chave(x.nome) === k);
              if (achou) setAberta(achou.nome);
            }}
          />
          <p className="mt-2 text-[11.5px] text-tinta-500">
            Quanto mais escuro, maior a fatia de {recorte.rotulo.toLowerCase()} no eleitorado. Clique numa cidade para ver o retrato dela.
          </p>
        </div>

        <div className={`${CAIXA} xl:col-span-5`}>
          {cidadeAberta ? (
            <>
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-tinta-500">Retrato da cidade</p>
                  <p className="truncate text-[16px] font-bold text-tinta-900">{cidadeAberta.nome}</p>
                  <p className="text-[12px] text-tinta-500">
                    {fmt(cidadeAberta.p.t)} eleitores · {c.nome_urna}: {fmt(cidadeAberta.votos)} votos (
                    {pctTxt(cidadeAberta.p.t ? cidadeAberta.votos / cidadeAberta.p.t : 0)})
                  </p>
                </div>
                <button onClick={() => setAberta(null)} className="rounded-lg p-1.5 text-tinta-500 hover:bg-tinta-100" aria-label="Fechar">
                  <X size={16} />
                </button>
              </div>
              <p className="mb-1 text-[12px] text-tinta-600">
                <Marca cor="bg-tinta-300" /> {uf} <span className="mx-1.5 text-tinta-300">·</span>
                <Marca cor="bg-[#7258a3]" /> {cidadeAberta.nome}
              </p>
              <RetratoComparado a={doEstado} b={somar([{ p: cidadeAberta.p, peso: cidadeAberta.p.t }])} compacto />
            </>
          ) : (
            <>
              <p className="text-[11px] font-bold uppercase tracking-wider text-tinta-500">Quanto ele faz em cada tipo de cidade</p>
              <p className="mt-0.5 text-[12px] text-tinta-500">
                As cidades em quatro grupos com o mesmo número de eleitores, das {recorte.menos} às {recorte.mais}.
              </p>
              <div className="mt-4 space-y-3">
                {grupos.map((g, i) => (
                  <div key={i}>
                    <div className="flex items-baseline justify-between gap-2 text-[12.5px]">
                      <span className="font-semibold text-tinta-800">
                        {i === 0 ? `As ${recorte.menos}` : i === 3 ? `As ${recorte.mais}` : `${i + 1}º grupo`}
                        <span className="ml-1.5 font-normal text-tinta-500">
                          {pctTxt(g.de)} a {pctTxt(g.ate)} · {fmt(g.cidades)} cidades
                        </span>
                      </span>
                      <span className="tabular font-bold text-tinta-900">{pctTxt(g.fatia)}</span>
                    </div>
                    <span className="mt-1 block h-2.5 overflow-hidden rounded-full bg-tinta-100">
                      <span
                        className={`block h-full rounded-full ${g === melhor ? "bg-[#45306e]" : "bg-[#a088c6]"}`}
                        style={{ width: `${melhor.fatia ? (g.fatia / melhor.fatia) * 100 : 0}%` }}
                      />
                    </span>
                  </div>
                ))}
              </div>
              {leitura && (
                <p className="mt-4 flex gap-2 rounded-xl bg-[#f4f0f9] px-3.5 py-3 text-[13px] leading-snug text-tinta-800">
                  <Lightbulb size={16} className="mt-0.5 shrink-0 text-[#7258a3]" />
                  <span>{leitura}</span>
                </p>
              )}
              <p className="mt-3 text-[11.5px] leading-relaxed text-tinta-500">
                O número é a fatia do eleitorado do grupo que votou em {c.nome_urna}. Fala de cidades, não de pessoas: não quer dizer que{" "}
                {recorte.rotulo.toLowerCase()} votem mais nele.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ── Cidade (vereador e prefeito) ──────────────────────────────────────────

function EleitoradoCidade({ raioX, perfil, uf, cidade }: { raioX: RaioXCandidato; perfil: PerfilEstado; uf: string; cidade: string }) {
  const c = raioX.candidato;
  const k = chave(cidade);
  const nome = Object.keys(perfil).find((n) => chave(n) === k);
  const doEstado = useMemo(() => somar(Object.values(perfil).map((p) => ({ p, peso: p.t }))), [perfil]);
  if (!nome)
    return (
      <div className={CAIXA}>
        <SemDado>Não achamos o perfil do eleitorado de {cidade} no cadastro do TSE de {c.ano}.</SemDado>
      </div>
    );
  const p = perfil[nome];
  const daCidade = somar([{ p, peso: p.t }]);
  const votos = Object.values(raioX.votos_por_municipio).reduce((s, v) => s + v, 0);

  return (
    <div className="space-y-4">
      <div className={CAIXA}>
        <Titulo
          icone={<Users size={13} />}
          ajuda="aba-eleitorado"
          sobre={`Eleitorado de ${nome} · ${c.ano}`}
          titulo={`Quem vota em ${nome}`}
          nota={`${fmt(p.t)} eleitores · ${c.nome_urna} teve ${fmt(votos)} votos, ${pctTxt(p.t ? votos / p.t : 0)} deles.`}
        />
        <p className="mb-1 text-[12.5px] text-tinta-600">
          <Marca cor="bg-tinta-300" /> média de {uf} <span className="mx-1.5 text-tinta-300">·</span>
          <Marca cor="bg-[#7258a3]" /> {nome}
        </p>
        <RetratoComparado a={doEstado} b={daCidade} />
        <div className="mt-4">
          <SemDado>
            Por enquanto o perfil vem por cidade inteira. O TSE também publica o perfil por local de votação, e é ele que vai dizer em que bairros
            estão os jovens, os mais velhos e os com diploma. Está na fila.
          </SemDado>
        </div>
      </div>
    </div>
  );
}

// ── Peças ─────────────────────────────────────────────────────────────────

function Marca({ cor }: { cor: string }) {
  return <span className={`mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle ${cor}`} />;
}

/** Gênero, idade e escolaridade lado a lado: uma barra cinza (referência) e uma violeta (comparada). */
function RetratoComparado({ a, b, compacto = false }: { a: Retrato; b: Retrato | null; compacto?: boolean }) {
  const blocos: { titulo: string; linhas: { rotulo: string; a: number; b: number | null }[] }[] = [
    {
      titulo: "Gênero",
      linhas: [
        { rotulo: "Mulheres", a: a.mulheres, b: b?.mulheres ?? null },
        { rotulo: "Homens", a: a.homens, b: b?.homens ?? null },
      ],
    },
    { titulo: "Idade", linhas: FAIXAS_IDADE.map((r, i) => ({ rotulo: r, a: a.idade[i], b: b?.idade[i] ?? null })) },
    { titulo: "Escolaridade", linhas: ESCOLARIDADE.map((r, i) => ({ rotulo: r, a: a.escolaridade[i], b: b?.escolaridade[i] ?? null })) },
  ];
  return (
    <div className={`mt-3 grid gap-5 ${compacto ? "" : "md:grid-cols-3"}`}>
      {blocos.map((bl) => {
        const max = Math.max(...bl.linhas.flatMap((l) => [l.a, l.b ?? 0]), 0.01);
        return (
          <div key={bl.titulo} className="min-w-0">
            <p className="mb-2 text-[12px] font-bold text-tinta-800">{bl.titulo}</p>
            <div className="space-y-2">
              {bl.linhas.map((l) => (
                <Linha key={l.rotulo} rotulo={l.rotulo} a={l.a} b={l.b} max={max} />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function Linha({ rotulo, a, b, max }: { rotulo: string; a: number; b: number | null; max: number }) {
  const dif = b === null ? 0 : (b - a) * 100;
  return (
    <div className="text-[12px]">
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-tinta-700">{rotulo}</span>
        <span className="tabular shrink-0 text-tinta-500">
          {pctTxt(a)}
          {b !== null && (
            <>
              {" → "}
              <b className="text-tinta-900">{pctTxt(b)}</b>
              {Math.abs(dif) >= 1 && (
                <span className={`ml-1 font-bold ${dif > 0 ? "text-[#45306e]" : "text-tinta-400"}`}>
                  {dif > 0 ? "+" : "−"}
                  {Math.abs(dif).toFixed(0)}
                </span>
              )}
            </>
          )}
        </span>
      </div>
      <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-tinta-100">
        <span className="block h-full rounded-full bg-tinta-300" style={{ width: `${(a / max) * 100}%` }} />
      </span>
      {b !== null && (
        <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-tinta-100">
          <span className="block h-full rounded-full bg-[#7258a3]" style={{ width: `${(b / max) * 100}%` }} />
        </span>
      )}
    </div>
  );
}

function ComoLer({ candidato }: { candidato: string }) {
  return (
    <details open className="group">
      <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-bold text-[#45306e]">
        <Lightbulb size={15} /> Como ler esta aba
        <span className="text-[11px] font-normal text-tinta-400 group-open:hidden">(abrir)</span>
      </summary>
      <div className="mt-2 grid gap-2.5 sm:grid-cols-3">
        <Passo n={1} titulo="O voto é secreto">
          Ninguém sabe em quem cada pessoa votou. Mas o TSE publica <b>quem são os eleitores</b> de cada cidade: gênero, idade e estudo.
        </Passo>
        <Passo n={2} titulo="Onde ele tem voto">
          Juntamos o perfil das cidades com os votos de <b>{candidato}</b>. Cidade que deu muito voto pesa mais no retrato.
        </Passo>
        <Passo n={3} titulo="O cruzamento">
          Escolha um recorte (jovens, mulheres…) e veja se ele vai melhor nas cidades <b>com mais</b> ou <b>com menos</b> daquele público.
        </Passo>
      </div>
      <p className="mt-3 text-[12px] leading-relaxed text-tinta-500">
        <b className="text-tinta-700">Atenção:</b> a conta é por cidade, não por pessoa. &quot;Vai melhor nas cidades mais jovens&quot; é fato;
        &quot;os jovens votam nele&quot; já é um palpite. Use como pista para onde olhar e o que testar.
      </p>
    </details>
  );
}

function Passo({ n, titulo, children }: { n: number; titulo: string; children: ReactNode }) {
  return (
    <div className="rounded-xl bg-[#f4f0f9] p-3.5">
      <p className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-tinta-500">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#7258a3] text-[11px] text-white">{n}</span>
        {titulo}
      </p>
      <p className="mt-1.5 text-[13px] leading-snug text-tinta-700">{children}</p>
    </div>
  );
}
