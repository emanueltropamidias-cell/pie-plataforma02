"use client";

import { useEffect, useRef, useState } from "react";
import { AJUDA, type IdAjuda } from "@/lib/ajuda";

// O "?" que explica uma função da tela. O texto vem de src/lib/ajuda.ts.
//
// Abre com clique, e não com o mouse parado em cima: no celular não existe
// "passar o mouse", e explicação de quociente é longa demais para um balão
// que some sozinho. Fecha ao clicar fora ou com Esc.

export function Ajuda({ id, className = "" }: { id: IdAjuda; className?: string }) {
  const [aberto, setAberto] = useState(false);
  const [paraEsquerda, setParaEsquerda] = useState(false);
  const caixa = useRef<HTMLSpanElement>(null);
  const texto = AJUDA[id];

  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => caixa.current && !caixa.current.contains(e.target as Node) && setAberto(false);
    const tecla = (e: KeyboardEvent) => e.key === "Escape" && setAberto(false);
    document.addEventListener("mousedown", fora);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("mousedown", fora);
      document.removeEventListener("keydown", tecla);
    };
  }, [aberto]);

  function alternar(e: React.MouseEvent) {
    // O "?" pode estar dentro de um botão ou cartão clicável.
    e.preventDefault();
    e.stopPropagation();
    // Perto da borda direita da tela, o balão abre para a esquerda.
    const r = caixa.current?.getBoundingClientRect();
    setParaEsquerda(!!r && r.left > window.innerWidth - 340);
    setAberto((v) => !v);
  }

  return (
    <span ref={caixa} className={`relative inline-flex align-middle normal-case tracking-normal ${className}`}>
      <span
        role="button"
        tabIndex={0}
        aria-label={`O que é: ${texto.titulo}`}
        aria-expanded={aberto}
        onClick={alternar}
        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && alternar(e as unknown as React.MouseEvent)}
        className={`inline-flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border text-[10px] font-bold leading-none transition-colors ${
          aberto ? "border-tema bg-tema text-white" : "border-tinta-300 text-tinta-500 hover:border-tema hover:text-tema"
        }`}
      >
        ?
      </span>
      {aberto && (
        <span
          role="dialog"
          aria-label={texto.titulo}
          className={`absolute top-6 z-50 block w-[min(320px,calc(100vw-32px))] cursor-auto rounded-2xl border border-tinta-200 bg-white p-4 text-left shadow-[0_16px_40px_rgba(22,32,31,0.16)] ${
            paraEsquerda ? "right-0" : "left-0"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <span className="block text-[13.5px] font-bold text-tinta-900">{texto.titulo}</span>
          {texto.paragrafos.map((p, i) => (
            <span key={i} className="mt-2 block text-[12.5px] font-normal leading-relaxed text-tinta-600">
              {p}
            </span>
          ))}
        </span>
      )}
    </span>
  );
}
