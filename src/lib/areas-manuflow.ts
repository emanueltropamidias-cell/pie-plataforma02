import { BarChart3, Landmark, ListChecks, Newspaper, Share2, UserRound, type LucideIcon } from "lucide-react";

// As áreas do ManuFlow, num lugar só: o menu lateral lista as que já abrem e a
// página Sobre apresenta todas, com o estado de cada uma. Área nova entra aqui
// (com `href` quando ficar pronta) e aparece nos dois.
//
// A ordem e os nomes vêm da estrutura definida pelo Emanuel em 10/12/2026
// (.agents/PLANO-PUBLICO.md). "Notícias" junta as duas áreas do plano (últimas
// notícias e notícias da minha cidade) até elas existirem.

export type Area = {
  rotulo: string;
  icone: LucideIcon;
  resumo: string;
  /** Sem href, a área ainda não existe: fica fora do menu e aparece como "em breve". */
  href?: string;
  estado: "pronta" | "comecando" | "em-breve";
};

export const AREAS: Area[] = [
  {
    rotulo: "Dados eleitorais",
    icone: BarChart3,
    href: "/estrategia",
    estado: "pronta",
    resumo: "Todo voto de 2022, 2024 e 2026 no mapa, do estado até a escola. Com evolução, oportunidades, quociente, gastos e mais.",
  },
  {
    rotulo: "Perfil dos políticos",
    icone: UserRound,
    href: "/estrategia/perfil",
    estado: "pronta",
    resumo: "Quem é cada candidato do Brasil: a história, as redes e como ele se compara, em gênero, idade e estudo, com quem disputou e com quem vota.",
  },
  {
    rotulo: "Partidos do Brasil",
    icone: Landmark,
    href: "/partidos",
    estado: "pronta",
    resumo: "Todos os partidos entre esquerda e direita, quantos eleitos têm, onde elegem, de onde vieram e quem entrou e saiu de cada um.",
  },
  {
    rotulo: "Redes sociais dos políticos",
    icone: Share2,
    href: "/estrategia/redes",
    estado: "pronta",
    resumo: "Qualquer candidato do Brasil com as redes que declarou ao TSE, link direto e um resumo de quem é. Seguidores chegam em breve.",
  },
  {
    rotulo: "Notícias",
    icone: Newspaper,
    href: "/noticias",
    estado: "pronta",
    resumo: "As manchetes de política de 16 veículos, a cada 10 minutos, com filtro por tema, estado e veículo, e as checagens de fatos do dia.",
  },
  {
    rotulo: "Quiz político",
    icone: ListChecks,
    estado: "em-breve",
    resumo: "Responda sobre votações que aconteceram de verdade e descubra com quais políticos você mais concorda.",
  },
];
