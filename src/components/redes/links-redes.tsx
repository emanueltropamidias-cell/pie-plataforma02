import { CircleAlert, Globe, MessageCircle, Music2 } from "lucide-react";
import { NOME_REDE, type LinkRede, type Rede } from "@/lib/redes/links";

// As redes de um político como botões: o ícone da rede, o @ e o link direto.
// Os ícones são desenhados aqui (a biblioteca de ícones não traz marcas),
// nas cores de cada rede, para a pessoa reconhecer de relance.

function Icone({ rede, tamanho = 22 }: { rede: Rede; tamanho?: number }) {
  const caixa = { width: tamanho, height: tamanho };
  const letra = (bg: string, t: string, cor = "#fff", peso = 800) => (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-md"
      style={{ ...caixa, background: bg, color: cor, fontWeight: peso, fontSize: tamanho * 0.55, lineHeight: 1 }}
      aria-hidden
    >
      {t}
    </span>
  );
  switch (rede) {
    case "instagram":
      return (
        <svg viewBox="0 0 24 24" style={caixa} aria-hidden className="shrink-0">
          <defs>
            <linearGradient id="ig" x1="0" y1="1" x2="1" y2="0">
              <stop offset="0" stopColor="#feda75" />
              <stop offset="0.35" stopColor="#fa7e1e" />
              <stop offset="0.65" stopColor="#d62976" />
              <stop offset="1" stopColor="#4f5bd5" />
            </linearGradient>
          </defs>
          <rect width="24" height="24" rx="6" fill="url(#ig)" />
          <rect x="5.5" y="5.5" width="13" height="13" rx="4" fill="none" stroke="#fff" strokeWidth="1.8" />
          <circle cx="12" cy="12" r="3.1" fill="none" stroke="#fff" strokeWidth="1.8" />
          <circle cx="16.1" cy="7.9" r="1" fill="#fff" />
        </svg>
      );
    case "youtube":
      return (
        <svg viewBox="0 0 24 24" style={caixa} aria-hidden className="shrink-0">
          <rect width="24" height="24" rx="6" fill="#ff0000" />
          <path d="M10 8.2v7.6l6.2-3.8z" fill="#fff" />
        </svg>
      );
    case "facebook":
      return letra("#1877f2", "f", "#fff", 900);
    case "x":
      return letra("#000", "𝕏");
    case "threads":
      return letra("#000", "@");
    case "linkedin":
      return letra("#0a66c2", "in");
    case "kwai":
      return letra("#ff7a00", "K");
    case "tiktok":
      return (
        <span className="inline-flex shrink-0 items-center justify-center rounded-md bg-black text-white" style={caixa} aria-hidden>
          <Music2 size={tamanho * 0.6} strokeWidth={2.6} />
        </span>
      );
    case "whatsapp":
      return (
        <span className="inline-flex shrink-0 items-center justify-center rounded-md bg-[#25d366] text-white" style={caixa} aria-hidden>
          <MessageCircle size={tamanho * 0.62} strokeWidth={2.4} />
        </span>
      );
    default:
      return (
        <span className="inline-flex shrink-0 items-center justify-center rounded-md bg-tinta-700 text-white" style={caixa} aria-hidden>
          <Globe size={tamanho * 0.62} strokeWidth={2.2} />
        </span>
      );
  }
}

/** O texto do botão: o @ quando existe; senão, o nome da rede. */
function rotulo(l: LinkRede) {
  if (l.rede === "site") return l.usuario ?? "Site";
  if (l.usuario && l.rede !== "linkedin") return `@${l.usuario}`;
  return NOME_REDE[l.rede];
}

export function LinksRedes({ links, compacto = false }: { links: LinkRede[]; compacto?: boolean }) {
  if (!links.length) return null;
  const incertos = links.some((l) => l.incerto);
  return (
    <div>
      <ul className={`flex flex-wrap ${compacto ? "gap-1.5" : "gap-2"}`}>
        {links.map((l) => (
          <li key={l.url} className="min-w-0 max-w-full">
            <a
              href={l.url}
              target="_blank"
              rel="noopener noreferrer nofollow"
              title={`${NOME_REDE[l.rede]}: ${l.url}`}
              className={`flex min-w-0 items-center gap-2 rounded-xl border border-tinta-200 bg-white font-semibold text-tinta-800 transition hover:border-tinta-400 hover:bg-tinta-50 ${
                compacto ? "px-2 py-1 text-[12px]" : "px-2.5 py-1.5 text-[13px]"
              }`}
            >
              <Icone rede={l.rede} tamanho={compacto ? 18 : 22} />
              <span className="min-w-0 truncate">{rotulo(l)}</span>
              {l.incerto && <CircleAlert size={13} className="shrink-0 text-amber-600" aria-label="pode não abrir" />}
            </a>
          </li>
        ))}
      </ul>
      {incertos && !compacto && (
        <p className="mt-2 flex items-start gap-1.5 text-[11.5px] leading-snug text-tinta-500">
          <CircleAlert size={13} className="mt-px shrink-0 text-amber-600" />
          Endereço marcado pode não abrir: o TSE publicou em letras maiúsculas e esse tipo de link diferencia maiúscula de minúscula, ou
          veio só o @, sem dizer a rede.
        </p>
      )}
    </div>
  );
}

export { Icone as IconeRede };
