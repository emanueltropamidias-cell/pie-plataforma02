import Image from "next/image";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Briefcase, Download, GraduationCap, HandHeart, Landmark, Lightbulb, Newspaper, ShieldCheck, Sparkles, Users } from "lucide-react";
import { Cartao } from "@/components/ui/pagina";
import { ABAS } from "@/lib/abas-estrategia";
import { AREAS, type Area } from "@/lib/areas-manuflow";
import { AJUDA } from "@/lib/ajuda";
import { CAPITAIS_SEM_MALHA } from "@/lib/bairros-salvador";
import { APOIO, CONTRIBUICAO, INSTAGRAM, NOME, OBJETIVO, ORIGEM, O_QUE_E } from "@/lib/sobre-manuflow";

// Sobre o ManuFlow — um passeio guiado, com print de verdade de cada lugar.
//
// Pedidos de 15/12/2026: "para que qualquer pessoa consiga ler e entender";
// "usar print dos lugares dentro da plataforma"; "não ser chato, descontraído e
// intuitivo". Por isso: frase curta, um passo por vez, a imagem mostrando onde
// clicar, e a explicação técnica só nas perguntas do fim.
//
// Os prints ficam em public/sobre/ e são tirados da própria plataforma
// (Nikolas Ferreira, MG, 2026). Mudou a tela, tira de novo — o roteiro está no
// DIARIO. As abas que não têm passo próprio vêm da mesma lista da barra
// (src/lib/abas-estrategia.ts), com a 1ª frase do "?" (src/lib/ajuda.ts). As
// áreas (Dados, Redes, Quiz…) vêm da mesma lista do menu lateral
// (src/lib/areas-manuflow.ts): área nova aparece aqui com o estado dela.
//
// Atualizado em 15/12/2026, depois do site institucional (manuflow.site): o
// objetivo, a história, o nome e o apoio vêm de src/lib/sobre-manuflow.ts, o
// mesmo texto do site. Redes saiu do menu (fica no Perfil); entraram Partidos
// e Notícias. O print das Notícias é só dos filtros: as fotos são dos
// veículos e não são copiadas para cá.

export const metadata = { title: "Sobre o ManuFlow" };

type Passo = {
  emoji: string;
  titulo: string;
  texto: string;
  dica?: string;
  img: { src: string; w: number; h: number; alt: string };
  link?: { href: string; rotulo: string };
};

const PASSOS: Passo[] = [
  {
    emoji: "🔎",
    titulo: "Escolha alguém",
    texto: "Tudo começa por um candidato. Escolha o ano, o estado e digite o nome, o número de urna ou o partido. Vale qualquer um: deputado, prefeito, vereador, presidente…",
    dica: "Não sabe por onde começar? Filtre por cargo e veja quem foi mais votado.",
    img: { src: "/sobre/busca.jpg", w: 1419, h: 408, alt: "Busca de candidato, com filtros de ano, estado, cargo e partido" },
    link: { href: "/estrategia", rotulo: "Buscar um candidato" },
  },
  {
    emoji: "🗺️",
    titulo: "O mapa conta a história",
    texto: "Cada cidade fica pintada pela votação da pessoa. Quanto mais escura, mais voto. Em dois segundos dá para ver onde ela é forte e onde quase não aparece.",
    dica: "O alfinete verde marca a capital: clique nele e o mapa desce até os bairros.",
    img: { src: "/sobre/mapa.jpg", w: 873, h: 873, alt: "Mapa de Minas Gerais pintado pela votação, com o alfinete de Belo Horizonte" },
  },
  {
    emoji: "🏘️",
    titulo: "Entre na cidade",
    texto: "Clicou numa cidade, entrou nela. Dá para ver bairro por bairro, as zonas eleitorais e até cada escola onde as pessoas votaram — com quantos votos o candidato teve em cada uma.",
    dica: "Toque num bairro para ver o número exato. Dois dedos aproximam o mapa.",
    img: { src: "/sobre/cidade.jpg", w: 1074, h: 1313, alt: "Mapa de Belo Horizonte com os votos de cada bairro" },
  },
  {
    emoji: "📈",
    titulo: "Onde cresceu, onde caiu",
    texto: "A aba Evolução compara duas eleições. Verde é onde o voto cresceu, vermelho é onde caiu. Do estado até a escola.",
    dica: "Compare a pessoa com ela mesma na eleição anterior, ou com um aliado.",
    img: { src: "/sobre/evolucao.jpg", w: 1419, h: 1142, alt: "Aba Evolução: mapa de ganho e perda de votos e as cidades que mais cresceram" },
    link: { href: "/estrategia?aba=evolucao", rotulo: "Abrir a Evolução" },
  },
  {
    emoji: "🎯",
    titulo: "Onde dá para crescer",
    texto: "A aba Oportunidades aponta os lugares com muito eleitor e pouco voto. Quanto mais laranja, mais votos ainda estão em jogo ali.",
    dica: "A meta é tirada do próprio candidato: o que ele já faz no resto do estado.",
    img: { src: "/sobre/oportunidades.jpg", w: 1419, h: 1064, alt: "Aba Oportunidades: mapa em laranja e lista de cidades com votos em jogo" },
    link: { href: "/estrategia?aba=oportunidades", rotulo: "Abrir as Oportunidades" },
  },
];

/** As áreas fora dos Dados eleitorais, no mesmo formato do passeio. */
const MAIS: Passo[] = [
  {
    emoji: "🪪",
    titulo: "Perfil dos políticos",
    texto: "Digite o nome de qualquer candidato do Brasil, de vereador a presidente. O perfil conta a história da pessoa, os partidos por onde passou e as redes que ela declarou ao TSE, com link direto.",
    dica: "Vem aí: número de seguidores e posts, começando pelos eleitos.",
    img: { src: "/sobre/redes.jpg", w: 1232, h: 383, alt: "Busca por nome mostrando a candidata e os links de cada rede social" },
    link: { href: "/estrategia/perfil", rotulo: "Procurar um político" },
  },
  {
    emoji: "🏛️",
    titulo: "Partidos do Brasil",
    texto: "Todos os partidos com a logo, o número, onde ficam entre esquerda e direita, quantos eleitos têm e onde elegem. Cada um tem o estatuto e a história de onde veio.",
    dica: "A posição entre esquerda e direita é a de 519 cientistas políticos, não opinião do ManuFlow.",
    img: { src: "/sobre/partidos.png", w: 1032, h: 581, alt: "Busca de partidos com as logos de todos os partidos em atividade" },
    link: { href: "/partidos", rotulo: "Ver os partidos" },
  },
  {
    emoji: "📰",
    titulo: "Notícias de política",
    texto: "As manchetes de 16 veículos num lugar só, dos grandes portais às agências do Congresso, atualizadas a cada 10 minutos. Filtre por tema, por estado ou por veículo.",
    dica: "Na coluna do lado ficam as checagens do dia: o que é verdade e o que é falso.",
    img: { src: "/sobre/noticias.png", w: 2064, h: 504, alt: "Filtros das notícias: busca, estado, temas e veículos" },
    link: { href: "/noticias", rotulo: "Abrir as notícias" },
  },
];

const COM_PASSO = new Set(["mapa", "evolucao", "oportunidades"]);

const SELO: Record<Area["estado"], { rotulo: string; classe: string }> = {
  pronta: { rotulo: "No ar", classe: "bg-[#e3f4d0] text-[#3d6b0f]" },
  comecando: { rotulo: "Começando", classe: "bg-[#fdf0d5] text-[#8a5a0b]" },
  'em-breve': { rotulo: "Em breve", classe: "bg-tinta-100 text-tinta-600" },
};

const PUBLICOS = [
  { icone: Users, titulo: "Curioso por política", texto: "Descobrir em quem a sua cidade votou e entender por que alguém com muito voto ficou de fora." },
  { icone: Briefcase, titulo: "Equipe de campanha", texto: "Saber onde está o voto, onde caiu e onde vale a pena ir buscar mais." },
  { icone: Landmark, titulo: "Mandato e assessoria", texto: "Conhecer a base do parlamentar cidade por cidade, e de olho nos adversários." },
  { icone: Newspaper, titulo: "Imprensa e pesquisa", texto: "Checar número rápido, com a fonte oficial atrás de cada um." },
  { icone: GraduationCap, titulo: "Estudante e professor", texto: "Aprender como o voto funciona com eleição de verdade: quociente, partidos, quem entrou e por quê." },
];

const capitaisSem = Object.values(CAPITAIS_SEM_MALHA);
const listaCapitais = `${capitaisSem.slice(0, -1).join(", ")} e ${capitaisSem[capitaisSem.length - 1]}`;

const PERGUNTAS = [
  { p: "Esses números são oficiais mesmo?", r: "São. Tudo vem dos dados abertos do TSE e do IBGE, sem nada digitado à mão. O nosso trabalho é organizar e deixar fácil de ler." },
  { p: "Quais eleições tem aqui?", r: "2022 e 2026 (presidente, governador, senador e deputados) e 2024 (prefeito e vereador). Brasil inteiro, com o resultado oficial e definitivo." },
  { p: "O ManuFlow torce para alguém?", r: "Não. Qualquer candidato, de qualquer partido, aparece com as mesmas contas. Nenhuma tela favorece ou esconde ninguém." },
  {
    p: "Por que a minha capital não tem mapa por bairro?",
    r: `Em ${listaCapitais} o IBGE não publica a divisão oficial de bairros, e sem o limite de cada um não dá para pintar. Lá os votos aparecem no ponto de cada local de votação. São Paulo, Brasília e Goiânia usam distritos ou regiões administrativas — é a divisão que existe para elas.`,
  },
  { p: "Tem que pagar?", r: `Não. Consultar é de graça. Só baixar em planilha os dados de eleição de um candidato pede uma contribuição de ${CONTRIBUICAO}, que ajuda a manter o projeto.` },
  { p: "Por que preciso criar uma conta?", r: "Para proteger a plataforma de robôs e saber quantas pessoas ela alcança. A conta pede só nome e e-mail." },
  { p: "As notícias são do ManuFlow?", r: "Não. São as manchetes que cada veículo publica no próprio feed, com o link para ler no site dele. O ManuFlow não escreve, não edita e põe lado a lado veículos de linhas diferentes." },
  { p: "Posso usar os números num trabalho?", r: "Pode. Os dados são públicos: cite o TSE como fonte e, se quiser, o ManuFlow como a ferramenta que organizou." },
  { p: "E os meus dados?", r: `A gente guarda só nome e e-mail, para a conta funcionar. Não vende nem cede dados, e não coleta opinião política. Para saber o que temos, corrigir ou apagar a conta, fale pelo direct do ${INSTAGRAM.arroba}.` },
];

export default function SobrePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-3 py-6 sm:px-8 sm:py-10">
      {/* ── Abertura ─────────────────────────────────────────────────── */}
      <header className="max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-tema/10 px-3 py-1 text-[12px] font-bold text-tema">👋 Bem-vindo ao ManuFlow</span>
        <h1 className="mt-4 text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] text-tinta-900 sm:text-[42px]">
          Política é para todo mundo
          <br />
          entender.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-tinta-600 sm:text-[16.5px]">{OBJETIVO}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/estrategia" className="inline-flex items-center gap-2 rounded-xl bg-tema px-5 py-3 text-[14px] font-bold text-white transition hover:opacity-90">
            Bora explorar <ArrowRight size={16} />
          </Link>
          <a href="#passeio" className="rounded-xl px-4 py-3 text-[14px] font-semibold text-tinta-600 hover:bg-tinta-100">
            Me mostra como funciona ↓
          </a>
          <Link href="/" className="rounded-xl px-4 py-3 text-[14px] font-semibold text-tinta-600 hover:bg-tinta-100">
            Ver o site do ManuFlow
          </Link>
        </div>
      </header>

      {/* ── Quem somos ───────────────────────────────────────────────── */}
      <section>
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-tema">Quem somos</p>
        <div className="mt-3 grid gap-3 lg:grid-cols-12">
          <Cartao className="p-6 lg:col-span-7">
            <h2 className="text-[22px] font-extrabold tracking-[-0.02em] text-tinta-900">O que é o ManuFlow</h2>
            {O_QUE_E.map((p) => (
              <p key={p.slice(0, 20)} className="mt-2.5 text-[14px] leading-relaxed text-tinta-600">
                {p}
              </p>
            ))}
          </Cartao>
          <div className="rounded-2xl bg-tema p-6 text-white lg:col-span-5">
            <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#c8f169]">Por que nasceu</p>
            <p className="mt-2.5 text-[14px] leading-relaxed text-white/85">{ORIGEM}</p>
          </div>
          <div className="grid items-center gap-5 rounded-2xl bg-[#c8f169] p-6 md:grid-cols-12 lg:col-span-12">
            <div className="md:col-span-5">
              <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-[#2f4a00]">Por que ManuFlow</p>
              <h3 className="mt-1.5 text-[20px] font-extrabold leading-tight tracking-[-0.02em] text-[#002f30]">{NOME.titulo}</h3>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-[#1e3a00]/80">{NOME.texto}</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 md:col-span-7">
              {NOME.partes.map((n, i) => (
                <div key={n.palavra} className={`rounded-2xl p-5 ${i ? "bg-[#002f30] text-white" : "bg-white/60 text-[#002f30]"}`}>
                  <p className="text-[26px] font-extrabold tracking-[-0.03em]">
                    {n.palavra}{" "}
                    <span className={`text-[12px] font-bold uppercase tracking-[0.12em] ${i ? "text-[#c8f169]" : "text-[#2f4a00]"}`}>{n.sentido}</span>
                  </p>
                  <p className={`mt-1 text-[13px] leading-relaxed ${i ? "text-white/75" : "text-[#1e3a00]/80"}`}>{n.texto}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── As áreas ───────────────────────────────────────────────── */}
      <section>
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-tema">O que tem aqui</p>
        <h2 className="mt-1 text-[24px] font-extrabold tracking-[-0.02em] text-tinta-900 sm:text-[28px]">Tudo o que o ManuFlow faz</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {AREAS.map((a) => {
            const conteudo = (
              <Cartao className={`flex h-full flex-col p-5 transition ${a.href ? "group-hover:-translate-y-0.5 group-hover:border-tema/40" : "opacity-80"}`}>
                <span className="flex items-center justify-between gap-2">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-tema/10 text-tema">
                    <a.icone size={19} />
                  </span>
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${SELO[a.estado].classe}`}>{SELO[a.estado].rotulo}</span>
                </span>
                <h3 className="mt-3 text-[15px] font-bold text-tinta-900">{a.rotulo}</h3>
                <p className="mt-1 flex-1 text-[13px] leading-relaxed text-tinta-600">{a.resumo}</p>
                {a.href && (
                  <span className="mt-3 inline-flex items-center gap-1 text-[13px] font-bold text-tema">
                    Abrir <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
                  </span>
                )}
              </Cartao>
            );
            return a.href ? (
              <Link key={a.rotulo} href={a.href} className="group">
                {conteudo}
              </Link>
            ) : (
              <div key={a.rotulo}>{conteudo}</div>
            );
          })}
        </div>
      </section>

      {/* ── O passeio ────────────────────────────────────────────────── */}
      <section id="passeio" className="scroll-mt-6">
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-tema">O passeio · Dados eleitorais</p>
        <h2 className="mt-1 text-[24px] font-extrabold tracking-[-0.02em] text-tinta-900 sm:text-[28px]">Cinco telas e você já sabe usar</h2>
        <div className="mt-8 space-y-14">
          {PASSOS.map((s, i) => (
            <article key={s.titulo} className="grid items-center gap-6 lg:grid-cols-12 lg:gap-10">
              <div className={`lg:col-span-5 ${i % 2 ? "lg:order-2" : ""}`}>
                <span className="flex items-center gap-3">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-tinta-900 text-[14px] font-extrabold text-white">{i + 1}</span>
                  <span className="text-[26px]" aria-hidden>
                    {s.emoji}
                  </span>
                </span>
                <h3 className="mt-3 text-[22px] font-extrabold tracking-[-0.02em] text-tinta-900">{s.titulo}</h3>
                <p className="mt-2 text-[14.5px] leading-relaxed text-tinta-600">{s.texto}</p>
                {s.dica && (
                  <p className="mt-4 flex gap-2 rounded-xl bg-[#f3f9df] px-3.5 py-2.5 text-[13px] leading-snug text-tinta-700 ring-1 ring-[#dcebb0]">
                    <Lightbulb size={16} className="mt-px shrink-0 text-[#6f8f12]" />
                    <span>
                      <b>Dica:</b> {s.dica}
                    </span>
                  </p>
                )}
                {s.link && (
                  <Link href={s.link.href} className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-tema hover:underline">
                    {s.link.rotulo} <ArrowRight size={15} />
                  </Link>
                )}
              </div>
              <div className={`lg:col-span-7 ${i % 2 ? "lg:order-1" : ""}`}>
                <div className="overflow-hidden rounded-2xl bg-white p-2 shadow-[0_12px_40px_-12px_rgba(22,32,46,0.25)] ring-1 ring-tinta-200">
                  <Image
                    src={s.img.src}
                    width={s.img.w}
                    height={s.img.h}
                    alt={s.img.alt}
                    sizes="(min-width: 1024px) 640px, 100vw"
                    className={`h-auto w-full rounded-xl ${s.img.h > s.img.w ? "mx-auto max-h-[560px] w-auto" : ""}`}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ── E tem mais ───────────────────────────────────────────────── */}
      <section>
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-tema">E tem mais</p>
        <h2 className="mt-1 text-[24px] font-extrabold tracking-[-0.02em] text-tinta-900">As outras abas</h2>
        <p className="mt-1 text-[14px] text-tinta-600">Ficam todas nesta barra, logo acima do mapa:</p>
        <div className="mt-4 overflow-x-auto rounded-2xl bg-white p-2 ring-1 ring-tinta-200">
          <Image src="/sobre/abas.jpg" width={1899} height={74} alt="Barra de abas da tela de Dados eleitorais" className="h-auto min-w-[720px] w-full" />
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {ABAS.filter((a) => !COM_PASSO.has(a.id)).map(({ id, rotulo, icone: Icone, ajuda }) => (
            <Link key={id} href={`/estrategia?aba=${id}`} className="group">
              <Cartao className="flex h-full gap-3 p-4 transition group-hover:-translate-y-0.5 group-hover:border-tema/40">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-tinta-50 text-tinta-700 ring-1 ring-tinta-200 group-hover:text-tema">
                  <Icone size={17} />
                </span>
                <span className="min-w-0">
                  <span className="text-[14px] font-bold text-tinta-900">{rotulo}</span>
                  <span className="mt-0.5 block text-[12.5px] leading-snug text-tinta-600">{AJUDA[ajuda].paragrafos[0]}</span>
                </span>
              </Cartao>
            </Link>
          ))}
        </div>
        <p className="mt-4 text-[13px] text-tinta-500">
          Ficou na dúvida em algum número? Procure o <b className="text-tinta-700">?</b> do lado do título — ele explica tudo.
        </p>
      </section>

      {/* ── As outras áreas ─────────────────────────────────────────── */}
      <section>
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-tema">Além do mapa</p>
        <h2 className="mt-1 text-[24px] font-extrabold tracking-[-0.02em] text-tinta-900 sm:text-[28px]">Quem é quem, partidos e notícias</h2>
        <div className="mt-8 space-y-14">
          {MAIS.map((s, i) => (
            <article key={s.titulo} className="grid items-center gap-6 lg:grid-cols-12 lg:gap-10">
              <div className={`lg:col-span-5 ${i % 2 ? "lg:order-2" : ""}`}>
                <span className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-tema/10 text-[22px]">{s.emoji}</span>
                  <h3 className="text-[20px] font-extrabold tracking-[-0.02em] text-tinta-900">{s.titulo}</h3>
                </span>
                <p className="mt-3 text-[14.5px] leading-relaxed text-tinta-600">{s.texto}</p>
                {s.dica && (
                  <p className="mt-4 flex gap-2 rounded-xl bg-[#fdf6e6] px-3.5 py-2.5 text-[13px] leading-snug text-tinta-700 ring-1 ring-[#f1dfb3]">
                    <Lightbulb size={16} className="mt-px shrink-0 text-[#a87412]" />
                    <span>{s.dica}</span>
                  </p>
                )}
                {s.link && (
                  <Link href={s.link.href} className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-tema hover:underline">
                    {s.link.rotulo} <ArrowRight size={15} />
                  </Link>
                )}
              </div>
              <div className={`lg:col-span-7 ${i % 2 ? "lg:order-1" : ""}`}>
                <div className="overflow-hidden rounded-2xl bg-white p-2 shadow-[0_12px_40px_-12px_rgba(22,32,46,0.25)] ring-1 ring-tinta-200">
                  <Image src={s.img.src} width={s.img.w} height={s.img.h} alt={s.img.alt} sizes="(min-width: 1024px) 640px, 100vw" className="h-auto w-full rounded-xl" />
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* ── Pra quem é ───────────────────────────────────────────────── */}
      <section>
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-tema">Pra quem é</p>
        <h2 className="mt-1 text-[24px] font-extrabold tracking-[-0.02em] text-tinta-900">Feito para quem gosta de política — de qualquer nível</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {PUBLICOS.map(({ icone: Icone, titulo, texto }) => (
            <Cartao key={titulo} className="p-5">
              <Icone size={20} className="text-tema" />
              <h3 className="mt-3 text-[14.5px] font-bold text-tinta-900">{titulo}</h3>
              <p className="mt-1 text-[13px] leading-relaxed text-tinta-600">{texto}</p>
            </Cartao>
          ))}
        </div>
      </section>

      {/* ── Apoie ───────────────────────────────────────────────────── */}
      <section className="rounded-3xl bg-[#c8f169] p-6 sm:p-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <p className="inline-flex items-center gap-2 text-[12px] font-bold uppercase tracking-[0.14em] text-[#2f4a00]">
              <HandHeart size={15} /> Apoie o projeto
            </p>
            <h2 className="mt-1.5 text-[24px] font-extrabold leading-tight tracking-[-0.02em] text-[#002f30]">Consultar é grátis. Quem acredita, mantém.</h2>
            <a
              href={INSTAGRAM.url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#002f30] px-5 py-3 text-[14px] font-bold text-white transition hover:opacity-90"
            >
              Quero apoiar <ArrowRight size={16} />
            </a>
            <p className="mt-2 text-[12px] text-[#1e3a00]/70">Fale com a gente pelo direct do {INSTAGRAM.arroba}.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:col-span-8">
            {APOIO.map((a, i) => {
              const Icone = [Sparkles, HandHeart, Download][i] ?? Sparkles;
              return (
                <div key={a.titulo} className="rounded-2xl bg-white/65 p-5">
                  <Icone size={19} className="text-[#2f4a00]" />
                  <h3 className="mt-2.5 text-[14.5px] font-extrabold text-[#002f30]">{a.titulo}</h3>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#1e3a00]/80">{a.texto}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Confiança ────────────────────────────────────────────────── */}
      <section className="grid gap-3 rounded-3xl bg-tinta-900 p-6 text-white sm:p-8 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="text-[22px] font-extrabold tracking-[-0.02em]">Dado oficial, sem torcida</h2>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-white/75">
            Tudo vem dos dados públicos do <b className="text-white">TSE</b> (votos, candidatos, eleitorado e gastos de campanha) e do{" "}
            <b className="text-white">IBGE</b> (o desenho das cidades e dos bairros). A gente não cria nem mexe em nenhum número — só organiza.
          </p>
        </div>
        <ul className="space-y-2 text-[13.5px] text-white/85">
          <li className="flex gap-2">
            <BadgeCheck size={17} className="shrink-0 text-[#c8f169]" /> Mesmas contas para todo mundo
          </li>
          <li className="flex gap-2">
            <BadgeCheck size={17} className="shrink-0 text-[#c8f169]" /> Fonte oficial em cada número
          </li>
          <li className="flex gap-2">
            <ShieldCheck size={17} className="shrink-0 text-[#c8f169]" />
            <span>
              Seus dados protegidos pela LGPD ·{" "}
              <Link href="/privacidade" className="font-semibold text-white underline underline-offset-2">
                privacidade
              </Link>
            </span>
          </li>
        </ul>
      </section>

      {/* ── Perguntas ────────────────────────────────────────────────── */}
      <section>
        <p className="text-[12px] font-bold uppercase tracking-[0.14em] text-tema">Perguntas rápidas</p>
        <h2 className="mt-1 text-[24px] font-extrabold tracking-[-0.02em] text-tinta-900">O que todo mundo pergunta</h2>
        <Cartao className="mt-5 divide-y divide-tinta-100">
          {PERGUNTAS.map(({ p, r }) => (
            <details key={p} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14px] font-bold text-tinta-900">
                {p}
                <span className="text-[20px] font-normal leading-none text-tinta-400 transition group-open:rotate-45">+</span>
              </summary>
              <p className="mt-2 max-w-3xl text-[13.5px] leading-relaxed text-tinta-600">
                {r}
                {p === "E os meus dados?" && (
                  <>
                    {" "}
                    <Link href="/privacidade" className="font-semibold text-tema hover:underline">
                      Ver a política de privacidade
                    </Link>
                  </>
                )}
              </p>
            </details>
          ))}
        </Cartao>
      </section>

      <div className="flex flex-col items-center gap-3 pb-4 text-center">
        <p className="text-[18px] font-extrabold text-tinta-900">Pronto, agora é com você 🙂</p>
        <Link href="/estrategia" className="inline-flex items-center gap-2 rounded-xl bg-tema px-5 py-3 text-[14px] font-bold text-white transition hover:opacity-90">
          Começar a explorar <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
