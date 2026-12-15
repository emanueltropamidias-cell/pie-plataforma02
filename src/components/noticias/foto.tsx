"use client";

import { useState } from "react";

// A foto que o veículo pôs no feed, carregada direto do servidor dele (não
// passa pelo next/image de propósito: nada é copiado nem guardado aqui).
// Sempre com o crédito do veículo. Se a foto não carregar, some sem deixar
// buraco — na manchete grande fica o fundo escuro, com o título por cima.

export function Foto({ src, credito, className = "", escuro = false }: { src: string; credito: string; className?: string; escuro?: boolean }) {
  const [falhou, setFalhou] = useState(false);
  if (falhou) return escuro ? <div className={`bg-tinta-800 ${className}`} /> : null;
  return (
    <span className={`relative block overflow-hidden bg-tinta-100 ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFalhou(true)}
        className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
      />
      {credito && !escuro && (
        <span className="absolute bottom-1 right-1 rounded bg-black/55 px-1 py-px text-[9px] font-semibold leading-tight text-white/90">Foto: {credito}</span>
      )}
      {credito && escuro && (
        <span className="absolute right-2 top-2 rounded bg-black/55 px-1.5 py-0.5 text-[10px] font-semibold text-white/90">Foto: {credito}</span>
      )}
    </span>
  );
}
