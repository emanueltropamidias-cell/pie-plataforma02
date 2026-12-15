import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        // Cabeçalhos de segurança em todas as páginas: impede o site de ser
        // embutido em outro (clickjacking), o navegador de adivinhar tipo de
        // arquivo, e corta câmera/microfone/localização que o site não usa.
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
          // CSP mínima (15/12/2026): só o que não quebra nada — sem plugin, sem
          // <base> trocada por injeção, sem ser embutido, tudo por https. Fontes
          // de script e imagem ficam livres: Turnstile, Google, Vercel e as
          // fotos dos veículos de notícia vêm de fora.
          {
            key: "Content-Security-Policy",
            value: "object-src 'none'; base-uri 'self'; frame-ancestors 'none'; upgrade-insecure-requests",
          },
        ],
      },
      {
        // A malha da Bahia não muda: guardada no navegador, a segunda abertura
        // do mapa não baixa nada. Se um dia mudar, muda-se o nome do arquivo.
        source: "/bahia-municipios.json",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },

};

export default nextConfig;
