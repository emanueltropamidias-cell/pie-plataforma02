// Endereços de rede social como o TSE publica (rede_social_candidato) →
// link limpo, com a rede e o @ de cada um.
//
// O que vem no arquivo, medido em 15/12/2026 (SP 2026, 8.769 endereços):
//   · boa parte em CAIXA ALTA ("HTTPS://WWW.INSTAGRAM.COM/FULANO/"), parte não;
//   · lixo de rastreio (?igsh=…, ?utm_…, ?s=21), "m." e "web." no domínio;
//   · texto em volta ("TIKTOK - - HTTPS://…", "FACEBOOK - FULANO");
//   · sites próprios, linktree, wa.me, blogs.
// Instagram, TikTok, X, Threads e @ do YouTube não ligam para maiúscula: baixar
// para minúscula não quebra nada. Link de compartilhamento do Facebook
// (/share/…), canal do YouTube por código (/channel/UC…) e site próprio ligam:
// se vieram em CAIXA ALTA, a caixa original se perdeu no TSE e o link pode não
// abrir. Esses voltam com `incerto`, para a tela avisar.

export type Rede = "instagram" | "facebook" | "tiktok" | "youtube" | "x" | "threads" | "linkedin" | "kwai" | "whatsapp" | "site";

export type LinkRede = { rede: Rede; url: string; usuario: string | null; incerto: boolean };

export const NOME_REDE: Record<Rede, string> = {
  instagram: "Instagram",
  facebook: "Facebook",
  tiktok: "TikTok",
  youtube: "YouTube",
  x: "X (Twitter)",
  threads: "Threads",
  linkedin: "LinkedIn",
  kwai: "Kwai",
  whatsapp: "WhatsApp",
  site: "Site",
};

/** Ordem de exibição: as redes de maior alcance primeiro. */
export const ORDEM_REDES: Rede[] = ["instagram", "facebook", "tiktok", "youtube", "x", "threads", "kwai", "linkedin", "whatsapp", "site"];

const caixaAlta = (s: string) => s === s.toUpperCase() && /[A-Z]/.test(s);

/** O primeiro pedaço que parece endereço, ou null. */
function extrairEndereco(bruto: string) {
  const t = bruto.trim().replace(/\s+/g, " ");
  const m = /(https?:\/\/[^\s]+)|((?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)+\/[^\s]*)|((?:www\.)?[a-z0-9-]+\.(?:com|com\.br|br|net|org|app|me|ee|site|blog)\b[^\s]*)/i.exec(t);
  if (m) return m[0];
  return null;
}

function rede(host: string): Rede | null {
  const h = host.replace(/^(www|m|web|mobile|pt-br|pt)\./, "");
  if (/^instagram\.com(\.br)?$|^instagr\.am$/.test(h)) return "instagram";
  if (/^(facebook\.com|fb\.com|fb\.me|facebook\.com\.br)$/.test(h)) return "facebook";
  if (/^(tiktok\.com|vm\.tiktok\.com)$/.test(h)) return "tiktok";
  if (/^(youtube\.com|youtu\.be)$/.test(h)) return "youtube";
  if (/^(x\.com|twitter\.com)$/.test(h)) return "x";
  if (/^threads\.(net|com)$/.test(h)) return "threads";
  if (/^linkedin\.com$/.test(h)) return "linkedin";
  if (/^(kwai\.com|kw\.ai|k\.kwai\.com)$/.test(h)) return "kwai";
  if (/^(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com)$/.test(h)) return "whatsapp";
  return null;
}

// Como as pessoas escrevem o nome da rede no formulário.
const PELO_NOME: [RegExp, Rede][] = [
  [/^(instagram|instagran|intagran|insta|ig)$/, "instagram"],
  [/^(facebook|face|fb)$/, "facebook"],
  [/^(tiktok|tik tok|tik-tok)$/, "tiktok"],
  [/^(youtube|yt)$/, "youtube"],
  [/^(twitter|x)$/, "x"],
  [/^threads$/, "threads"],
  [/^kwai$/, "kwai"],
];
const redePeloNome = (t: string) => PELO_NOME.find(([re]) => re.test(t.toLowerCase().trim()))?.[1] ?? null;
// O @ de verdade: só letra sem acento, número, ponto e sublinhado.
const USUARIO = "@?([A-Za-z0-9._]{2,40})";

/**
 * Sem endereço: "INSTAGRAM: @FULANO", "TIK TOK: @FULANO", "FULANO - FACEBOOK" ou
 * só "@FULANO". O @ solto quase sempre é Instagram (a rede que o formulário
 * pede primeiro), mas pode não ser: volta `incerto`.
 */
function semEndereco(bruto: string): LinkRede | null {
  const t = bruto.trim().replace(/\s+/g, " ").replace(/\.$/, "");
  let m = new RegExp(`^([A-Za-z -]{1,10}?)\\s*[:\\-–/.]+\\s*${USUARIO}$`).exec(t);
  if (m && redePeloNome(m[1])) return montar(redePeloNome(m[1])!, m[2].toLowerCase(), false);
  m = new RegExp(`^${USUARIO}\\s*[:\\-–/.]+\\s*([A-Za-z -]{1,10})$`).exec(t);
  if (m && redePeloNome(m[2])) return montar(redePeloNome(m[2])!, m[1].toLowerCase(), false);
  m = new RegExp(`^(instagram|instagran|insta|facebook|tik ?tok|youtube|twitter|threads|kwai)\\s+${USUARIO}$`, "i").exec(t);
  if (m && redePeloNome(m[1])) return montar(redePeloNome(m[1])!, m[2].toLowerCase(), false);
  m = /^@([A-Za-z0-9._]{2,30})$/.exec(t);
  if (m) return { ...montar("instagram", m[1].toLowerCase(), false), incerto: true };
  return null;
}

function montar(r: Rede, usuario: string, incerto: boolean, urlOriginal?: string): LinkRede {
  const base: Partial<Record<Rede, string>> = {
    instagram: `https://www.instagram.com/${usuario}/`,
    facebook: `https://www.facebook.com/${usuario}`,
    tiktok: `https://www.tiktok.com/@${usuario}`,
    youtube: `https://www.youtube.com/@${usuario}`,
    x: `https://x.com/${usuario}`,
    threads: `https://www.threads.net/@${usuario}`,
    kwai: `https://www.kwai.com/@${usuario}`,
  };
  return { rede: r, url: base[r] ?? urlOriginal ?? "", usuario, incerto };
}

// Caminhos que não são perfil: o primeiro pedaço do caminho não é o @.
const NAO_E_USUARIO = /^(p|reel|reels|stories|explore|share|sharer|watch|channel|c|user|in|company|profile\.php|pages|groups|people|hashtag|intent|i|s|tv|shorts|v|video)$/i;

const decodificar = (p: string) => {
  try {
    return decodeURIComponent(p);
  } catch {
    return p;
  }
};

export function lerLink(bruto: string): LinkRede | null {
  if (!bruto?.trim()) return null;
  // "HTTPS://HTTPS//WWW…": o esquema escrito duas vezes.
  const end = extrairEndereco(bruto.replace(/^(https?:\/\/)+https?\/{0,2}:?\/*/i, "https://").replace(/\bwww,/i, "www."));
  if (!end) return semEndereco(bruto);
  const alta = caixaAlta(end);
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(end) ? end : `https://${end}`);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^www\.(wa\.me)$/, "$1");
  // Sem domínio de verdade ("https://joellima86") ou o recado do próprio TSE
  // no lugar do endereço ("URL informada em petição excede o limite…").
  if (!/\.[a-z]{2,}$/.test(host) || /url_informada|^xn--/.test(host)) return null;
  const r = rede(host);
  const partes = u.pathname.split("/").filter(Boolean).map(decodificar);
  const primeiro = partes[0] ?? "";
  const limpo = (s: string) => s.replace(/^@/, "").toLowerCase();

  // Kwai: k.kwai.com/u/@fulano/…
  if (r === "kwai" && /^u$/i.test(primeiro) && partes[1]) return montar(r, limpo(partes[1]), false);
  if (r === "instagram" || r === "tiktok" || r === "x" || r === "threads" || r === "kwai") {
    if (!primeiro) return null; // "instagram.com/" sozinho: não diz quem é
    if (NAO_E_USUARIO.test(primeiro.replace(/^@/, ""))) return { rede: r, url: u.href.replace(/^http:/, "https:"), usuario: null, incerto: alta };
    return montar(r, limpo(primeiro), false);
  }
  if (r === "youtube") {
    if (primeiro.startsWith("@")) return montar(r, limpo(primeiro), false);
    if (/^(c|user)$/i.test(primeiro) && partes[1]) return { rede: r, url: `https://www.youtube.com/${primeiro.toLowerCase()}/${partes[1]}`, usuario: partes[1].toLowerCase(), incerto: false };
    return { rede: r, url: `https://www.youtube.com${u.pathname}${u.search}`, usuario: null, incerto: alta };
  }
  if (r === "facebook") {
    if (/^profile\.php$/i.test(primeiro)) {
      const id = u.searchParams.get("id") ?? u.searchParams.get("ID");
      return id ? { rede: r, url: `https://www.facebook.com/profile.php?id=${id}`, usuario: null, incerto: false } : null;
    }
    if (!primeiro || NAO_E_USUARIO.test(primeiro)) return { rede: r, url: `https://www.facebook.com${u.pathname}`, usuario: null, incerto: alta };
    return montar(r, limpo(primeiro), false);
  }
  if (r === "linkedin") {
    const caminho = u.pathname.toLowerCase().replace(/\/$/, "");
    return { rede: r, url: `https://www.linkedin.com${caminho}`, usuario: partes[1]?.toLowerCase() ?? null, incerto: false };
  }
  if (r === "whatsapp") {
    // wa.me/<número>: só os dígitos ("+55…", "%20", "www." somem). Número
    // impossível (letra no meio, curto demais) não vira link.
    if (host === "wa.me" && primeiro && !/^(message|qr|c)$/i.test(primeiro)) {
      const num = primeiro.replace(/[\s+%20-]/g, "").replace(/^%20/, "");
      return /^\d{10,13}$/.test(num) ? { rede: r, url: `https://wa.me/${num}`, usuario: null, incerto: false } : null;
    }
    const tel = u.searchParams.get("phone");
    if (tel) return /^\d{10,13}$/.test(tel) ? { rede: r, url: `https://wa.me/${tel}`, usuario: null, incerto: false } : null;
    return { rede: r, url: (alta ? u.href.toLowerCase() : u.href).replace(/^http:/, "https:"), usuario: null, incerto: alta };
  }
  // Site próprio, linktree, blog: o domínio não liga para caixa, o caminho pode ligar.
  const caminho = u.pathname === "/" ? "" : u.pathname;
  return {
    rede: "site",
    url: `https://${host}${alta ? caminho.toLowerCase() : caminho}`,
    usuario: host.replace(/^www\./, ""),
    incerto: alta && caminho.length > 1,
  };
}

/** Todos os endereços de um candidato, limpos, sem repetir, na ordem das redes. */
export function lerLinks(brutos: string[]): LinkRede[] {
  const vistos = new Map<string, number>();
  const saida: LinkRede[] = [];
  for (const b of brutos) {
    let l: LinkRede | null = null;
    try {
      l = lerLink(b);
    } catch {
      continue;
    }
    if (!l || !l.url) continue;
    const k = l.url.toLowerCase().replace(/\/$/, "");
    // O mesmo perfil duas vezes ("@fulano" e o link): fica o que não é palpite.
    const ja = vistos.get(k);
    if (ja !== undefined) {
      if (saida[ja].incerto && !l.incerto) saida[ja] = l;
      continue;
    }
    vistos.set(k, saida.length);
    saida.push(l);
  }
  return saida.sort((a, b) => ORDEM_REDES.indexOf(a.rede) - ORDEM_REDES.indexOf(b.rede));
}
