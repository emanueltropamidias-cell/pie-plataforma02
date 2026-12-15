import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Briefcase,
  Database,
  Landmark,
  Map as IconeMapa,
  MousePointerClick,
  Newspaper,
  Scale,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Cabecalho, Cartao } from "@/components/ui/pagina";
import { ABAS } from "@/lib/abas-estrategia";
import { AJUDA } from "@/lib/ajuda";
import { CAPITAIS_SEM_MALHA } from "@/lib/bairros-salvador";

// Sobre o ManuFlow: o que é, para quem serve, como usar e de onde vem cada dado.
//
// Pedido de 15/12/2026: "para que qualquer pessoa consiga ler e entender". Está
// também no plano do site público (.agents/PLANO-PUBLICO.md): página dizendo de
// onde vem cada dado e que os dados do TSE são públicos.
//
// A lista de abas e o texto de cada uma NÃO são escritos aqui: vêm da mesma
// lista que desenha a barra de abas (src/lib/abas-estrategia.ts) e dos textos
// do "?" (src/lib/ajuda.ts). Aba nova aparece aqui sozinha, com o mesmo texto.

export const metadata = { title: "Sobre o ManuFlow" };

const PUBLICOS = [
  {
    icone: Users,
    titulo: "Quem gosta de política",
    texto: "Ver em quem a sua cidade votou, quem foi eleito com quantos votos e entender por que um candidato com muito voto às vezes fica de fora.",
  },
  {
    icone: Briefcase,
    titulo: "Equipes de campanha",
    texto: "Saber onde está o voto do candidato, onde ele cresceu ou caiu e onde há mais eleitor com espaço para conquistar, até o bairro e a escola.",
  },
  {
    icone: Landmark,
    titulo: "Mandatos e assessorias",
    texto: "Conhecer a base eleitoral do parlamentar, cidade por cidade, e comparar com aliados e adversários de outras eleições.",
  },
  {
    icone: Newspaper,
    titulo: "Imprensa e pesquisa",
    texto: "Checar números, comparar candidatos e partidos e encontrar a história por trás de um resultado, com a fonte oficial em cada dado.",
  },
];

const PASSOS = [
  { icone: Search, titulo: "Busque um candidato", texto: "Em Dados eleitorais, escolha o ano e o estado e digite o nome, o número ou o partido." },
  { icone: IconeMapa, titulo: "Veja o mapa", texto: "Cada cidade aparece pintada pela votação dele: quanto mais escura, mais voto." },
  { icone: MousePointerClick, titulo: "Abra uma cidade", texto: "Clique numa cidade para descer até os bairros, as zonas e cada local de votação." },
  { icone: Scale, titulo: "Explore as abas", texto: "Disputa, partido, comparação, evolução, oportunidades, trajetória e gastos." },
];

const FONTES = [
  {
    nome: "TSE — Tribunal Superior Eleitoral",
    itens: ["votos de cada candidato por cidade, zona e local de votação", "candidatos, partidos e resultado", "eleitores e perfil do eleitorado", "prestação de contas (receitas e gastos)"],
  },
  {
    nome: "IBGE — Instituto Brasileiro de Geografia e Estatística",
    itens: ["desenho dos municípios de cada estado", "desenho dos bairros das capitais (Censo 2022)"],
  },
];

const capitaisSem = Object.values(CAPITAIS_SEM_MALHA);
const listaCapitais = `${capitaisSem.slice(0, -1).join(", ")} e ${capitaisSem[capitaisSem.length - 1]}`;

const PERGUNTAS = [
  {
    p: "Os números são oficiais?",
    r: "Sim. Todos vêm dos dados abertos do TSE e do IBGE, sem nada digitado à mão. O trabalho do ManuFlow é juntar, organizar e mostrar de um jeito fácil de ler.",
  },
  {
    p: "Quais eleições estão aqui?",
    r: "2022 (presidente, governador, senador e deputados), 2024 (prefeito e vereador) e 2026 (presidente, governador, senador e deputados), no Brasil inteiro, com os resultados oficiais e definitivos.",
  },
  {
    p: "O ManuFlow apoia algum candidato ou partido?",
    r: "Não. Toda tela mostra os mesmos dados para qualquer candidato, de qualquer partido. Nenhuma conta favorece ou esconde ninguém.",
  },
  {
    p: "Por que algumas capitais não têm mapa por bairro?",
    r: `Porque o IBGE não publica a divisão oficial de bairros de ${listaCapitais}. Sem o limite de cada bairro não há como pintar o mapa; nelas os votos aparecem no ponto de cada local de votação. São Paulo, Brasília e Goiânia usam distritos ou regiões administrativas, que é a divisão que o IBGE publica para elas.`,
  },
  {
    p: "Preciso pagar?",
    r: "Hoje, consultar os dados é gratuito para quem tem conta.",
  },
  {
    p: "O que vocês fazem com os meus dados?",
    r: "Guardamos só o necessário para a sua conta funcionar. Os detalhes, e como pedir a exclusão, estão na política de privacidade.",
  },
];

export default function SobrePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-3 py-4 sm:px-8 sm:py-8">
      <Cabecalho
        sobretitulo="ManuFlow"
        titulo="Os dados das eleições, organizados para qualquer pessoa entender"
        descricao="O ManuFlow reúne os resultados oficiais das eleições brasileiras de 2022, 2024 e 2026 e mostra onde cada candidato teve voto: no estado, na cidade, no bairro e em cada local de votação."
        acoes={
          <Link href="/estrategia" className="inline-flex items-center gap-2 rounded-xl bg-tema px-4 py-2.5 text-[13px] font-bold text-white transition hover:opacity-90">
            Começar a explorar <ArrowRight size={15} />
          </Link>
        }
      />

      {/* ── Para que serve ───────────────────────────────────────────── */}
      <section>
        <Secao titulo="Para que serve" nota="Um mesmo dado, lido de jeitos diferentes por quem precisa dele." />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PUBLICOS.map(({ icone: Icone, titulo, texto }) => (
            <Cartao key={titulo} className="p-5">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-tema/10 text-tema">
                <Icone size={18} />
              </span>
              <h3 className="mt-3 text-[14px] font-bold text-tinta-900">{titulo}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-tinta-600">{texto}</p>
            </Cartao>
          ))}
        </div>
      </section>

      {/* ── Como usar ────────────────────────────────────────────────── */}
      <section>
        <Secao titulo="Como usar, em quatro passos" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {PASSOS.map(({ icone: Icone, titulo, texto }, i) => (
            <Cartao key={titulo} className="relative p-5">
              <span className="absolute right-4 top-4 text-[28px] font-extrabold leading-none text-tinta-100">{i + 1}</span>
              <Icone size={20} className="text-tema" />
              <h3 className="mt-3 text-[14px] font-bold text-tinta-900">{titulo}</h3>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-tinta-600">{texto}</p>
            </Cartao>
          ))}
        </div>
      </section>

      {/* ── As abas ──────────────────────────────────────────────────── */}
      <section>
        <Secao titulo="O que cada aba mostra" nota="Em Dados eleitorais, depois de escolher um candidato. Toque numa aba para abrir." />
        <div className="grid gap-3 md:grid-cols-2">
          {ABAS.map(({ id, rotulo, icone: Icone, ajuda }) => {
            const t = AJUDA[ajuda];
            return (
              <Link key={id} href={`/estrategia?aba=${id}`} className="group">
                <Cartao className="flex h-full gap-4 p-5 transition group-hover:border-tema/40">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-tinta-50 text-tinta-700 ring-1 ring-tinta-200 group-hover:text-tema">
                    <Icone size={19} />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[14px] font-bold text-tinta-900">
                      {rotulo}
                      <ArrowRight size={14} className="text-tinta-300 transition group-hover:translate-x-0.5 group-hover:text-tema" />
                    </span>
                    {t.paragrafos.slice(0, 2).map((p) => (
                      <span key={p} className="mt-1.5 block text-[12.5px] leading-relaxed text-tinta-600">
                        {p}
                      </span>
                    ))}
                  </span>
                </Cartao>
              </Link>
            );
          })}
        </div>
        <p className="mt-3 text-[12px] text-tinta-500">
          Em toda a tela, o ícone <b className="text-tinta-700">?</b> ao lado de um título explica aquele número em detalhe.
        </p>
      </section>

      {/* ── Fontes ───────────────────────────────────────────────────── */}
      <section className="grid gap-3 lg:grid-cols-3">
        <Cartao className="p-5 lg:col-span-2">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-tinta-900">
            <Database size={17} className="text-tema" /> De onde vêm os dados
          </h2>
          <p className="mt-1.5 text-[12.5px] leading-relaxed text-tinta-600">
            Todos os dados são públicos e oficiais. O ManuFlow não cria nem altera nenhum número: baixa os arquivos abertos, confere e organiza.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {FONTES.map((f) => (
              <div key={f.nome}>
                <p className="text-[12.5px] font-bold text-tinta-800">{f.nome}</p>
                <ul className="mt-1.5 space-y-1">
                  {f.itens.map((i) => (
                    <li key={i} className="flex gap-2 text-[12.5px] leading-snug text-tinta-600">
                      <BadgeCheck size={14} className="mt-0.5 shrink-0 text-tema" /> {i}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </Cartao>
        <Cartao className="p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-bold text-tinta-900">
            <ShieldCheck size={17} className="text-tema" /> Neutro e transparente
          </h2>
          <ul className="mt-3 space-y-2.5 text-[12.5px] leading-relaxed text-tinta-600">
            <li>Nenhuma tela toma lado: qualquer candidato, de qualquer partido, aparece com as mesmas contas.</li>
            <li>Cada número diz de onde veio e como foi calculado.</li>
            <li>
              Seus dados pessoais seguem a LGPD.{" "}
              <Link href="/privacidade" className="font-semibold text-tema hover:underline">
                Política de privacidade
              </Link>
            </li>
          </ul>
        </Cartao>
      </section>

      {/* ── Perguntas ────────────────────────────────────────────────── */}
      <section>
        <Secao titulo="Perguntas frequentes" />
        <Cartao className="divide-y divide-tinta-100">
          {PERGUNTAS.map(({ p, r }) => (
            <details key={p} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[13.5px] font-bold text-tinta-900">
                {p}
                <span className="text-[18px] font-normal text-tinta-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-tinta-600">
                {r}
                {p.startsWith("O que vocês fazem") && (
                  <>
                    {" "}
                    <Link href="/privacidade" className="font-semibold text-tema hover:underline">
                      Ler a política de privacidade
                    </Link>
                  </>
                )}
              </p>
            </details>
          ))}
        </Cartao>
      </section>
    </div>
  );
}

function Secao({ titulo, nota }: { titulo: string; nota?: string }) {
  return (
    <div className="mb-3">
      <h2 className="text-[17px] font-extrabold tracking-[-0.01em] text-tinta-900">{titulo}</h2>
      {nota && <p className="mt-0.5 text-[12.5px] text-tinta-500">{nota}</p>}
    </div>
  );
}
