"use client";

import { useState } from "react";
import { Check, Link2, Share2 } from "lucide-react";
import { SITE } from "@/lib/site";

// Compartilhar a página de um candidato: WhatsApp primeiro (é onde política
// circula no Brasil), copiar o link e, no celular, o menu de compartilhar do
// próprio aparelho (Instagram, Telegram…). A prévia do link é a imagem de
// opengraph-image.tsx.

export function Compartilhar({ texto, caminho }: { texto: string; caminho: string }) {
  const [copiado, setCopiado] = useState(false);
  // O endereço oficial, não o de onde a página foi aberta: o link compartilhado
  // tem que abrir para quem recebe, com a prévia certa.
  const link = `${SITE.url}${caminho}`;
  const url = () => link;

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      window.prompt("Copie o link:", url());
    }
  };

  const nativo = async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: texto, text: texto, url: url() });
      } catch {
        /* a pessoa fechou o menu */
      }
    } else copiar();
  };

  const botao = "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12.5px] font-bold transition";
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={`https://wa.me/?text=${encodeURIComponent(`${texto} ${link}`)}`}
        target="_blank"
        rel="noopener noreferrer"
        className={`${botao} bg-[#25d366] text-white hover:brightness-95`}
      >
        <svg viewBox="0 0 24 24" width="15" height="15" fill="currentColor" aria-hidden>
          <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
        </svg>
        WhatsApp
      </a>
      <button onClick={copiar} className={`${botao} border border-tinta-200 bg-white text-tinta-700 hover:bg-tinta-50`}>
        {copiado ? <Check size={15} className="text-emerald-600" /> : <Link2 size={15} />}
        {copiado ? "Link copiado" : "Copiar link"}
      </button>
      <button onClick={nativo} className={`${botao} border border-tinta-200 bg-white text-tinta-700 hover:bg-tinta-50 sm:hidden`}>
        <Share2 size={15} /> Compartilhar
      </button>
    </div>
  );
}
