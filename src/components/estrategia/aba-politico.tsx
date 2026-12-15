"use client";

import type { ReactNode } from "react";
import { Briefcase, Cake, GraduationCap, Lightbulb, UserRound } from "lucide-react";
import type { CandidatoBusca } from "@/components/estrategia/painel-estrategia-eleitoral";
import { CAIXA, Carregando, SemDado, Titulo, fmt, pct, useExtra } from "./comum";

// Perfil do político: quem é o candidato, perto de quem disputou o mesmo cargo.
// Três réguas, sempre nesta ordem e com as mesmas cores:
//   eleitorado (cinza) · candidatos (azul-ardósia) · eleitos (marinho)
// A pergunta que a aba responde: o candidato se parece com quem vota? E com
// quem costuma ganhar? Os dados são a ficha de candidatura do TSE.

type Grupo = { n: number; mulheres: number; idades: number[]; idadeMediana: number | null; instrucao: number[]; ocupacoes: [string, number][] };
type Pessoa = { nome: string; partido: string; votos: number; eleito: boolean; genero: string; idade: number | null; instrucao: string; ocupacao: string; eu: boolean };
type PerfilPolitico = {
  eu: { genero: string; idade: number | null; instrucao: string; ocupacao: string; chapa: string; nivel: number };
  unidade: string;
  mais_novo_que: number | null;
  todos: Grupo;
  eleitos: Grupo;
  eleitorado: { mulheres: number; idades: number[]; instrucao: number[]; total: number } | null;
  lista: Pessoa[] | null;
};

const FAIXAS_IDADE = ["16 a 24", "25 a 34", "35 a 44", "45 a 59", "60 a 69", "70 ou mais"];
const ESCOLARIDADE = ["Analfabeto", "Lê e escreve", "Fundamental", "Médio", "Superior"];
const COR = { eleitorado: "bg-tinta-300", todos: "bg-[#7192b4]", eleitos: "bg-[#1d3550]" };

const minusculo = (s: string) => s.charAt(0) + s.slice(1).toLowerCase();
/** "MINAS GERAIS" → "Minas Gerais", "SÃO JOÃO DEL REI" → "São João del Rei". */
const nomeProprio = (s: string) =>
  s
    .toLowerCase()
    .split(" ")
    .map((p, i) => (i > 0 && /^(de|da|do|das|dos|del|e)$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1)))
    .join(" ");
const pctDe = (n: number, d: number) => (d ? n / d : 0);
const pctTxt = (f: number) => pct(f * 100, 0);

function faixaDaIdade(a: number) {
  return a < 25 ? 0 : a < 35 ? 1 : a < 45 ? 2 : a < 60 ? 3 : a < 70 ? 4 : 5;
}

/** Mora na área Perfil dos políticos (/estrategia/perfil), não nas abas de Dados eleitorais. */
export function AbaPolitico({ candidato: c }: { candidato: Pick<CandidatoBusca, "id" | "nome_urna" | "cargo" | "ano" | "partido_sigla"> }) {
  const d = useExtra<PerfilPolitico>(c.id, "perfil");

  if (d === undefined)
    return (
      <div className={CAIXA}>
        <Carregando linhas={4} />
      </div>
    );
  if (!d)
    return (
      <div className={CAIXA}>
        <SemDado>A ficha de candidatura de {c.nome_urna} ainda não foi importada.</SemDado>
      </div>
    );

  const { eu, todos, eleitos, eleitorado } = d;
  const mulher = eu.genero === "FEMININO";
  const ele = mulher ? "ela" : "ele";
  const cargo = c.cargo.toLowerCase();
  const temEleitos = eleitos.n > 0;
  const faixaEu = eu.idade !== null ? faixaDaIdade(eu.idade) : -1;

  const fatiaMulheres = {
    eleitorado: eleitorado ? pctDe(eleitorado.mulheres, eleitorado.total) : null,
    todos: pctDe(todos.mulheres, todos.n),
    eleitos: temEleitos ? pctDe(eleitos.mulheres, eleitos.n) : null,
  };
  const somaInstr = (g: number[]) => g.reduce((s, n) => s + n, 0);

  // A frase de abertura: o que mais salta da comparação.
  const frases: string[] = [];
  if (fatiaMulheres.eleitorado !== null)
    frases.push(
      `Mulheres são ${pctTxt(fatiaMulheres.eleitorado)} do eleitorado, ${pctTxt(fatiaMulheres.todos)} dos candidatos${
        fatiaMulheres.eleitos !== null ? ` e ${pctTxt(fatiaMulheres.eleitos)} dos eleitos` : ""
      }.`,
    );
  if (eleitorado && somaInstr(todos.instrucao)) {
    const supEleit = pctDe(eleitorado.instrucao[4], eleitorado.total);
    const supCand = pctDe(todos.instrucao[4], somaInstr(todos.instrucao));
    frases.push(`Têm ensino superior ${pctTxt(supEleit)} dos eleitores e ${pctTxt(supCand)} dos candidatos.`);
  }
  if (todos.idadeMediana !== null)
    frases.push(
      `O candidato típico tem ${todos.idadeMediana} anos${temEleitos && eleitos.idadeMediana !== null ? `; o eleito típico, ${eleitos.idadeMediana}` : ""}.`,
    );

  return (
    <div className="space-y-4">
      <div className={CAIXA}>
        <Titulo
          icone={<UserRound size={13} />}
          ajuda="aba-politico"
          sobre={`Perfil do político · ${nomeProprio(d.unidade)} · ${c.ano}`}
          titulo={`Quem é ${c.nome_urna}, perto de quem disputou para ${cargo}`}
          nota={`Pela ficha de candidatura do TSE. ${fmt(todos.n)} candidatos${temEleitos ? `, ${fmt(eleitos.n)} eleitos` : ""}.`}
        />
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          <Ficha icone={<UserRound size={15} />} rotulo="Gênero" valor={minusculo(eu.genero)} nota={`como ${pctTxt(mulher ? fatiaMulheres.todos : 1 - fatiaMulheres.todos)} dos candidatos`} />
          <Ficha
            icone={<Cake size={15} />}
            rotulo="Idade na eleição"
            valor={eu.idade !== null ? `${eu.idade} anos` : "—"}
            nota={
              d.mais_novo_que === null
                ? ""
                : d.mais_novo_que >= 0.5
                  ? `mais ${mulher ? "nova" : "novo"} que ${pctTxt(d.mais_novo_que)} dos candidatos`
                  : `mais ${mulher ? "velha" : "velho"} que ${pctTxt(1 - d.mais_novo_que)} dos candidatos`
            }
          />
          <Ficha
            icone={<GraduationCap size={15} />}
            rotulo="Instrução"
            valor={minusculo(eu.instrucao)}
            nota={eu.nivel >= 0 && somaInstr(todos.instrucao) ? `nível de ${pctTxt(pctDe(todos.instrucao[eu.nivel], somaInstr(todos.instrucao)))} dos candidatos` : ""}
          />
          <Ficha icone={<Briefcase size={15} />} rotulo="Ocupação" valor={minusculo(eu.ocupacao)} nota={eu.chapa && eu.chapa !== c.partido_sigla ? `chapa ${eu.chapa}` : c.partido_sigla} />
        </div>
        {frases.length > 0 && (
          <p className="mt-4 flex gap-2 rounded-xl bg-tinta-50 px-3.5 py-3 text-[13px] leading-snug text-tinta-800">
            <Lightbulb size={16} className="mt-0.5 shrink-0 text-tema" />
            <span>{frases.join(" ")}</span>
          </p>
        )}
      </div>

      <div className={CAIXA}>
        <p className="text-[11px] font-bold uppercase tracking-wider text-tinta-500">Quem vota, quem disputa, quem ganha</p>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-tinta-600">
          {eleitorado && (
            <span>
              <Marca cor={COR.eleitorado} /> eleitorado
            </span>
          )}
          <span>
            <Marca cor={COR.todos} /> candidatos
          </span>
          {temEleitos && (
            <span>
              <Marca cor={COR.eleitos} /> eleitos
            </span>
          )}
          <span>
            <span className="mr-1 inline-block rounded bg-[#c8f169] px-1 text-[10px] font-bold text-tinta-900">{ele}</span> a faixa de {c.nome_urna}
          </span>
        </p>

        <div className="mt-4 grid gap-6 md:grid-cols-3">
          <Bloco titulo="Gênero">
            <Grupos
              rotulo="Mulheres"
              destaque={mulher}
              ele={ele}
              valores={[fatiaMulheres.eleitorado, fatiaMulheres.todos, fatiaMulheres.eleitos]}
            />
            <Grupos
              rotulo="Homens"
              destaque={!mulher}
              ele={ele}
              valores={[
                fatiaMulheres.eleitorado !== null ? 1 - fatiaMulheres.eleitorado : null,
                1 - fatiaMulheres.todos,
                fatiaMulheres.eleitos !== null ? 1 - fatiaMulheres.eleitos : null,
              ]}
            />
          </Bloco>
          <Bloco titulo="Idade">
            {FAIXAS_IDADE.map((r, i) => (
              <Grupos
                key={r}
                rotulo={r}
                destaque={i === faixaEu}
                ele={ele}
                valores={[
                  eleitorado ? pctDe(eleitorado.idades[i], eleitorado.total) : null,
                  pctDe(todos.idades[i], somaInstr(todos.idades)),
                  temEleitos ? pctDe(eleitos.idades[i], somaInstr(eleitos.idades)) : null,
                ]}
              />
            ))}
          </Bloco>
          <Bloco titulo="Escolaridade">
            {ESCOLARIDADE.map((r, i) => (
              <Grupos
                key={r}
                rotulo={r}
                destaque={i === eu.nivel}
                ele={ele}
                valores={[
                  eleitorado ? pctDe(eleitorado.instrucao[i], eleitorado.total) : null,
                  pctDe(todos.instrucao[i], somaInstr(todos.instrucao)),
                  temEleitos ? pctDe(eleitos.instrucao[i], somaInstr(eleitos.instrucao)) : null,
                ]}
              />
            ))}
          </Bloco>
        </div>
        {!eleitorado && <p className="mt-3 text-[11.5px] text-tinta-500">Para presidente, a comparação com o eleitorado do país inteiro ainda não está pronta.</p>}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Ocupacoes titulo="O que fazem os candidatos" grupo={todos} cor={COR.todos} minha={eu.ocupacao} />
        {temEleitos ? (
          <Ocupacoes titulo="O que fazem os eleitos" grupo={eleitos} cor={COR.eleitos} minha={eu.ocupacao} />
        ) : (
          <div className={CAIXA}>
            <SemDado>O resultado desta eleição ainda não saiu: sem eleitos para comparar.</SemDado>
          </div>
        )}
      </div>

      {d.lista && d.lista.length > 1 && <Lista pessoas={d.lista} />}
    </div>
  );
}

// ── Peças ─────────────────────────────────────────────────────────────────

function Marca({ cor }: { cor: string }) {
  return <span className={`mr-1 inline-block h-2.5 w-2.5 rounded-sm align-middle ${cor}`} />;
}

function Ficha({ icone, rotulo, valor, nota }: { icone: ReactNode; rotulo: string; valor: string; nota: string }) {
  return (
    <div className="min-w-0 rounded-2xl border border-tinta-200 bg-white p-4">
      <p className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-wider text-tinta-500">
        <span className="text-tema">{icone}</span>
        {rotulo}
      </p>
      <p className="mt-2 line-clamp-3 text-[15px] font-extrabold leading-tight text-tinta-900 [overflow-wrap:anywhere]" title={valor}>
        {valor.replace(/\//g, "/\u200b")}
      </p>
      {nota && <p className="mt-1 text-[11.5px] leading-snug text-tinta-500">{nota}</p>}
    </div>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 text-[12px] font-bold text-tinta-800">{titulo}</p>
      <div className="space-y-2.5">{children}</div>
    </div>
  );
}

/** Uma categoria com até três barras: eleitorado, candidatos, eleitos. */
function Grupos({ rotulo, valores, destaque, ele }: { rotulo: string; valores: (number | null)[]; destaque: boolean; ele: string }) {
  const cores = [COR.eleitorado, COR.todos, COR.eleitos];
  return (
    <div className={`rounded-lg text-[12px] ${destaque ? "-mx-1.5 bg-[#c8f169]/25 px-1.5 py-1" : ""}`}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="truncate text-tinta-700">
          {rotulo}
          {destaque && <span className="ml-1.5 rounded bg-[#c8f169] px-1 text-[10px] font-bold text-tinta-900">{ele}</span>}
        </span>
        <span className="tabular shrink-0 text-[11.5px] text-tinta-500">
          {valores
            .map((v, i) => (v === null ? null : <b key={i} className={i === 2 ? "text-tinta-900" : ""}>{pctTxt(v)}</b>))
            .filter(Boolean)
            .reduce<ReactNode[]>((acc, el, i) => (i ? [...acc, " · ", el] : [el]), [])}
        </span>
      </div>
      {valores.map((v, i) =>
        v === null ? null : (
          <span key={i} className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-tinta-100">
            <span className={`block h-full rounded-full ${cores[i]}`} style={{ width: `${Math.max(v > 0 ? 1.5 : 0, v * 100)}%` }} />
          </span>
        ),
      )}
    </div>
  );
}

function Ocupacoes({ titulo, grupo, cor, minha }: { titulo: string; grupo: Grupo; cor: string; minha: string }) {
  const max = Math.max(...grupo.ocupacoes.map(([, n]) => n), 1);
  return (
    <div className={CAIXA}>
      <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-tinta-500">{titulo}</p>
      {grupo.ocupacoes.length ? (
        <div className="space-y-2">
          {grupo.ocupacoes.map(([o, n]) => (
            <div key={o} className="text-[12px]">
              <div className="flex items-baseline justify-between gap-2">
                <span className={`truncate ${o === minha ? "font-bold text-tinta-900" : "text-tinta-700"}`} title={o}>
                  {minusculo(o)}
                  {o === minha && <span className="ml-1.5 rounded bg-[#c8f169] px-1 text-[10px] font-bold text-tinta-900">também</span>}
                </span>
                <span className="tabular shrink-0 text-tinta-500">
                  {fmt(n)} · {pctTxt(pctDe(n, grupo.n))}
                </span>
              </div>
              <span className="mt-0.5 block h-1.5 overflow-hidden rounded-full bg-tinta-100">
                <span className={`block h-full rounded-full ${cor}`} style={{ width: `${(n / max) * 100}%` }} />
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-[12px] text-tinta-500">Sem ocupação informada.</p>
      )}
      <p className="mt-3 text-[11px] text-tinta-400">&quot;Outros&quot;, a resposta mais comum na ficha, fica de fora.</p>
    </div>
  );
}

function Lista({ pessoas }: { pessoas: Pessoa[] }) {
  return (
    <div className={CAIXA}>
      <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-tinta-500">Todos os candidatos, lado a lado</p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-[12px]">
          <thead>
            <tr className="text-left text-[10px] font-bold uppercase tracking-wider text-tinta-400">
              <th className="pb-2 font-bold">Candidato</th>
              <th className="pb-2 text-right font-bold">Votos</th>
              <th className="pb-2 pl-3 font-bold">Idade</th>
              <th className="pb-2 font-bold">Instrução</th>
              <th className="pb-2 font-bold">Ocupação</th>
            </tr>
          </thead>
          <tbody>
            {pessoas.map((p, i) => (
              <tr key={i} className={`border-t border-tinta-100 ${p.eu ? "bg-[#c8f169]/25" : ""}`}>
                <td className="py-1.5 pr-2">
                  <span className="font-semibold text-tinta-900">{p.nome}</span>{" "}
                  <span className="text-tinta-500">
                    {p.partido} · {p.genero === "FEMININO" ? "F" : "M"}
                  </span>
                  {p.eleito && <span className="ml-1.5 text-[10px] font-bold text-[#11665a]">ELEITO</span>}
                </td>
                <td className="tabular py-1.5 text-right text-tinta-700">{fmt(p.votos)}</td>
                <td className="tabular py-1.5 pl-3 text-tinta-700">{p.idade ?? "—"}</td>
                <td className="py-1.5 pr-2 text-tinta-600">{minusculo(p.instrucao)}</td>
                <td className="max-w-[180px] truncate py-1.5 text-tinta-600" title={p.ocupacao}>
                  {minusculo(p.ocupacao)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
