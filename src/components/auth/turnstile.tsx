"use client";

import { useEffect, useRef } from "react";

/**
 * Caixinha "Confirme que você é humano" da Cloudflare (Turnstile).
 *
 * Quem confere o token é o próprio Supabase: em Authentication → Attack
 * Protection o captcha está ligado com a chave SECRETA deste widget (painel da
 * Cloudflare, conta emanuel.contatocomercial1, widget "ManuFlow login"). Aqui
 * só mora a chave do SITE, que é pública por natureza.
 *
 * Ligado no Supabase, TODO login por senha, cadastro e "esqueci a senha" exige
 * token — sem ele o Supabase recusa. O Google não passa por aqui: quem barra
 * robô nesse caminho é o próprio Google.
 *
 * O token vale uma vez só. Depois de cada tentativa (deu certo ou não) a tela
 * muda `rodada` e a caixinha gera outro.
 */
export const TURNSTILE_SITE_KEY = "0x4AAAAAAGxW9gNGBaEi_HH3";

type Turnstile = {
  render: (el: HTMLElement, opts: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

let carregando: Promise<Turnstile> | null = null;
function carregarScript(): Promise<Turnstile> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  if (carregando) return carregando;
  carregando = new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = SCRIPT;
    s.async = true;
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile")));
    s.onerror = () => {
      carregando = null; // deixa tentar de novo na próxima montagem
      reject(new Error("turnstile"));
    };
    document.head.appendChild(s);
  });
  return carregando;
}

export function CaixaTurnstile({
  onToken,
  rodada,
}: {
  onToken: (token: string | null) => void;
  /** Mude o número para pedir um token novo (o anterior já foi gasto). */
  rodada: number;
}) {
  const caixa = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);
  // A função muda a cada render da página; o widget guarda a primeira. O ref
  // faz o widget sempre chamar a versão atual.
  const aviso = useRef(onToken);
  useEffect(() => {
    aviso.current = onToken;
  });

  useEffect(() => {
    let vivo = true;
    carregarScript()
      .then((t) => {
        if (!vivo || !caixa.current) return;
        id.current = t.render(caixa.current, {
          sitekey: TURNSTILE_SITE_KEY,
          language: "pt-br",
          theme: "light",
          callback: (token: string) => aviso.current(token),
          "expired-callback": () => aviso.current(null),
          "error-callback": () => aviso.current(null),
        });
      })
      .catch(() => aviso.current(null));
    return () => {
      vivo = false;
      if (id.current && window.turnstile) window.turnstile.remove(id.current);
      id.current = null;
    };
  }, []);

  useEffect(() => {
    if (rodada === 0 || !id.current || !window.turnstile) return;
    aviso.current(null);
    window.turnstile.reset(id.current);
  }, [rodada]);

  return <div ref={caixa} className="flex min-h-[65px] justify-center" />;
}
