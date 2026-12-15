import { BRASIL_PONTOS, BRASIL_PONTOS_ALTURA } from "@/components/auth/brasil-pontos";
import { LogoManuFlow } from "@/components/marca/logo-manuflow";

// A "arte de verdade" da tela de login (15/12/2026): o Brasil em pontos, na
// cor de destaque, com três fatos do produto. Desenhada em código: nítida em
// qualquer tela e sem foto — a capa antiga era um comício, e o ManuFlow é
// apartidário.

// Alguns pontos acesos, espalhados: lembram cidades com dado. Escolha fixa
// (a cada 23 pontos) para o desenho não mudar entre uma visita e outra.
const ACESOS = new Set(BRASIL_PONTOS.map((_, i) => i).filter((i) => i % 23 === 7));

const FATOS = [
  { valor: "2022 · 2024 · 2026", rotulo: "Eleições do TSE" },
  { valor: "Cidade por cidade", rotulo: "O Brasil inteiro" },
  { valor: "Grátis", rotulo: "Para todo mundo" },
];

export function ArteLogin() {
  return (
    // No celular a arte ocupa todo o espaço que sobra em cima (flex-1) e o painel
    // dos botões sobe por cima dela; no computador, metade da tela.
    <aside className="relative flex min-h-[260px] flex-1 flex-col items-center justify-center gap-4 overflow-hidden bg-tema px-6 pb-12 pt-10 lg:min-h-dvh lg:gap-0 lg:p-0">
      {/* Escurece o fundo por baixo, para o mapa e o texto lerem bem em qualquer cor de destaque. */}
      <div className="absolute inset-0 bg-[radial-gradient(120%_90%_at_30%_20%,transparent,rgba(0,0,0,0.35))]" />

      <svg
        viewBox={`-4 -4 108 ${BRASIL_PONTOS_ALTURA + 8}`}
        className="relative w-[78%] max-w-[340px] lg:w-[72%] lg:max-w-none"
        aria-hidden
      >
        {BRASIL_PONTOS.map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={ACESOS.has(i) ? 0.95 : 0.62}
            fill="#ffffff"
            opacity={ACESOS.has(i) ? 0.95 : 0.22}
          />
        ))}
      </svg>

      {/* Logo em branco sobre a arte, só no celular. */}
      <div className="relative lg:hidden [--marca-letra:var(--tema)] [--marca-pino:#ffffff]">
        <LogoManuFlow tamanho={32} className="text-white" />
      </div>

      {/* Fatos: só no computador, onde há espaço. */}
      <ul className="absolute bottom-10 left-10 right-10 hidden gap-3 lg:flex">
        {FATOS.map((f) => (
          <li key={f.valor} className="flex-1 rounded-xl border border-white/15 bg-black/15 px-4 py-3 backdrop-blur-sm">
            <span className="block text-[15px] font-extrabold tracking-[-0.01em] text-white">{f.valor}</span>
            <span className="block text-[11.5px] text-white/70">{f.rotulo}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
