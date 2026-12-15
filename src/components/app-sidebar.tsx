"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Info,
  Lightbulb,
  ChevronLeft,
  Menu,
  Settings,
  X,
  type LucideIcon,
} from "lucide-react";
import { AREAS } from "@/lib/areas-manuflow";
import { LogoutButton } from "@/components/logout-button";
import { SeletorTema } from "@/components/seletor-tema";
import { LogoManuFlow } from "@/components/marca/logo-manuflow";

// Cada item tem ícone porque menu se varre, não se lê: o símbolo é reconhecido
// antes da palavra, e é ele que sustenta o menu recolhido.
type Item = { href: string; label: string; icone: LucideIcon };

// As abas do ManuFlow público (.agents/PLANO-PUBLICO.md). Entram aqui conforme
// ficam prontas: o Quiz ainda não existe.
const GRUPOS: { titulo: string; itens: Item[] }[] = [
  {
    titulo: "Explorar",
    itens: [
      { href: "/sobre", label: "Sobre o ManuFlow", icone: Info },
      // As áreas que já abrem, da mesma lista que a página Sobre apresenta.
      ...AREAS.filter((a) => a.href).map((a) => ({ href: a.href!, label: a.rotulo, icone: a.icone })),
    ],
  },
  {
    titulo: "Conta",
    itens: [
      { href: "/sugestoes", label: "Sugestões", icone: Lightbulb },
      { href: "/config", label: "Configurações", icone: Settings },
    ],
  },
];

const CARGO: Record<string, string> = { admin: "Administrador" };

// Uma rota acende só o item mais específico: /estrategia/perfil acende "Perfil",
// não "Dados eleitorais" junto.
function itemAtivo(pathname: string): string | null {
  const dentro = (base: string) => pathname === base || pathname.startsWith(`${base}/`);
  const todos = GRUPOS.flatMap((g) => g.itens.map((i) => i.href)).filter(dentro);
  return todos.sort((a, b) => b.length - a.length)[0] ?? null;
}

const CHAVE_RECOLHIDO = "pie_menu_recolhido";

function iniciais(texto: string) {
  const partes = (texto || "")
    .replace(/[._-]+/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 2);
  return partes.map((p) => p[0]?.toUpperCase() ?? "").join("") || "?";
}

function Conteudo({
  pathname,
  nome,
  userEmail,
  papel,
  recolhido,
  onNav,
  onRecolher,
}: {
  pathname: string;
  nome: string;
  userEmail?: string;
  papel?: string;
  recolhido: boolean;
  onNav?: () => void;
  onRecolher?: () => void;
}) {
  const router = useRouter();
  // Qual item foi clicado. Serve para o destaque mudar no clique, e não quando
  // o servidor responde: quem clica precisa ver que o clique valeu.
  const [indo, setIndo] = useState<string | null>(null);

  const visiveis = GRUPOS;
  const ativoAgora = itemAtivo(pathname);

  useEffect(() => {
    setIndo(null);
  }, [pathname]);

  return (
    <>
      <div
        className={`flex items-center gap-2 ${recolhido ? "justify-center" : "justify-between"}`}
      >
        <LogoManuFlow tamanho={recolhido ? 34 : 32} semNome={recolhido} className="text-barra-texto" />
        {onRecolher && (
          <button
            type="button"
            onClick={onRecolher}
            aria-label={recolhido ? "Expandir menu" : "Recolher menu"}
            className="hidden h-7 w-7 shrink-0 items-center justify-center rounded-md text-barra-fraca transition-colors hover:bg-barra-hover hover:text-barra-texto md:flex"
          >
            <ChevronLeft
              size={16}
              className={`transition-transform ${recolhido ? "rotate-180" : ""}`}
            />
          </button>
        )}
      </div>

      {/* Era uma assinatura em Playfair itálico, a única serifada da plataforma
          inteira e a única razão para carregar aquela fonte. Vira uma linha de
          apoio: diz a mesma coisa e não pede holofote na barra de trabalho. */}
      {!recolhido && (
        <p className="mt-2 text-[11px] tracking-[0.01em] text-barra-fraca">
          Inteligência eleitoral
        </p>
      )}

      <div
        className={`mt-5 flex items-center gap-2.5 rounded-lg border border-barra-traco bg-barra-hover ${
          recolhido ? "justify-center px-0 py-2.5" : "px-3 py-2.5"
        }`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-tema text-[11.5px] font-bold text-white">
          {iniciais(nome)}
        </span>
        {!recolhido && (
          <span className="min-w-0">
            <span className="block truncate text-[12.5px] font-semibold text-barra-texto">
              {nome}
            </span>
            <span className="block truncate text-[10.5px] text-barra-fraca">
              {CARGO[papel ?? ""] ?? "Usuário"}
            </span>
          </span>
        )}
      </div>

      <nav className="mt-5 flex flex-1 flex-col gap-5 overflow-y-auto">
        {visiveis.map((grupo) => (
          <div key={grupo.titulo} className="flex flex-col gap-0.5">
            {!recolhido && (
              <span className="mb-1 px-2 text-[9.5px] font-bold uppercase tracking-[0.16em] text-barra-fraca">
                {grupo.titulo}
              </span>
            )}
            {grupo.itens.map((item) => {
              const ativo = ativoAgora === item.href;
              const indoPara = indo === item.href;
              const Icone = item.icone;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={recolhido ? item.label : undefined}
                  // Busca a página inteira antes do clique, não só o esqueleto.
                  // O padrão do Next traz apenas o esqueleto em tela que depende
                  // de sessão — que é justamente o branco que aparecia antes.
                  prefetch
                  // E de novo ao passar o mouse: aí o conteúdo já chegou quando
                  // o dedo desce, e a tela troca sem espera.
                  onMouseEnter={() => router.prefetch(item.href)}
                  onFocus={() => router.prefetch(item.href)}
                  onTouchStart={() => router.prefetch(item.href)}
                  onClick={() => {
                    setIndo(item.href);
                    onNav?.();
                  }}
                  className={`flex items-center gap-2.5 rounded-xl py-2.5 text-[13.5px] transition-colors ${
                    recolhido ? "justify-center px-0" : "px-2.5"
                  } ${
                    ativo || indoPara
                      ? "bg-barra-ativo font-semibold text-barra-ativo-texto"
                      : "font-medium text-barra-suave hover:bg-barra-hover hover:text-barra-texto"
                  }`}
                >
                  <Icone
                    size={16}
                    className="shrink-0"
                    strokeWidth={ativo || indoPara ? 2.4 : 1.9}
                  />
                  {!recolhido && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="mt-4 border-t border-barra-traco pt-3">
        <SeletorTema recolhido={recolhido} />
        <div className="mt-2">
          {!recolhido && userEmail && (
            <p className="mb-1.5 truncate px-2 text-[10.5px] text-barra-fraca">
              {userEmail}
            </p>
          )}
          <LogoutButton />
        </div>
      </div>
    </>
  );
}

export function AppSidebar({
  userEmail,
  papel,
}: {
  userEmail?: string;
  papel?: string;
}) {
  const pathname = usePathname();
  const [aberto, setAberto] = useState(false);
  const [recolhido, setRecolhido] = useState(false);
  const nome = (userEmail || "").split("@")[0];

  useEffect(() => {
    try {
      setRecolhido(localStorage.getItem(CHAVE_RECOLHIDO) === "1");
    } catch {
      /* sem armazenamento: começa expandido */
    }
  }, []);

  function alternarRecolhido() {
    setRecolhido((v) => {
      const novo = !v;
      try {
        localStorage.setItem(CHAVE_RECOLHIDO, novo ? "1" : "0");
      } catch {}
      return novo;
    });
  }

  return (
    <>
      {/* Barra superior (só no celular) */}
      <div className="fixed inset-x-0 top-0 z-40 flex h-14 items-center justify-between border-b border-barra-traco bg-barra px-4 md:hidden barra-app">
        <LogoManuFlow tamanho={28} className="text-barra-texto" />
        <button
          onClick={() => setAberto(true)}
          className="text-barra-texto"
          aria-label="Abrir menu"
        >
          <Menu size={24} />
        </button>
      </div>

      {/* Gaveta (só no celular, quando aberta) */}
      {aberto && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div
            className="absolute inset-0 bg-black/50"
            onClick={() => setAberto(false)}
          />
          <aside className="absolute left-0 top-0 barra-app flex h-full w-64 flex-col bg-barra px-4 py-5 text-barra-texto">
            <button
              onClick={() => setAberto(false)}
              className="mb-2 self-end text-barra-suave hover:text-barra-texto"
              aria-label="Fechar menu"
            >
              <X size={22} />
            </button>
            <Conteudo
              pathname={pathname}
              nome={nome}
              userEmail={userEmail}
              papel={papel}
              recolhido={false}
              onNav={() => setAberto(false)}
            />
          </aside>
        </div>
      )}

      {/* Barra fixa (computador) */}
      <aside
        className={`sticky top-0 hidden h-dvh shrink-0 flex-col barra-app border-r border-barra-traco bg-barra px-3.5 py-5 text-barra-texto transition-[width] duration-200 md:flex ${
          recolhido ? "w-[76px]" : "w-64"
        }`}
      >
        <Conteudo
          pathname={pathname}
          nome={nome}
          userEmail={userEmail}
          papel={papel}
          recolhido={recolhido}
          onRecolher={alternarRecolhido}
        />
      </aside>
    </>
  );
}
