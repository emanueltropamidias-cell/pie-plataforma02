import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { candidatoPorId, fichaDe, redesDe } from "@/lib/eleicao-arquivos";
import { resultadoDe } from "@/lib/eleicao";
import { cargoNoGenero, noEstado } from "@/lib/historia-candidato";

// A imagem que aparece quando alguém manda o link de um candidato no WhatsApp,
// no Instagram ou no X: nome, cargo, resultado, votos e o @ principal.
//
// Sem a foto de urna: o servidor do TSE recusa acesso que não venha de um
// navegador (ver fotoNoTse em eleicao-arquivos.ts), e esta imagem é gerada no
// servidor. No lugar, as iniciais.

export const alt = "Candidato no ManuFlow: votos, trajetória e redes sociais";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Desenhar a imagem é a parte mais cara da página: guardada por uma semana, e
// os robôs de busca não a pedem (ver robots.ts).
export const dynamic = "force-static";
export const revalidate = 604800;

const PETROLEO = "#004243";
const LIMA = "#c8f169";

const fmt = (n: number) => n.toLocaleString("pt-BR");
const iniciais = (nome: string) =>
  nome
    .split(/\s+/)
    .filter((p) => p.length > 2)
    .slice(0, 2)
    .map((p) => p[0])
    .join("") || nome.slice(0, 2);

export default async function Imagem({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const [c, ficha, redes, fonte500, fonte800] = await Promise.all([
    Number.isFinite(id) ? candidatoPorId(id) : null,
    Number.isFinite(id) ? fichaDe(id) : null,
    Number.isFinite(id) ? redesDe(id) : null,
    readFile(join(process.cwd(), "assets/fontes/InterTight-500.ttf")),
    readFile(join(process.cwd(), "assets/fontes/InterTight-800.ttf")),
  ]);
  const fontes = [
    { name: "Inter Tight", data: fonte500, weight: 500 as const, style: "normal" as const },
    { name: "Inter Tight", data: fonte800, weight: 800 as const, style: "normal" as const },
  ];

  const marca = (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <svg width="44" height="44" viewBox="0 0 64 64">
        <path d="M32 61 L15.35 37.8 A20.5 20.5 0 1 1 48.65 37.8 Z" fill={LIMA} />
        <path d="M23.6 32.2 V20.2 L32 28.4 L40.4 20.2 V32.2" fill="none" stroke={PETROLEO} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span style={{ fontSize: 34, fontWeight: 800, color: "white", letterSpacing: -1 }}>ManuFlow</span>
    </div>
  );

  if (!c)
    return new ImageResponse(
      (
        <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: PETROLEO, fontFamily: "Inter Tight" }}>
          {marca}
          <span style={{ marginTop: 40, fontSize: 64, fontWeight: 800, color: "white" }}>Dados eleitorais do Brasil</span>
        </div>
      ),
      { ...size, fonts: fontes },
    );

  const feminino = ficha?.genero === "FEMININO";
  const r = resultadoDe(c.segundo_turno?.situacao ?? c.situacao);
  const eleito = r.tom === "eleito";
  const rotulo = c.segundo_turno ? (eleito ? (feminino ? "Eleita no 2º turno" : "Eleito no 2º turno") : "Perdeu no 2º turno") : feminino ? r.rotulo.replace(/^Eleito/, "Eleita").replace(/^Não eleito/, "Não eleita") : r.rotulo;
  const lugar = c.cargo === "VEREADOR" || c.cargo === "PREFEITO" ? `${c.nm_ue} (${c.uf})` : noEstado(c.uf).replace(/^(no|na|em) /, "");
  const insta = redes?.find((l) => l.rede === "instagram" && l.usuario && !l.incerto) ?? redes?.find((l) => l.usuario && l.rede !== "site" && !l.incerto);
  const nome = c.nome_urna;
  const tamanhoNome = nome.length > 22 ? 64 : nome.length > 15 ? 80 : 96;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: PETROLEO, fontFamily: "Inter Tight", color: "white" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", padding: "64px 72px", flex: 1 }}>
          {marca}
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 28, fontWeight: 500, color: "rgba(255,255,255,0.72)", textTransform: "uppercase", letterSpacing: 3 }}>
              {cargoNoGenero(c.cargo, feminino)} · {lugar} · {c.ano}
            </span>
            <span style={{ fontSize: tamanhoNome, fontWeight: 800, lineHeight: 1.02, letterSpacing: -2, marginTop: 14 }}>{nome}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 18, marginTop: 30 }}>
              <span
                style={{
                  fontSize: 30,
                  fontWeight: 800,
                  padding: "8px 22px",
                  borderRadius: 999,
                  background: eleito ? LIMA : "rgba(255,255,255,0.14)",
                  color: eleito ? PETROLEO : "white",
                }}
              >
                {rotulo}
              </span>
              <span style={{ fontSize: 34, fontWeight: 800 }}>{fmt(c.total_votos)} votos</span>
              <span style={{ fontSize: 30, fontWeight: 500, color: "rgba(255,255,255,0.72)" }}>· {c.partido_sigla}</span>
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <span style={{ fontSize: 30, fontWeight: 800, color: LIMA }}>{insta ? `@${insta.usuario}` : "Quem é, votos e trajetória"}</span>
            <span style={{ fontSize: 24, fontWeight: 500, color: "rgba(255,255,255,0.6)" }}>manuflow.site · dados oficiais do TSE</span>
          </div>
        </div>
        <div style={{ width: 300, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(255,255,255,0.06)" }}>
          <div
            style={{
              width: 200,
              height: 200,
              borderRadius: 999,
              border: `6px solid ${LIMA}`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 84,
              fontWeight: 800,
              color: LIMA,
            }}
          >
            {iniciais(nome)}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: fontes },
  );
}
