import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Lightbulb } from "lucide-react";
import { Cartao } from "@/components/ui/pagina";
import { ABAS } from "@/lib/abas-estrategia";
import { AREAS, type Area } from "@/lib/areas-manuflow";
import { AJUDA } from "@/lib/ajuda";
import { CAPITAIS_SEM_MALHA } from "@/lib/bairros-salvador";
import { PERGUNTAS as PERGUNTAS_GERAIS } from "@/lib/sobre-manuflow";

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
// Desde 15/12/2026 a página é só sobre as funcionalidades: quem somos, apoio,
// público e privacidade ficam no site institucional (manuflow.site), sem
// repetir aqui. Redes saiu do menu (fica no Perfil); entraram Partidos e
// Notícias. O print das Notícias é só dos filtros: as fotos são dos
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

const capitaisSem = Object.values(CAPITAIS_SEM_MALHA);
const listaCapitais = `${capitaisSem.slice(0, -1).join(", ")} e ${capitaisSem[capitaisSem.length - 1]}`;

// Só perguntas de uso. Quem somos, apoio e privacidade ficam no site (manuflow.site),
// pedido do Emanuel em 15/12/2026: "não precisa repetir o que tem no site".
const PERGUNTAS = [
  ...PERGUNTAS_GERAIS.filter((x) => /eleições estão|oficiais|notícias são/.test(x.p)),
  {
    p: "Por que a minha capital não tem mapa por bairro?",
    r: `Em ${listaCapitais} o IBGE não publica a divisão oficial de bairros, e sem o limite de cada um não dá para pintar. Lá os votos aparecem no ponto de cada local de votação. São Paulo, Brasília e Goiânia usam distritos ou regiões administrativas — é a divisão que existe para elas.`,
  },
  { p: "O que é o ? do lado dos títulos?", r: "É a explicação daquele número ou daquela tela: de onde vem o dado e como ler. Ficou na dúvida, clica nele." },
];

export default function SobrePage() {
  return (
    <div className="mx-auto max-w-6xl space-y-14 px-3 py-6 sm:px-8 sm:py-10">
      {/* ── Abertura ─────────────────────────────────────────────────── */}
      <header className="max-w-3xl">
        <span className="inline-flex items-center gap-2 rounded-full bg-tema/10 px-3 py-1 text-[12px] font-bold text-tema">👋 Bem-vindo ao ManuFlow</span>
        <h1 className="mt-4 text-[30px] font-extrabold leading-[1.1] tracking-[-0.03em] text-tinta-900 sm:text-[42px]">
          Tudo o que dá para fazer
          <br />
          aqui dentro.
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-tinta-600 sm:text-[16.5px]">
          O mapa de votos de 2022, 2024 e 2026, o perfil de qualquer político, os partidos do Brasil e as notícias do dia. Esta página mostra
          cada área e como usar, tela por tela.
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href="/estrategia" className="inline-flex items-center gap-2 rounded-xl bg-tema px-5 py-3 text-[14px] font-bold text-white transition hover:opacity-90">
            Bora explorar <ArrowRight size={16} />
          </Link>
          <a href="#passeio" className="rounded-xl px-4 py-3 text-[14px] font-semibold text-tinta-600 hover:bg-tinta-100">
            Me mostra como funciona ↓
          </a>

        </div>
      </header>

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
        <p className="text-[13px] text-tinta-500">
          Quer saber quem faz o ManuFlow, por que ele existe e como apoiar?{" "}
          <Link href="/" className="font-semibold text-tema hover:underline">
            Veja o site
          </Link>
          .
        </p>
        <Link href="/estrategia" className="inline-flex items-center gap-2 rounded-xl bg-tema px-5 py-3 text-[14px] font-bold text-white transition hover:opacity-90">
          Começar a explorar <ArrowRight size={16} />
        </Link>
      </div>
    </div>
  );
}
