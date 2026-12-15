// A marca do produto: o pino de mapa com o "M" e o nome ManuFlow. Símbolo
// escolhido em 20/10/2026; redesenhado em 15/12/2026 (pino geométrico).
//
// Desenhada em código, e não PNG: nítida em qualquer tamanho, e o nome herda
// a cor do texto (`currentColor`), então a mesma peça serve no menu escuro e no
// claro sem duas versões de arquivo.


// Pino geométrico (proposta A, escolhida em 15/12/2026): círculo perfeito com a
// cauda saindo pelas tangentes, M fino e centrado na cabeça, cor chapada.
// FONTE ÚNICA do desenho: `scripts/gerar-marca.mjs` lê estas constantes para
// gerar o ícone da aba (src/app/icon.svg) e os arquivos de public/marca/.
// Mudou aqui, rodar o script; não editar aqueles arquivos à mão.
export const MARCA_COR = "#004243";
export const MARCA_PINO = "M32 61 L15.35 37.8 A20.5 20.5 0 1 1 48.65 37.8 Z";
export const MARCA_M = "M23.6 32.2 V20.2 L32 28.4 L40.4 20.2 V32.2";
export const MARCA_M_TRACO = 3.6;
/** Traço do M no ícone da aba: a 16 px o traço normal some. */
export const MARCA_M_TRACO_ICONE = 4.6;

export function SimboloManuFlow({ tamanho = 32, className }: { tamanho?: number; className?: string }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 64 64" className={className} aria-hidden="true">
      {/* No modo escuro o globals.css troca as cores (--marca-pino / --marca-letra). */}
      <path d={MARCA_PINO} fill={`var(--marca-pino, ${MARCA_COR})`} />
      <path
        d={MARCA_M}
        fill="none"
        stroke="var(--marca-letra, #FFFFFF)"
        strokeWidth={MARCA_M_TRACO}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LogoManuFlow({
  tamanho = 30,
  className = "",
  semNome = false,
}: {
  tamanho?: number;
  className?: string;
  semNome?: boolean;
}) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`} aria-label="ManuFlow" role="img">
      <SimboloManuFlow tamanho={tamanho} />
      {!semNome && (
        <span
          className="font-titulo font-extrabold tracking-[-0.03em]"
          style={{ fontSize: Math.round(tamanho * 0.62) }}
        >
          Manu<span className="font-normal opacity-70">Flow</span>
        </span>
      )}
    </span>
  );
}
