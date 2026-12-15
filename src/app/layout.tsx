import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";
import { SITE } from "@/lib/site";

// UMA FONTE SÓ: INTER TIGHT (identidade aprovada em 10/12/2026).
//
// Grotesca fechada, a mesma família no corpo e nos títulos: o contraste vem do
// peso (400 a 800), não de trocar de letra. Mantém os dígitos de largura fixa
// que as colunas de votos precisam. Substituiu Inter + Sora.
const interTight = Inter_Tight({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: SITE.nome,
  description: SITE.descricao,
  openGraph: {
    title: SITE.nome,
    description: SITE.descricao,
    images: [SITE.capa],
    type: "website",
  },
  // ── O TRADUTOR DO CHROME NÃO ENTRA ─────────────────────────────────────────
  //
  // Em 15/09 a central apareceu como "Central de ouro", "Acompanhante",
  // "Material da temporada" e um "Ts" no lugar do nome. O código estava certo:
  // alguém aceitou a tradução automática uma vez, e o Chrome passou a "traduzir"
  // português para português em toda visita — o `lang="pt-BR"` sozinho não
  // impede quem já disse "sempre traduzir".
  //
  // A plataforma é só em português. Tradução aqui não ajuda ninguém e estraga
  // a leitura de rótulo. `notranslate` na meta e `translate="no"` no <html> são as duas
  // formas que o Google Tradutor respeita; vão as duas.
  other: { google: "notranslate" },
};

// Cor das barras do navegador no celular (topo/rodapé) = navy da marca,
// pra não ficar aquela faixa branca nas safe areas.
export const viewport: Viewport = {
  themeColor: "#e4e1da",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="pt-BR"
      translate="no"
      suppressHydrationWarning
      className={`${interTight.variable} h-full antialiased`}
    >
      <head>
        {/* Aplica o tema guardado ANTES da primeira pintura. Sem isso a tela
            aparece no padrão e pisca para a escolha da pessoa. */}
        <script
          dangerouslySetInnerHTML={{
            // Claro (papel e petróleo) é o padrão; "escuro" só se a pessoa escolheu.
            // Chaves novas (mf_*): quem tinha o azul e o escuro antigos guardados
            // recomeça na identidade nova.
            __html: `try{var d=document.documentElement;var m=localStorage.getItem('mf_tema_modo');d.setAttribute('data-tema','claro');d.setAttribute('data-menu',m==='escuro'?'grafite':m==='preto'?'preto':'claro');var c=localStorage.getItem('mf_tema_cor');if(c)d.style.setProperty('--tema',c)}catch(e){document.documentElement.setAttribute('data-tema','claro');document.documentElement.setAttribute('data-menu','claro')}`,
          }}
        />
      </head>
      <body suppressHydrationWarning className="flex min-h-full flex-col bg-background font-sans">
        {children}
        {/* Contagem de visitas da Vercel (desde 15/12/2026, para medir o tráfego
            pago). Não usa cookie nem guarda dado pessoal: dispensa aviso de LGPD.
            Só conta depois de ligada no painel: Projeto › Analytics › Enable. */}
        <Analytics />
      </body>
    </html>
  );
}
