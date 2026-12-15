import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import {
  ArrowRight,
  AtSign,
  BadgeCheck,
  Briefcase,
  Database,
  Eye,
  Landmark,
  Lock,
  Mail,
  MapPinned,
  Newspaper,
  Scale,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { LogoManuFlow } from "@/components/marca/logo-manuflow";
import { AREAS, type Area } from "@/lib/areas-manuflow";
import { SITE } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

// Site institucional do ManuFlow — a porta de entrada de manuflow.site.
//
// Pedido de 15/12/2026: "O que é / por que nasceu / por que o nome ManuFlow /
// funcionalidades / LGPD / perguntas frequentes / contato". Até aqui a raiz
// mandava direto para o login, e quem chegava pelo link da bio do Instagram
// caía numa tela de senha sem saber o que era aquilo.
//
// Estrutura das landing pages aprovadas (cabeçalho com âncoras, chamada curta,
// três cartões, dados do responsável e rodapé com aviso de LGPD e canal de
// exclusão), com a identidade da marca: petróleo, papel e Inter Tight.
//
// Fatos que NÃO podem ser inventados aqui:
// - o nome surgiu de uma brincadeira (Emanuel, 15/12/2026); "mão" e "fluxo"
//   são leitura por cima, e o texto diz isso;
// - as áreas vêm de src/lib/areas-manuflow.ts, a mesma lista do menu lateral,
//   então área nova ou que ficar pronta muda aqui sozinha;
// - não há CNPJ ainda. Quando houver, puxar do registro público
//   (brasilapi.com.br/api/cnpj/v1/<cnpj>) e não digitar.

export const metadata: Metadata = {
  title: "ManuFlow · Política em dados",
  description:
    "Política se estuda. Se aprende. Se faz. Todo voto de 2022, 2024 e 2026 no mapa, do estado até a escola, com dado oficial do TSE e sem lado.",
};

const INSTAGRAM = { arroba: "@manuflow.oficial", url: "https://www.instagram.com/manuflow.oficial/" };
const RESPONSAVEL = "Emanuel Rodrigues Silva";

const PAPEL = "#e4e1da";
const PETROLEO = "#004243";
const LIMA = "#c4e86b";

const SECOES = [
  { id: "o-que-e", rotulo: "O que é" },
  { id: "origem", rotulo: "Origem" },
  { id: "nome", rotulo: "O nome" },
  { id: "funcionalidades", rotulo: "Funcionalidades" },
  { id: "lgpd", rotulo: "LGPD" },
  { id: "perguntas", rotulo: "Perguntas" },
  { id: "contato", rotulo: "Contato" },
];

const PILARES = [
  {
    icone: MapPinned,
    titulo: "Voto tem endereço",
    texto: "Cada voto das últimas três eleições no mapa: estado, cidade, bairro e a escola onde a pessoa votou.",
  },
  {
    icone: Scale,
    titulo: "Sem lado",
    texto: "Qualquer candidato, de qualquer partido, aparece com as mesmas contas. Nenhuma tela favorece ou esconde ninguém.",
  },
  {
    icone: BadgeCheck,
    titulo: "Dado oficial",
    texto: "Tudo vem dos dados abertos do TSE e do IBGE. A gente não cria nem mexe em número: só organiza e deixa fácil de ler.",
  },
];

const SELO: Record<Area["estado"], { rotulo: string; classe: string }> = {
  pronta: { rotulo: "No ar", classe: "bg-[#e3f4d0] text-[#3d6b0f]" },
  comecando: { rotulo: "Começando", classe: "bg-[#fdf0d5] text-[#8a5a0b]" },
  "em-breve": { rotulo: "Em breve", classe: "bg-tinta-100 text-tinta-600" },
};

const TELAS = [
  {
    titulo: "O mapa conta a história",
    texto: "Escolha um candidato e cada cidade fica pintada pela votação dele. Em dois segundos dá para ver onde é forte e onde quase não aparece.",
    img: { src: "/sobre/mapa.jpg", w: 873, h: 873, alt: "Mapa de Minas Gerais pintado pela votação de um candidato" },
  },
  {
    titulo: "Onde cresceu, onde caiu",
    texto: "A Evolução compara duas eleições. Verde é onde o voto cresceu, vermelho é onde caiu, do estado até a escola.",
    img: { src: "/sobre/evolucao.jpg", w: 1419, h: 1142, alt: "Aba Evolução com o mapa de ganho e perda de votos" },
  },
  {
    titulo: "Onde dá para crescer",
    texto: "As Oportunidades apontam os lugares com muito eleitor e pouco voto: onde ainda há voto em jogo.",
    img: { src: "/sobre/oportunidades.jpg", w: 1419, h: 1064, alt: "Aba Oportunidades com o mapa em laranja" },
  },
];

const PUBLICOS = [
  { icone: Users, titulo: "Quem gosta de política", texto: "Descobrir em quem a sua cidade votou e entender por que alguém com muito voto ficou de fora." },
  { icone: Briefcase, titulo: "Equipes de campanha", texto: "Saber onde está o voto, onde caiu e onde vale a pena ir buscar mais." },
  { icone: Landmark, titulo: "Mandatos e assessorias", texto: "Conhecer a base do parlamentar cidade por cidade, e de olho nos adversários." },
  { icone: Newspaper, titulo: "Imprensa e pesquisa", texto: "Checar número rápido, com a fonte oficial atrás de cada um." },
];

const LGPD = [
  {
    icone: Database,
    titulo: "O que guardamos",
    texto: "Só o que a sua conta precisa para funcionar: nome e e-mail. Os dados eleitorais são públicos, do TSE.",
  },
  {
    icone: Lock,
    titulo: "O que não fazemos",
    texto: "Não vendemos nem cedemos dados, e não coletamos opinião política. O quiz, quando existir, mostra o resultado na sua tela e não guarda as respostas.",
  },
  {
    icone: Eye,
    titulo: "Seus direitos",
    texto: "Você pode saber o que temos sobre você, corrigir e pedir para apagar a qualquer momento (Lei 13.709/2018).",
  },
];

const PERGUNTAS = [
  { p: "Esses números são oficiais mesmo?", r: "São. Tudo vem dos dados abertos do TSE e do IBGE, sem nada digitado à mão. O nosso trabalho é organizar e deixar fácil de ler." },
  { p: "Quais eleições estão no ManuFlow?", r: "2022 e 2026 (presidente, governador, senador e deputados) e 2024 (prefeito e vereador). Brasil inteiro, com o resultado oficial." },
  { p: "O ManuFlow torce para alguém?", r: "Não. Qualquer candidato, de qualquer partido, aparece com as mesmas contas. Nenhuma tela favorece ou esconde ninguém." },
  { p: "Tem que pagar?", r: "Hoje, consultar é de graça para quem tem conta." },
  { p: "Por que preciso criar uma conta?", r: "Para manter o controle de quem usa a plataforma e protegê-la de robôs. A conta pede só nome e e-mail." },
  { p: "Posso usar os números num trabalho ou numa reportagem?", r: "Pode. Os dados são públicos; cite o TSE como fonte e, se quiser, o ManuFlow como a ferramenta que organizou." },
  { p: "Como peço para apagar os meus dados?", r: "Pelo canal de contato desta página. O pedido é atendido e a conta deixa de existir." },
];

export default async function Home() {
  // Quem já tem conta vê o mesmo site, com o botão levando para dentro.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const entrar = user ? { href: "/estrategia", rotulo: "Abrir a plataforma" } : { href: "/login", rotulo: "Entrar" };
  const criar = user ? entrar : { href: "/login", rotulo: "Criar conta grátis" };

  const contato = SITE.contato
    ? { href: `mailto:${SITE.contato}`, rotulo: SITE.contato, icone: Mail }
    : { href: INSTAGRAM.url, rotulo: `Direct no ${INSTAGRAM.arroba}`, icone: AtSign };

  return (
    <main className="min-h-dvh bg-white text-tinta-900">
      {/* ── Cabeçalho ────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-black/5 backdrop-blur" style={{ backgroundColor: `${PAPEL}e6` }}>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
          <a href="#topo" className="text-tinta-900">
            <LogoManuFlow tamanho={30} />
          </a>
          <nav className="hidden items-center gap-1 lg:flex">
            {SECOES.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="rounded-lg px-2.5 py-1.5 text-[13.5px] font-semibold text-tinta-700 transition hover:bg-black/5 hover:text-tinta-900">
                {s.rotulo}
              </a>
            ))}
          </nav>
          <Link
            href={entrar.href}
            className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-[13.5px] font-bold text-white transition hover:opacity-90"
            style={{ backgroundColor: PETROLEO }}
          >
            {entrar.rotulo} <ArrowRight size={15} />
          </Link>
        </div>
      </header>

      {/* ── Abertura ─────────────────────────────────────────────────── */}
      <section id="topo" style={{ backgroundColor: PAPEL }}>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-16 pt-12 sm:px-8 lg:grid-cols-12 lg:pb-24 lg:pt-20">
          <div className="lg:col-span-6">
            <p className="text-[12px] font-bold uppercase tracking-[0.18em]" style={{ color: PETROLEO }}>
              Inteligência política, sem lado
            </p>
            <h1 className="mt-4 text-[40px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[56px]">
              Política se estuda.
              <br />
              Se aprende.
              <br />
              <span style={{ color: PETROLEO }}>Se faz.</span>
            </h1>
            <p className="mt-6 max-w-xl text-[16px] leading-relaxed text-tinta-700 sm:text-[17px]">
              O ManuFlow mostra a política brasileira em dados: todo voto de 2022, 2024 e 2026 no mapa, os políticos, os partidos e as redes
              de cada um. Com a fonte oficial atrás de cada número.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                href={criar.href}
                className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-[14.5px] font-bold text-white transition hover:opacity-90"
                style={{ backgroundColor: PETROLEO }}
              >
                {criar.rotulo} <ArrowRight size={16} />
              </Link>
              <a href="#funcionalidades" className="rounded-xl px-4 py-3 text-[14.5px] font-semibold text-tinta-700 hover:bg-black/5">
                Ver o que tem dentro ↓
              </a>
            </div>
          </div>
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-3xl bg-white p-2.5 shadow-[0_30px_80px_-30px_rgba(0,66,67,0.45)] ring-1 ring-black/5">
              <Image
                src="/sobre/cidade.jpg"
                width={1074}
                height={1313}
                alt="Mapa de Belo Horizonte com os votos de um candidato em cada bairro"
                priority
                sizes="(min-width: 1024px) 460px, 100vw"
                className="mx-auto h-auto max-h-[540px] w-auto rounded-2xl"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ── O que é ──────────────────────────────────────────────────── */}
      <Secao id="o-que-e" rotulo="O que é" titulo="Uma plataforma para entender a política pelo que ela deixa de rastro: o voto.">
        <p className="max-w-3xl text-[16px] leading-relaxed text-tinta-600">
          O ManuFlow junta, num lugar só e em linguagem de gente, o que hoje está espalhado em planilhas enormes do TSE e do IBGE. Você escolhe um
          candidato, um partido ou uma cidade, e a plataforma mostra onde estão os votos, como eles mudaram de uma eleição para outra e onde
          ainda há espaço para crescer.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {PILARES.map(({ icone: Icone, titulo, texto }) => (
            <div key={titulo} className="rounded-2xl border border-tinta-200 bg-white p-6">
              <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: `${PETROLEO}14`, color: PETROLEO }}>
                <Icone size={21} />
              </span>
              <h3 className="mt-4 text-[17px] font-bold">{titulo}</h3>
              <p className="mt-1.5 text-[14px] leading-relaxed text-tinta-600">{texto}</p>
            </div>
          ))}
        </div>
      </Secao>

      {/* ── Por que nasceu ───────────────────────────────────────────── */}
      <section id="origem" className="scroll-mt-20" style={{ backgroundColor: PAPEL }}>
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Rotulo>Por que nasceu</Rotulo>
            <h2 className="mt-2 text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[36px]">Nasceu dentro de uma campanha de verdade.</h2>
          </div>
          <div className="space-y-5 text-[15.5px] leading-relaxed text-tinta-700 lg:col-span-7">
            <p>
              O ManuFlow começou em 2026, como a ferramenta interna de uma pré-campanha na Bahia. A pergunta era simples: <b>onde estão os
              votos?</b> A resposta existia, nos dados abertos do TSE, mas em arquivos que ninguém na equipe conseguia ler.
            </p>
            <p>
              Então a gente transformou planilha em mapa. Cidade por cidade, bairro por bairro, escola por escola. Funcionou tão bem que ficou
              claro que aquilo não podia servir a uma campanha só.
            </p>
            <p>
              Em outubro de 2026 o ManuFlow foi aberto para todo mundo, para o Brasil inteiro e para qualquer candidato. A ideia é que entender
              eleição não seja privilégio de quem pode pagar consultoria: o dado é público, e a leitura dele também deveria ser.
            </p>
          </div>
        </div>
      </section>

      {/* ── O nome ───────────────────────────────────────────────────── */}
      <Secao id="nome" rotulo="Por que ManuFlow" titulo="O nome veio de uma brincadeira. E pegou.">
        <div className="grid gap-10 lg:grid-cols-12">
          <p className="text-[16px] leading-relaxed text-tinta-600 lg:col-span-5">
            Sem reunião de branding: foram as pessoas em volta do projeto que começaram a chamar assim, brincando. O nome soou bem, a gente
            gostou, e ficou. Depois é que percebemos que ele conta bem o que a plataforma faz.
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
            <div className="rounded-2xl p-6 text-white" style={{ backgroundColor: PETROLEO }}>
              <p className="text-[34px] font-extrabold tracking-[-0.03em]">Manu</p>
              <p className="mt-1 text-[12px] font-bold uppercase tracking-[0.16em]" style={{ color: LIMA }}>
                mão, em latim
              </p>
              <p className="mt-3 text-[14px] leading-relaxed text-white/80">O voto conquistado de mão em mão, no corpo a corpo, rua por rua.</p>
            </div>
            <div className="rounded-2xl border border-tinta-200 bg-white p-6">
              <p className="text-[34px] font-extrabold tracking-[-0.03em]" style={{ color: PETROLEO }}>
                Flow
              </p>
              <p className="mt-1 text-[12px] font-bold uppercase tracking-[0.16em] text-tinta-500">fluxo, em inglês</p>
              <p className="mt-3 text-[14px] leading-relaxed text-tinta-600">O caminho que os votos fazem pelo território, de uma eleição para a outra.</p>
            </div>
          </div>
        </div>
      </Secao>

      {/* ── Funcionalidades ──────────────────────────────────────────── */}
      <section id="funcionalidades" className="scroll-mt-20 border-t border-tinta-100 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <Rotulo>Funcionalidades</Rotulo>
          <h2 className="mt-2 max-w-3xl text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[36px]">O que você encontra dentro do ManuFlow</h2>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {AREAS.map((a) => (
              <div key={a.rotulo} className={`flex flex-col rounded-2xl border border-tinta-200 bg-white p-6 ${a.href ? "" : "opacity-80"}`}>
                <span className="flex items-center justify-between gap-2">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl" style={{ backgroundColor: `${PETROLEO}14`, color: PETROLEO }}>
                    <a.icone size={21} />
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${SELO[a.estado].classe}`}>{SELO[a.estado].rotulo}</span>
                </span>
                <h3 className="mt-4 text-[16.5px] font-bold">{a.rotulo}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-tinta-600">{a.resumo}</p>
              </div>
            ))}
          </div>

          <div className="mt-20 space-y-16">
            {TELAS.map((t, i) => (
              <article key={t.titulo} className="grid items-center gap-8 lg:grid-cols-12 lg:gap-12">
                <div className={`lg:col-span-5 ${i % 2 ? "lg:order-2" : ""}`}>
                  <span className="text-[13px] font-extrabold tabular-nums" style={{ color: PETROLEO }}>
                    0{i + 1}
                  </span>
                  <h3 className="mt-2 text-[24px] font-extrabold tracking-[-0.02em]">{t.titulo}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-tinta-600">{t.texto}</p>
                </div>
                <div className={`lg:col-span-7 ${i % 2 ? "lg:order-1" : ""}`}>
                  <div className="overflow-hidden rounded-2xl bg-white p-2 shadow-[0_16px_50px_-16px_rgba(22,32,46,0.3)] ring-1 ring-tinta-200">
                    <Image
                      src={t.img.src}
                      width={t.img.w}
                      height={t.img.h}
                      alt={t.img.alt}
                      sizes="(min-width: 1024px) 640px, 100vw"
                      className={`h-auto w-full rounded-xl ${t.img.h >= t.img.w ? "mx-auto max-h-[520px] w-auto" : ""}`}
                    />
                  </div>
                </div>
              </article>
            ))}
          </div>

          <div className="mt-20">
            <h3 className="text-[20px] font-extrabold tracking-[-0.02em]">Para quem é</h3>
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {PUBLICOS.map(({ icone: Icone, titulo, texto }) => (
                <div key={titulo} className="rounded-2xl p-5" style={{ backgroundColor: PAPEL }}>
                  <Icone size={20} style={{ color: PETROLEO }} />
                  <h4 className="mt-3 text-[15px] font-bold">{titulo}</h4>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-tinta-600">{texto}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── LGPD ─────────────────────────────────────────────────────── */}
      <section id="lgpd" className="scroll-mt-20 text-white" style={{ backgroundColor: PETROLEO }}>
        <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
          <p className="text-[12px] font-bold uppercase tracking-[0.18em]" style={{ color: LIMA }}>
            LGPD e privacidade
          </p>
          <h2 className="mt-2 max-w-3xl text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[36px]">
            Os dados eleitorais são públicos. Os seus, não.
          </h2>
          <p className="mt-4 max-w-3xl text-[15.5px] leading-relaxed text-white/75">
            O ManuFlow segue a Lei Geral de Proteção de Dados (Lei 13.709/2018). Votos, candidatos e gastos de campanha são informação pública
            do TSE. O que é seu, a gente protege.
          </p>
          <div className="mt-10 grid gap-4 md:grid-cols-3">
            {LGPD.map(({ icone: Icone, titulo, texto }) => (
              <div key={titulo} className="rounded-2xl bg-white/[0.06] p-6 ring-1 ring-white/10">
                <Icone size={21} style={{ color: LIMA }} />
                <h3 className="mt-4 text-[17px] font-bold">{titulo}</h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-white/75">{texto}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3 text-[14px]">
            <Link href="/privacidade" className="inline-flex items-center gap-1.5 font-bold text-white underline-offset-4 hover:underline">
              <ShieldCheck size={16} style={{ color: LIMA }} /> Ler a política de privacidade completa
            </Link>
            <a href={contato.href} className="inline-flex items-center gap-1.5 font-bold text-white underline-offset-4 hover:underline">
              <Trash2 size={16} style={{ color: LIMA }} /> Pedir para apagar os meus dados
            </a>
          </div>
        </div>
      </section>

      {/* ── Perguntas ────────────────────────────────────────────────── */}
      <Secao id="perguntas" rotulo="Perguntas frequentes" titulo="O que todo mundo pergunta">
        <div className="divide-y divide-tinta-200 rounded-2xl border border-tinta-200 bg-white">
          {PERGUNTAS.map(({ p, r }) => (
            <details key={p} className="group px-6 py-5">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[15.5px] font-bold">
                {p}
                <span className="text-[22px] font-normal leading-none text-tinta-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2.5 max-w-3xl text-[14.5px] leading-relaxed text-tinta-600">{r}</p>
            </details>
          ))}
        </div>
      </Secao>

      {/* ── Contato ──────────────────────────────────────────────────── */}
      <section id="contato" className="scroll-mt-20" style={{ backgroundColor: PAPEL }}>
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Rotulo>Contato</Rotulo>
            <h2 className="mt-2 text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[36px]">Fale com a gente.</h2>
            <p className="mt-4 max-w-md text-[15.5px] leading-relaxed text-tinta-700">
              Dúvida sobre um número, sugestão, parceria, imprensa ou pedido sobre os seus dados: é por aqui.
            </p>
            <Link
              href={criar.href}
              className="mt-8 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-[14.5px] font-bold text-white transition hover:opacity-90"
              style={{ backgroundColor: PETROLEO }}
            >
              {criar.rotulo} <ArrowRight size={16} />
            </Link>
          </div>
          <div className="grid gap-3 lg:col-span-6">
            <Canal icone={contato.icone} rotulo={SITE.contato ? "E-mail" : "Instagram"} valor={contato.rotulo} href={contato.href} />
            {SITE.contato && <Canal icone={AtSign} rotulo="Instagram" valor={INSTAGRAM.arroba} href={INSTAGRAM.url} />}
            <div className="rounded-2xl bg-white p-5 ring-1 ring-black/5">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-tinta-500">Responsável</p>
              <p className="mt-1 text-[15.5px] font-bold">{RESPONSAVEL}</p>
              <p className="mt-0.5 text-[13.5px] text-tinta-600">Desenvolvimento, manutenção e tratamento dos dados (LGPD)</p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Rodapé ───────────────────────────────────────────────────── */}
      <footer className="bg-tinta-900 text-white">
        <div className="mx-auto max-w-6xl px-5 py-12 sm:px-8">
          <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
            <div style={{ "--marca-pino": "#ffffff", "--marca-letra": PETROLEO } as CSSProperties}>
              <LogoManuFlow tamanho={32} />
              <p className="mt-3 max-w-xs text-[13.5px] leading-relaxed text-white/60">Política se estuda. Se aprende. Se faz.</p>
            </div>
            <nav className="grid grid-cols-2 gap-x-10 gap-y-2 text-[13.5px] text-white/70">
              {SECOES.map((s) => (
                <a key={s.id} href={`#${s.id}`} className="hover:text-white">
                  {s.rotulo}
                </a>
              ))}
              <Link href="/privacidade" className="hover:text-white">
                Privacidade
              </Link>
            </nav>
          </div>
          <div className="mt-10 border-t border-white/10 pt-6 text-[12.5px] leading-relaxed text-white/50">
            <p>
              {SITE.nome} · Responsável: {RESPONSAVEL} · {INSTAGRAM.arroba}
              {SITE.contato ? ` · ${SITE.contato}` : ""}
            </p>
            <p className="mt-2 max-w-4xl">
              Dados eleitorais: Tribunal Superior Eleitoral (dados abertos) e IBGE. Os dados pessoais de quem usa a plataforma são tratados conforme
              a Lei 13.709/2018 (LGPD). Para saber o que temos sobre você, corrigir ou pedir a exclusão, fale pelo{" "}
              <a href={contato.href} className="text-white/80 underline underline-offset-2">
                {SITE.contato || `direct do ${INSTAGRAM.arroba}`}
              </a>
              . Veja a{" "}
              <Link href="/privacidade" className="text-white/80 underline underline-offset-2">
                política de privacidade
              </Link>
              .
            </p>
          </div>
        </div>
      </footer>
    </main>
  );
}

function Rotulo({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[12px] font-bold uppercase tracking-[0.18em]" style={{ color: PETROLEO }}>
      {children}
    </p>
  );
}

function Secao({ id, rotulo, titulo, children }: { id: string; rotulo: string; titulo: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 bg-white">
      <div className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <Rotulo>{rotulo}</Rotulo>
        <h2 className="mb-8 mt-2 max-w-3xl text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] sm:text-[36px]">{titulo}</h2>
        {children}
      </div>
    </section>
  );
}

function Canal({ icone: Icone, rotulo, valor, href }: { icone: typeof Mail; rotulo: string; valor: string; href: string }) {
  return (
    <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="group flex items-center gap-4 rounded-2xl bg-white p-5 ring-1 ring-black/5 transition hover:ring-black/15">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundColor: PETROLEO }}>
        <Icone size={20} />
      </span>
      <span className="min-w-0">
        <span className="block text-[12px] font-bold uppercase tracking-[0.14em] text-tinta-500">{rotulo}</span>
        <span className="block truncate text-[15.5px] font-bold">{valor}</span>
      </span>
      <ArrowRight size={17} className="ml-auto text-tinta-400 transition group-hover:translate-x-0.5" />
    </a>
  );
}
