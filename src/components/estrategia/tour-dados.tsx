"use client";

import { useCallback, useEffect, useLayoutEffect, useState } from "react";
import { ArrowLeft, ArrowRight, X } from "lucide-react";

// Passo a passo do primeiro acesso aos Dados Eleitorais (pedido de 10/12/2026).
//
// Abre sozinho uma vez por navegador. Depois, pelo botão "Como usar". Cada
// passo acende um pedaço da tela marcado com `data-tour="…"` no painel; o
// passo cujo alvo não existe na tela (ex.: a lista ainda carregando) aparece
// no centro, sem destaque, em vez de travar o tour.

const CHAVE = "mf_tour_dados";

type Passo = { alvo?: string; titulo: string; texto: string };

const PASSOS: Passo[] = [
  {
    titulo: "Bem-vindo aos Dados Eleitorais",
    texto:
      "Aqui estão as votações oficiais do TSE de 2022, 2024 e 2026, do Brasil inteiro, cidade por cidade. Em 1 minuto mostramos como usar.",
  },
  {
    alvo: "candidato",
    titulo: "O candidato aberto",
    texto: "Tudo na tela fala deste candidato: partido, número, resultado e votos. A tela abre no mais votado da eleição.",
  },
  {
    alvo: "ano",
    titulo: "Escolha a eleição",
    texto: "2022 e 2026 são eleições gerais (presidente, governador, senador e deputados). 2024 é municipal (prefeito e vereador).",
  },
  {
    alvo: "filtros",
    titulo: "Estado, cargo e partido",
    texto: "Filtre por estado, cargo, partido e resultado (eleitos, suplentes…). A tela abre o mais votado do filtro escolhido.",
  },
  {
    alvo: "busca",
    titulo: "Busque qualquer candidato",
    texto: "Digite nome, número de urna, partido ou cidade. Se não estiver nesta eleição, a busca procura nas outras.",
  },
  {
    alvo: "lista",
    titulo: "Todos os candidatos",
    texto: "A lista completa do filtro, do mais votado ao menos votado. Clique em alguém para abrir. O botão Planilha baixa a lista para o Excel.",
  },
  {
    alvo: "abas",
    titulo: "As análises",
    texto:
      "Mapa de votos, Disputa (ou Quociente, para deputado e vereador), Partido, Comparar, Trajetória, Gastos e Perguntar. O \"?\" ao lado explica a aba aberta.",
  },
  {
    alvo: "camadas",
    titulo: "Do Brasil à cidade",
    texto: "Navegue do Brasil ao estado e à cidade por aqui, ou clicando no mapa. Na cidade aparecem as zonas eleitorais. O mapa mostra votos, % do eleitorado ou % dos válidos.",
  },
  {
    titulo: "Procure o \"?\"",
    texto:
      "Cada número e cada função tem um \"?\" que explica o que significa: quociente eleitoral, concentração, % dos válidos… Para rever este passo a passo, use o botão \"Como usar\" no topo.",
  },
];

type Caixa = { top: number; left: number; width: number; height: number };

/** Abre sozinho na primeira visita. Devolve [aberto, abrir, fechar]. */
export function useTourDados() {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    // Espera a tela montar (lista e mapa) antes de acender o primeiro alvo.
    const t = setTimeout(() => {
      try {
        if (!localStorage.getItem(CHAVE)) setAberto(true);
      } catch {
        /* sem armazenamento: não insiste a cada visita */
      }
    }, 900);
    return () => clearTimeout(t);
  }, []);
  const fechar = useCallback(() => {
    setAberto(false);
    try {
      localStorage.setItem(CHAVE, "1");
    } catch {}
  }, []);
  return [aberto, () => setAberto(true), fechar] as const;
}

export function TourDados({ aberto, onFechar }: { aberto: boolean; onFechar: () => void }) {
  const [i, setI] = useState(0);
  const [caixa, setCaixa] = useState<Caixa | null>(null);
  const passo = PASSOS[i];

  // Mede o alvo e acompanha rolagem e redimensionamento.
  useLayoutEffect(() => {
    if (!aberto) return;
    const el = passo.alvo ? document.querySelector<HTMLElement>(`[data-tour="${passo.alvo}"]`) : null;
    const medir = () => {
      const r = el?.getBoundingClientRect();
      setCaixa(r && r.width ? { top: r.top, left: r.left, width: r.width, height: r.height } : null);
    };
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    medir();
    // A rolagem suave leva alguns quadros: mede de novo até assentar.
    const t = [150, 350, 600].map((ms) => setTimeout(medir, ms));
    window.addEventListener("resize", medir);
    document.addEventListener("scroll", medir, true);
    return () => {
      t.forEach(clearTimeout);
      window.removeEventListener("resize", medir);
      document.removeEventListener("scroll", medir, true);
    };
  }, [aberto, passo.alvo]);

  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") onFechar();
      if (e.key === "ArrowRight") setI((n) => Math.min(PASSOS.length - 1, n + 1));
      if (e.key === "ArrowLeft") setI((n) => Math.max(0, n - 1));
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberto, onFechar]);

  if (!aberto) return null;

  const ultimo = i === PASSOS.length - 1;
  const fechar = () => {
    setI(0);
    onFechar();
  };

  // O balão vai embaixo do alvo; se não couber, em cima; sem alvo, no centro.
  const LARGURA = 340;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1024;
  const vh = typeof window !== "undefined" ? window.innerHeight : 768;
  let estilo: React.CSSProperties = { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  if (caixa) {
    const left = Math.min(Math.max(16, caixa.left), vw - LARGURA - 16);
    const embaixo = caixa.top + caixa.height + 12;
    estilo = embaixo + 220 < vh ? { left, top: embaixo } : { left, bottom: Math.max(16, vh - caixa.top + 12) };
  }

  return (
    <div className="fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-label="Como usar os Dados Eleitorais">
      {/* Escurece tudo menos o alvo: o "buraco" é a sombra enorme da caixa. */}
      {caixa ? (
        <div
          className="pointer-events-none fixed rounded-[18px] ring-2 ring-[#c8f169] transition-all duration-200"
          style={{
            top: caixa.top - 6,
            left: caixa.left - 6,
            width: caixa.width + 12,
            height: caixa.height + 12,
            boxShadow: "0 0 0 9999px rgba(12, 24, 24, 0.58)",
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-[rgba(12,24,24,0.58)]" />
      )}
      <div className="fixed inset-0" onClick={fechar} />

      <div
        className="fixed w-[min(340px,calc(100vw-32px))] rounded-[20px] bg-white p-5 shadow-[0_20px_50px_rgba(0,0,0,0.25)]"
        style={estilo}
      >
        <div className="flex items-start justify-between gap-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-tinta-500">
            Passo {i + 1} de {PASSOS.length}
          </p>
          <button type="button" onClick={fechar} aria-label="Fechar" className="-mr-1 -mt-1 rounded-full p-1 text-tinta-400 hover:bg-tinta-100 hover:text-tinta-900">
            <X size={16} />
          </button>
        </div>
        <h2 className="mt-1.5 text-[18px] font-bold tracking-[-0.02em] text-tinta-900">{passo.titulo}</h2>
        <p className="mt-2 text-[13px] leading-relaxed text-tinta-600">{passo.texto}</p>

        <div className="mt-4 flex items-center gap-1">
          {PASSOS.map((_, n) => (
            <span key={n} className={`h-1.5 rounded-full transition-all ${n === i ? "w-5 bg-tema" : "w-1.5 bg-tinta-200"}`} />
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-2">
          {i === 0 ? (
            <button type="button" onClick={fechar} className="text-[12.5px] font-semibold text-tinta-500 hover:text-tinta-900">
              Pular
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setI(i - 1)}
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-tinta-500 hover:text-tinta-900"
            >
              <ArrowLeft size={14} /> Voltar
            </button>
          )}
          <button
            type="button"
            onClick={() => (ultimo ? fechar() : setI(i + 1))}
            className="inline-flex items-center gap-1.5 rounded-full bg-tema px-4 py-2 text-[12.5px] font-semibold text-white hover:opacity-90"
          >
            {ultimo ? "Começar" : "Próximo"} {!ultimo && <ArrowRight size={14} />}
          </button>
        </div>
      </div>
    </div>
  );
}
