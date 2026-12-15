import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { ArrowRight, AtSign, Download, Eye, HandHeart, Lock, Mail, ShieldCheck, Sparkles, Trash2 } from "lucide-react";
import { LogoManuFlow } from "@/components/marca/logo-manuflow";
import { AREAS, type Area } from "@/lib/areas-manuflow";
import { SITE } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

// Site institucional do ManuFlow — a porta de entrada de manuflow.site.
//
// Pedido de 15/12/2026: o que é, por que nasceu, por que o nome, funcionalidades,
// LGPD, perguntas e contato. Revisão do mesmo dia, a pedido do Emanuel: mais
// curto, mais cheio (blocos em mosaico em vez de seção larga e vazia), e abrindo
// pelo OBJETIVO — levar informação política a todo mundo, não vender.
//
// Fatos que NÃO podem ser inventados aqui:
// - o nome surgiu de uma brincadeira (Emanuel, 15/12/2026); "mão" e "fluxo"
//   são leitura por cima, e o texto diz isso;
// - consultar é grátis; o projeto aceita doação e pede R$ 67,00 de contribuição
//   para baixar em planilha os dados de eleição de um candidato (Emanuel,
//   15/12/2026). Mudou o valor, mudar em CONTRIBUICAO;
// - as áreas vêm de src/lib/areas-manuflow.ts, a mesma lista do menu lateral;
// - não há CNPJ ainda. Quando houver, puxar do registro público
//   (brasilapi.com.br/api/cnpj/v1/<cnpj>) e não digitar.
//
// O mapa da abertura (public/site/evolucao-ba.jpg) é print da aba Evolução, na
// Bahia, sem nome de candidato: o site não pode parecer de um lado.

export const metadata: Metadata = {
  title: "ManuFlow · Política em dados",
  description:
    "Informação política para todo mundo, de graça e sem lado. Todo voto de 2022, 2024 e 2026 no mapa, com dado oficial do TSE.",
};

const INSTAGRAM = { arroba: "@manuflow.oficial", url: "https://www.instagram.com/manuflow.oficial/" };
const RESPONSAVEL = "Emanuel Rodrigues Silva";
const CONTRIBUICAO = "R$ 67,00";

const C = { petroleo: "#004243", fundo: "#002f30", papel: "#e4e1da", lima: "#c4e86b" };

const SECOES = [
  { id: "quem-somos", rotulo: "Quem somos" },
  { id: "funcionalidades", rotulo: "Funcionalidades" },
  { id: "apoie", rotulo: "Apoie" },
  { id: "lgpd", rotulo: "LGPD" },
  { id: "perguntas", rotulo: "Perguntas" },
  { id: "contato", rotulo: "Contato" },
];

const NUMEROS = [
  { valor: "3", rotulo: "eleições: 2022, 2024 e 2026" },
  { valor: "27", rotulo: "estados, o Brasil inteiro" },
  { valor: "100%", rotulo: "dado oficial do TSE e do IBGE" },
  { valor: "0", rotulo: "lado: as mesmas contas para todos" },
];

const SELO: Record<Area["estado"], { rotulo: string; classe: string }> = {
  pronta: { rotulo: "No ar", classe: "bg-[#e3f4d0] text-[#3d6b0f]" },
  comecando: { rotulo: "Começando", classe: "bg-[#fdf0d5] text-[#8a5a0b]" },
  "em-breve": { rotulo: "Em breve", classe: "bg-tinta-100 text-tinta-600" },
};

const PERGUNTAS = [
  { p: "Esses números são oficiais?", r: "São. Tudo vem dos dados abertos do TSE e do IBGE, sem nada digitado à mão. O nosso trabalho é organizar e deixar fácil de ler." },
  { p: "O ManuFlow torce para alguém?", r: "Não. Qualquer candidato, de qualquer partido, aparece com as mesmas contas. Nenhuma tela favorece ou esconde ninguém." },
  { p: "Tem que pagar?", r: `Não. Consultar é de graça. Só baixar em planilha os dados de eleição de um candidato pede uma contribuição de ${CONTRIBUICAO}, que ajuda a manter o projeto.` },
  { p: "Por que preciso criar uma conta?", r: "Para proteger a plataforma de robôs e saber quantas pessoas ela alcança. A conta pede só nome e e-mail." },
  { p: "Quais eleições estão aqui?", r: "2022 e 2026 (presidente, governador, senador e deputados) e 2024 (prefeito e vereador), com o resultado oficial." },
  { p: "Posso usar os números num trabalho?", r: "Pode. Os dados são públicos: cite o TSE como fonte e, se quiser, o ManuFlow como a ferramenta que organizou." },
];

export default async function Home() {
  // Quem já tem conta vê o mesmo site, com o botão levando para dentro.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const entrar = user ? { href: "/estrategia", rotulo: "Abrir a plataforma" } : { href: "/login", rotulo: "Entrar" };
  const criar = user ? entrar : { href: "/login?criar=1", rotulo: "Criar conta grátis" };

  const contato = SITE.contato
    ? { href: `mailto:${SITE.contato}`, rotulo: SITE.contato, tipo: "E-mail", icone: Mail }
    : { href: INSTAGRAM.url, rotulo: `Direct no ${INSTAGRAM.arroba}`, tipo: "Instagram", icone: AtSign };

  const marcaClara = { "--marca-pino": "#ffffff", "--marca-letra": C.petroleo } as CSSProperties;

  return (
    <main className="min-h-dvh text-tinta-900" style={{ backgroundColor: C.papel }}>
      {/* ── Abertura: o objetivo ─────────────────────────────────────── */}
      <section
        className="relative overflow-hidden text-white"
        style={{
          backgroundColor: C.fundo,
          backgroundImage: `radial-gradient(circle at 80% 20%, ${C.petroleo} 0, transparent 55%), radial-gradient(rgba(255,255,255,0.07) 1px, transparent 1px)`,
          backgroundSize: "100% 100%, 22px 22px",
        }}
      >
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-5 sm:px-8">
          <span style={marcaClara}>
            <LogoManuFlow tamanho={30} />
          </span>
          <nav className="hidden items-center gap-1 lg:flex">
            {SECOES.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="rounded-lg px-2.5 py-1.5 text-[13.5px] font-semibold text-white/70 transition hover:bg-white/10 hover:text-white">
                {s.rotulo}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link href={entrar.href} className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13.5px] font-bold text-white ring-1 ring-white/20 transition hover:bg-white/10">
              {entrar.rotulo}
              {user && <ArrowRight size={15} />}
            </Link>
            {!user && (
              <Link href={criar.href} className="inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-[13.5px] font-extrabold transition hover:brightness-105" style={{ backgroundColor: C.lima, color: C.fundo }}>
                Criar conta <ArrowRight size={15} />
              </Link>
            )}
          </div>
        </header>

        <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-10 pt-8 sm:px-8 lg:grid-cols-12 lg:pt-14">
          <div className="lg:col-span-7">
            <span className="inline-flex items-center gap-2 rounded-full px-3 py-1 text-[12px] font-bold uppercase tracking-[0.14em]" style={{ backgroundColor: `${C.lima}26`, color: C.lima }}>
              <Sparkles size={13} /> Nosso objetivo
            </span>
            <h1 className="mt-5 text-[40px] font-extrabold leading-[1.02] tracking-[-0.035em] sm:text-[58px]">
              Política é para <span style={{ color: C.lima }}>todo mundo</span> entender.
            </h1>
            <p className="mt-6 max-w-xl text-[16.5px] leading-relaxed text-white/75">
              O ManuFlow não existe para vender. Existe para levar informação e conhecimento político, de graça e sem lado, a jovens, adultos e
              idosos. Quem entende como o voto funciona escolhe melhor, cobra melhor e participa mais.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link href={criar.href} className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-[14.5px] font-extrabold transition hover:brightness-105" style={{ backgroundColor: C.lima, color: C.fundo }}>
                {criar.rotulo} <ArrowRight size={16} />
              </Link>
              <a href="#apoie" className="inline-flex items-center gap-2 rounded-xl px-4 py-3 text-[14.5px] font-semibold text-white/85 ring-1 ring-white/20 hover:bg-white/10">
                <HandHeart size={16} /> Apoiar o projeto
              </a>
            </div>
          </div>

          <div className="relative lg:col-span-5">
            <div className="rotate-[1.5deg] overflow-hidden rounded-3xl bg-[#f3f1ec] p-3 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.6)]">
              <Image
                src="/site/evolucao-ba.jpg"
                width={1100}
                height={1100}
                alt="Mapa da Bahia comparando duas eleições: em verde, cidades onde o voto cresceu; em vermelho, onde caiu"
                priority
                sizes="(min-width: 1024px) 440px, 100vw"
                className="h-auto w-full rounded-2xl"
              />
            </div>
            <div className="absolute -left-3 top-8 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[12.5px] font-bold text-tinta-900 shadow-lg sm:-left-6">
              <span className="h-2.5 w-2.5 rounded-full bg-[#0f6b5c]" /> Onde o voto cresceu
            </div>
            <div className="absolute -right-2 bottom-10 flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-[12.5px] font-bold text-tinta-900 shadow-lg sm:-right-5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#b3362b]" /> Onde caiu
            </div>
          </div>
        </div>

        <div className="mx-auto grid max-w-6xl grid-cols-2 gap-px overflow-hidden px-5 pb-14 sm:px-8 lg:grid-cols-4">
          {NUMEROS.map((n) => (
            <div key={n.rotulo} className="border-t border-white/15 pr-4 pt-5">
              <p className="text-[34px] font-extrabold tabular-nums tracking-[-0.03em]" style={{ color: C.lima }}>
                {n.valor}
              </p>
              <p className="text-[13px] text-white/65">{n.rotulo}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Quem somos: o que é, origem, nome ────────────────────────── */}
      <section id="quem-somos" className="mx-auto max-w-6xl scroll-mt-4 px-5 py-16 sm:px-8">
        <Rotulo>Quem somos</Rotulo>
        <div className="mt-5 grid gap-4 lg:grid-cols-12">
          <Bloco className="bg-white lg:col-span-7">
            <h2 className="text-[26px] font-extrabold leading-tight tracking-[-0.025em]">O que é o ManuFlow</h2>
            <p className="mt-3 text-[15px] leading-relaxed text-tinta-600">
              Uma plataforma que transforma os dados abertos do TSE e do IBGE em mapas e respostas claras. Você escolhe um candidato, um partido
              ou uma cidade e vê onde estão os votos, como mudaram de uma eleição para outra e quem é quem na política, do estado até a escola
              onde a pessoa votou.
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-tinta-600">
              Sem torcida: qualquer candidato, de qualquer partido, aparece com as mesmas contas. A gente não cria nem mexe em número, só
              organiza.
            </p>
          </Bloco>

          <Bloco className="text-white lg:col-span-5" style={{ backgroundColor: C.petroleo }}>
            <p className="text-[12px] font-bold uppercase tracking-[0.16em]" style={{ color: C.lima }}>
              Por que nasceu
            </p>
            <p className="mt-3 text-[15px] leading-relaxed text-white/85">
              Começou em 2026, como ferramenta de uma pré-campanha na Bahia, para responder <b className="text-white">onde estão os votos</b>.
              A resposta existia, mas em planilhas que ninguém conseguia ler. Viramos planilha em mapa, deu certo, e em outubro de 2026 o
              ManuFlow foi aberto para o Brasil inteiro: entender eleição não pode ser privilégio de quem paga consultoria.
            </p>
          </Bloco>

          <Bloco className="lg:col-span-12" style={{ backgroundColor: C.lima }}>
            <div className="grid items-center gap-6 md:grid-cols-12">
              <div className="md:col-span-5">
                <p className="text-[12px] font-bold uppercase tracking-[0.16em] text-[#2f4a00]">Por que ManuFlow</p>
                <h2 className="mt-2 text-[24px] font-extrabold leading-tight tracking-[-0.025em]" style={{ color: C.fundo }}>
                  O nome veio de uma brincadeira. E pegou.
                </h2>
                <p className="mt-2 text-[14.5px] leading-relaxed text-[#1e3a00]/80">
                  Foram as pessoas em volta do projeto que começaram a chamar assim. A gente gostou e ficou. Depois percebemos que ele conta bem o
                  que a plataforma faz:
                </p>
              </div>
              <div className="grid gap-3 sm:grid-cols-2 md:col-span-7">
                <div className="rounded-2xl bg-white/60 p-5">
                  <p className="text-[28px] font-extrabold tracking-[-0.03em]" style={{ color: C.fundo }}>
                    Manu <span className="text-[13px] font-bold uppercase tracking-[0.12em] text-[#2f4a00]">mão, em latim</span>
                  </p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-[#1e3a00]/80">O voto conquistado de mão em mão, rua por rua.</p>
                </div>
                <div className="rounded-2xl p-5 text-white" style={{ backgroundColor: C.fundo }}>
                  <p className="text-[28px] font-extrabold tracking-[-0.03em]">
                    Flow <span className="text-[13px] font-bold uppercase tracking-[0.12em]" style={{ color: C.lima }}>fluxo</span>
                  </p>
                  <p className="mt-1 text-[13.5px] leading-relaxed text-white/75">O caminho dos votos pelo território, de uma eleição para a outra.</p>
                </div>
              </div>
            </div>
          </Bloco>
        </div>
      </section>

      {/* ── Funcionalidades ──────────────────────────────────────────── */}
      <section id="funcionalidades" className="scroll-mt-4 bg-white">
        <div className="mx-auto max-w-6xl px-5 py-16 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <Rotulo>Funcionalidades</Rotulo>
              <h2 className="mt-2 text-[30px] font-extrabold leading-tight tracking-[-0.03em]">O que tem dentro</h2>
            </div>
            <Link href={criar.href} className="inline-flex items-center gap-1.5 text-[14px] font-bold hover:underline" style={{ color: C.petroleo }}>
              Ver por dentro <ArrowRight size={15} />
            </Link>
          </div>
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {AREAS.map((a) => (
              <div key={a.rotulo} className="flex gap-4 rounded-2xl p-5 ring-1 ring-tinta-200 transition hover:ring-tinta-300" style={{ backgroundColor: a.href ? "#ffffff" : "#faf9f6" }}>
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white" style={{ backgroundColor: a.href ? C.petroleo : "#9aa3a3" }}>
                  <a.icone size={20} />
                </span>
                <span className="min-w-0">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[15.5px] font-bold">{a.rotulo}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[10.5px] font-bold ${SELO[a.estado].classe}`}>{SELO[a.estado].rotulo}</span>
                  </span>
                  <span className="mt-1 block text-[13.5px] leading-relaxed text-tinta-600">{a.resumo}</span>
                </span>
              </div>
            ))}
            <Link href={criar.href} className="group flex flex-col justify-between gap-4 rounded-2xl p-5 text-white transition hover:brightness-110" style={{ backgroundColor: C.petroleo }}>
              <span className="text-[15.5px] font-bold leading-snug">
                E vem mais por aí.
                <span className="mt-1 block text-[13.5px] font-normal text-white/70">Crie a sua conta e acompanhe cada área nova que chegar.</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[14px] font-extrabold" style={{ color: C.lima }}>
                {criar.rotulo} <ArrowRight size={15} className="transition group-hover:translate-x-0.5" />
              </span>
            </Link>
          </div>
        </div>
      </section>

      {/* ── Apoie + LGPD ─────────────────────────────────────────────── */}
      <section className="mx-auto grid max-w-6xl gap-4 px-5 py-16 sm:px-8 lg:grid-cols-2">
        <div id="apoie" className="scroll-mt-4 rounded-3xl p-7 text-white sm:p-9" style={{ backgroundColor: C.fundo }}>
          <span className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.16em]" style={{ color: C.lima }}>
            <HandHeart size={15} /> Apoie o projeto
          </span>
          <h2 className="mt-3 text-[28px] font-extrabold leading-tight tracking-[-0.03em]">Consultar é grátis. Quem acredita, mantém.</h2>
          <ul className="mt-6 space-y-4">
            <Item icone={Eye} titulo="Consultar é grátis, sempre">
              Mapas, perfis, partidos e redes: tudo aberto para quem tem conta, sem cobrança.
            </Item>
            <Item icone={HandHeart} titulo="Doações de qualquer valor">
              Servidor, dados e desenvolvimento custam. A doação é o que mantém o ManuFlow no ar.
            </Item>
            <Item icone={Download} titulo={`Planilha do candidato: ${CONTRIBUICAO}`}>
              Para baixar os dados de eleição de um candidato em planilha, pedimos essa contribuição. Ela vai inteira para o projeto.
            </Item>
          </ul>
          <a href={contato.href} className="mt-7 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-[14px] font-extrabold transition hover:brightness-105" style={{ backgroundColor: C.lima, color: C.fundo }}>
            Quero apoiar <ArrowRight size={16} />
          </a>
        </div>

        <div id="lgpd" className="scroll-mt-4 rounded-3xl bg-white p-7 ring-1 ring-tinta-200 sm:p-9">
          <span className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.16em]" style={{ color: C.petroleo }}>
            <ShieldCheck size={15} /> LGPD e privacidade
          </span>
          <h2 className="mt-3 text-[28px] font-extrabold leading-tight tracking-[-0.03em]">Os dados eleitorais são públicos. Os seus, não.</h2>
          <ul className="mt-6 space-y-4 text-tinta-900">
            <Item icone={Lock} titulo="Guardamos só o necessário" escuro={false}>
              Nome e e-mail, para a conta funcionar. Não vendemos nem cedemos dados, e não coletamos opinião política.
            </Item>
            <Item icone={Eye} titulo="Seus direitos" escuro={false}>
              Saber o que temos sobre você, corrigir e pedir para apagar a qualquer momento (Lei 13.709/2018).
            </Item>
            <Item icone={Trash2} titulo="Apagar a conta" escuro={false}>
              Peça pelo nosso canal de contato e a conta deixa de existir.
            </Item>
          </ul>
          <Link href="/privacidade" className="mt-7 inline-flex items-center gap-2 rounded-xl px-5 py-3 text-[14px] font-bold text-white transition hover:opacity-90" style={{ backgroundColor: C.petroleo }}>
            Política de privacidade <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      {/* ── Perguntas ────────────────────────────────────────────────── */}
      <section id="perguntas" className="scroll-mt-4 bg-white">
        <div className="mx-auto grid max-w-6xl gap-8 px-5 py-16 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <Rotulo>Perguntas frequentes</Rotulo>
            <h2 className="mt-2 text-[30px] font-extrabold leading-tight tracking-[-0.03em]">O que todo mundo pergunta</h2>
            <p className="mt-3 text-[14.5px] text-tinta-600">
              Não achou a sua?{" "}
              <a href={contato.href} className="font-bold hover:underline" style={{ color: C.petroleo }}>
                Fale com a gente
              </a>
              .
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-8">
            {PERGUNTAS.map(({ p, r }) => (
              <details key={p} className="group rounded-2xl p-5 open:bg-white open:ring-1 open:ring-tinta-200" style={{ backgroundColor: C.papel }}>
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 text-[14.5px] font-bold">
                  {p}
                  <span className="text-[20px] font-normal leading-none text-tinta-500 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-2 text-[13.5px] leading-relaxed text-tinta-600">{r}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Contato e rodapé ─────────────────────────────────────────── */}
      <footer id="contato" className="scroll-mt-4 text-white" style={{ backgroundColor: C.fundo }}>
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 sm:px-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <span style={marcaClara}>
              <LogoManuFlow tamanho={32} />
            </span>
            <p className="mt-4 max-w-sm text-[20px] font-extrabold leading-snug tracking-[-0.02em]">
              Política se estuda. Se aprende. <span style={{ color: C.lima }}>Se faz.</span>
            </p>
          </div>
          <div className="lg:col-span-4">
            <p className="text-[12px] font-bold uppercase tracking-[0.16em]" style={{ color: C.lima }}>
              Contato
            </p>
            <a href={contato.href} target={contato.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="mt-3 flex items-center gap-3 text-[15px] font-bold hover:underline">
              <contato.icone size={18} style={{ color: C.lima }} /> {contato.rotulo}
            </a>
            {SITE.contato && (
              <a href={INSTAGRAM.url} target="_blank" rel="noreferrer" className="mt-2 flex items-center gap-3 text-[15px] font-bold hover:underline">
                <AtSign size={18} style={{ color: C.lima }} /> {INSTAGRAM.arroba}
              </a>
            )}
            <p className="mt-4 text-[13.5px] text-white/60">Dúvida, sugestão, imprensa, parceria, apoio ou pedido sobre os seus dados.</p>
          </div>
          <div className="lg:col-span-3">
            <p className="text-[12px] font-bold uppercase tracking-[0.16em]" style={{ color: C.lima }}>
              Responsável
            </p>
            <p className="mt-3 text-[15px] font-bold">{RESPONSAVEL}</p>
            <p className="mt-1 text-[13px] text-white/60">Desenvolvimento, manutenção e tratamento dos dados (LGPD)</p>
          </div>
        </div>
        <div className="border-t border-white/10">
          <p className="mx-auto max-w-6xl px-5 py-6 text-[12px] leading-relaxed text-white/45 sm:px-8">
            {SITE.nome} · {RESPONSAVEL} · Dados eleitorais: Tribunal Superior Eleitoral (dados abertos) e IBGE. Os dados pessoais de quem usa a
            plataforma são tratados conforme a Lei 13.709/2018 (LGPD); para saber o que temos sobre você, corrigir ou pedir a exclusão, fale pelo{" "}
            <a href={contato.href} className="text-white/75 underline underline-offset-2">
              {SITE.contato || `direct do ${INSTAGRAM.arroba}`}
            </a>
            . Veja a{" "}
            <Link href="/privacidade" className="text-white/75 underline underline-offset-2">
              política de privacidade
            </Link>
            .
          </p>
        </div>
      </footer>
    </main>
  );
}

function Rotulo({ children }: { children: ReactNode }) {
  return (
    <p className="text-[12px] font-bold uppercase tracking-[0.18em]" style={{ color: C.petroleo }}>
      {children}
    </p>
  );
}

function Bloco({ children, className = "", style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`rounded-3xl p-7 sm:p-8 ${className}`} style={style}>
      {children}
    </div>
  );
}

function Item({ icone: Icone, titulo, children, escuro = true }: { icone: typeof Eye; titulo: string; children: ReactNode; escuro?: boolean }) {
  return (
    <li className="flex gap-3.5">
      <span
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg"
        style={escuro ? { backgroundColor: `${C.lima}22`, color: C.lima } : { backgroundColor: `${C.petroleo}12`, color: C.petroleo }}
      >
        <Icone size={18} />
      </span>
      <span>
        <span className="block text-[15px] font-bold">{titulo}</span>
        <span className={`mt-0.5 block text-[13.5px] leading-relaxed ${escuro ? "text-white/70" : "text-tinta-600"}`}>{children}</span>
      </span>
    </li>
  );
}
