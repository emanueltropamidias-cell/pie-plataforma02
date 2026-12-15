import { Flag, GitCompare, History, Map as IconeMapa, Scale, Sparkles, Target, TrendingUp, UserRound, Users, Wallet, type LucideIcon } from "lucide-react";
import type { IdAjuda } from "@/lib/ajuda";

// As abas da tela de Dados Eleitorais, num lugar só: o painel desenha a barra
// com esta lista e a página Sobre explica cada uma com ela. Aba nova entra aqui
// e aparece nos dois; o texto de cada uma é o do "?" (src/lib/ajuda.ts).

export type Aba = "mapa" | "eleicao" | "partido" | "comparar" | "evolucao" | "oportunidades" | "eleitorado" | "politico" | "trajetoria" | "gastos" | "perguntar";

export const ABAS: { id: Aba; rotulo: string; icone: LucideIcon; ajuda: IdAjuda }[] = [
  { id: "mapa", rotulo: "Mapa", icone: IconeMapa, ajuda: "aba-mapa" },
  { id: "eleicao", rotulo: "Eleição", icone: Scale, ajuda: "aba-eleicao" },
  { id: "partido", rotulo: "Partido", icone: Flag, ajuda: "aba-partido" },
  { id: "comparar", rotulo: "Comparar", icone: GitCompare, ajuda: "aba-comparar" },
  { id: "evolucao", rotulo: "Evolução", icone: TrendingUp, ajuda: "aba-evolucao" },
  { id: "oportunidades", rotulo: "Oportunidades", icone: Target, ajuda: "aba-oportunidades" },
  { id: "eleitorado", rotulo: "Eleitorado", icone: Users, ajuda: "aba-eleitorado" },
  { id: "politico", rotulo: "Perfil", icone: UserRound, ajuda: "aba-politico" },
  { id: "trajetoria", rotulo: "Trajetória", icone: History, ajuda: "aba-trajetoria" },
  { id: "gastos", rotulo: "Gastos", icone: Wallet, ajuda: "aba-gastos" },
  { id: "perguntar", rotulo: "Perguntar", icone: Sparkles, ajuda: "aba-perguntar" },
];
