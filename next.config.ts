import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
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
