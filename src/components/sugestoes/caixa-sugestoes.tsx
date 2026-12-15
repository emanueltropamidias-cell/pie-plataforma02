"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, Database, Lightbulb, MessageSquareReply, Search, XCircle, type LucideIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export type Sugestao = {
  id: number;
  user_id: string;
  tipo: "ideia" | "problema" | "dado";
  texto: string;
  tela: string | null;
  situacao: "recebida" | "analise" | "feita" | "recusada";
  resposta: string | null;
  criada_em: string;
  atualizada_em: string;
};

// As palavras do banco (check da 0067) e como a tela as diz.
const TIPOS: { v: Sugestao["tipo"]; rotulo: string; ajuda: string; icone: LucideIcon }[] = [
  { v: "ideia", rotulo: "Ideia", ajuda: "Algo que deixaria o ManuFlow melhor", icone: Lightbulb },
  { v: "problema", rotulo: "Problema", ajuda: "Algo que não funcionou como deveria", icone: AlertTriangle },
  { v: "dado", rotulo: "Dado errado", ajuda: "Número, nome ou foto que não bate", icone: Database },
];

const SITUACOES: Record<Sugestao["situacao"], { rotulo: string; cor: string; icone: LucideIcon }> = {
  recebida: { rotulo: "Recebida", cor: "bg-tinta-100 text-tinta-700", icone: Clock },
  analise: { rotulo: "Em análise", cor: "bg-amber-100 text-amber-800", icone: Search },
  feita: { rotulo: "Feita", cor: "bg-emerald-100 text-emerald-800", icone: CheckCircle2 },
  recusada: { rotulo: "Não vamos fazer", cor: "bg-red-50 text-red-700", icone: XCircle },
};

const MAX = 2000;

function quando(iso: string) {
  return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" });
}

export function CaixaSugestoes({
  sugestoes,
  admin,
  meuId,
  autores,
  semTabela,
  telaInicial,
}: {
  sugestoes: Sugestao[];
  admin: boolean;
  meuId: string;
  autores: Record<string, string>;
  semTabela: boolean;
  telaInicial: string;
}) {
  const router = useRouter();
  const [tipo, setTipo] = useState<Sugestao["tipo"]>("ideia");
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro"; texto: string } | null>(null);
  const [filtro, setFiltro] = useState<"abertas" | "todas">("abertas");

  const lista = useMemo(
    () => (admin && filtro === "abertas" ? sugestoes.filter((s) => s.situacao === "recebida" || s.situacao === "analise") : sugestoes),
    [admin, filtro, sugestoes],
  );
  const abertas = sugestoes.filter((s) => s.situacao === "recebida" || s.situacao === "analise").length;

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    setAviso(null);
    const limpo = texto.trim();
    if (limpo.length < 5) return setAviso({ tipo: "erro", texto: "Escreva um pouco mais para a gente entender." });
    setEnviando(true);
    const { error } = await createClient()
      .from("sugestoes")
      .insert({ user_id: meuId, tipo, texto: limpo, tela: telaInicial || null });
    setEnviando(false);
    if (error)
      return setAviso({
        tipo: "erro",
        texto: error.message.includes("10 sugestões") ? error.message : "Não consegui enviar agora. Tente de novo em instantes.",
      });
    setTexto("");
    setAviso({ tipo: "ok", texto: "Recebido, obrigado! Você acompanha a resposta logo abaixo." });
    router.refresh();
  }

  if (semTabela)
    return (
      <div className="rounded-xl border border-dashed border-tinta-300 bg-white/70 p-6 text-[13.5px] text-tinta-600">
        A caixa de sugestões está quase pronta e abre em breve.
      </div>
    );

  return (
    <div className="space-y-6">
      {!admin && (
        <form onSubmit={enviar} className="min-w-0 rounded-xl border border-tinta-200 bg-white p-5 shadow-[0_1px_2px_rgba(22,32,46,0.04)]">
          <fieldset>
            <legend className="text-[13.5px] font-bold text-tinta-800">O que você quer contar?</legend>
            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {TIPOS.map((t) => {
                const ativo = tipo === t.v;
                const Icone = t.icone;
                return (
                  <label
                    key={t.v}
                    className={`flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors ${
                      ativo ? "border-tema bg-tema/5 ring-1 ring-tema" : "border-tinta-200 hover:border-tinta-300"
                    }`}
                  >
                    <input type="radio" name="tipo" value={t.v} checked={ativo} onChange={() => setTipo(t.v)} className="sr-only" />
                    <Icone size={16} className={`mt-0.5 shrink-0 ${ativo ? "text-tema" : "text-tinta-500"}`} />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-semibold text-tinta-900">{t.rotulo}</span>
                      <span className="block text-[11.5px] leading-snug text-tinta-500">{t.ajuda}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <div className="mt-4 flex flex-col gap-2">
            <Label htmlFor="sug-texto">Conte com detalhes</Label>
            <textarea
              id="sug-texto"
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, MAX))}
              rows={5}
              placeholder={
                tipo === "dado"
                  ? "Ex.: Em Dados eleitorais, Feira de Santana 2024, o vereador X aparece com 1.200 votos, mas no TSE são 1.350."
                  : tipo === "problema"
                    ? "O que você fez, o que esperava e o que aconteceu."
                    : "O que você gostaria de ver no ManuFlow?"
              }
              className="w-full resize-y rounded-lg border border-tinta-200 bg-white px-3 py-2 text-[14px] leading-relaxed text-tinta-900 outline-none placeholder:text-tinta-400 focus:border-tema focus:ring-2 focus:ring-tema/20"
            />
            <div className="flex items-center justify-between text-[11.5px] text-tinta-400">
              <span>{telaInicial ? `Enviando a partir de: ${telaInicial}` : "Não coloque senha nem dado pessoal de outras pessoas."}</span>
              <span className="tabular-nums">
                {texto.length}/{MAX}
              </span>
            </div>
          </div>

          {aviso && (
            <p role="status" className={`mt-3 text-sm ${aviso.tipo === "erro" ? "text-red-600" : "text-emerald-700"}`}>
              {aviso.texto}
            </p>
          )}
          <div className="mt-4">
            <Button type="submit" disabled={enviando || texto.trim().length < 5}>
              {enviando ? "Enviando..." : "Enviar sugestão"}
            </Button>
          </div>
        </form>
      )}

      <section className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-[13.5px] font-bold text-tinta-800">
            {admin ? `Recebidas · ${abertas} em aberto` : "Minhas sugestões"}
          </h2>
          {admin && (
            <div className="flex rounded-lg border border-tinta-200 bg-white p-0.5 text-[12px] font-semibold">
              {(["abertas", "todas"] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFiltro(f)}
                  className={`rounded-md px-3 py-1 ${filtro === f ? "bg-tinta-900 text-white" : "text-tinta-600 hover:text-tinta-900"}`}
                >
                  {f === "abertas" ? "Em aberto" : "Todas"}
                </button>
              ))}
            </div>
          )}
        </div>

        {lista.length === 0 ? (
          <p className="rounded-xl border border-dashed border-tinta-200 bg-white/60 px-5 py-8 text-center text-[13px] text-tinta-500">
            {admin ? "Nada em aberto. Caixa limpa." : "Você ainda não mandou nenhuma sugestão."}
          </p>
        ) : (
          <ul className="space-y-3">
            {lista.map((s) => (
              <ItemSugestao key={s.id} s={s} admin={admin} autor={autores[s.user_id]} />
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function ItemSugestao({ s, admin, autor }: { s: Sugestao; admin: boolean; autor?: string }) {
  const router = useRouter();
  const tipo = TIPOS.find((t) => t.v === s.tipo)!;
  const sit = SITUACOES[s.situacao];
  const IconeTipo = tipo.icone;
  const IconeSit = sit.icone;
  const [situacao, setSituacao] = useState(s.situacao);
  const [resposta, setResposta] = useState(s.resposta ?? "");
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const mudou = situacao !== s.situacao || resposta.trim() !== (s.resposta ?? "").trim();

  async function salvar() {
    setSalvando(true);
    setErro(null);
    const { error } = await createClient()
      .from("sugestoes")
      .update({ situacao, resposta: resposta.trim() || null })
      .eq("id", s.id);
    setSalvando(false);
    if (error) return setErro("Não consegui salvar.");
    router.refresh();
  }

  return (
    <li className="min-w-0 rounded-xl border border-tinta-200 bg-white p-4 shadow-[0_1px_2px_rgba(22,32,46,0.04)]">
      <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
        <span className="inline-flex items-center gap-1 rounded-full bg-tinta-50 px-2 py-0.5 font-semibold text-tinta-700">
          <IconeTipo size={12} /> {tipo.rotulo}
        </span>
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ${sit.cor}`}>
          <IconeSit size={12} /> {sit.rotulo}
        </span>
        <span className="text-tinta-400">{quando(s.criada_em)}</span>
        {admin && autor && <span className="truncate text-tinta-500">· {autor}</span>}
        {s.tela && <span className="truncate text-tinta-400">· {s.tela}</span>}
      </div>
      <p className="mt-2.5 whitespace-pre-wrap break-words text-[14px] leading-relaxed text-tinta-900">{s.texto}</p>

      {!admin && s.resposta && (
        <div className="mt-3 flex gap-2 rounded-lg bg-tema/5 p-3 text-[13px] leading-relaxed text-tinta-800">
          <MessageSquareReply size={15} className="mt-0.5 shrink-0 text-tema" />
          <p className="whitespace-pre-wrap break-words">
            <b className="text-tinta-900">Resposta do ManuFlow: </b>
            {s.resposta}
          </p>
        </div>
      )}

      {admin && (
        <div className="mt-3 space-y-2 border-t border-tinta-100 pt-3">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(SITUACOES) as Sugestao["situacao"][]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setSituacao(k)}
                className={`rounded-full border px-2.5 py-1 text-[11.5px] font-semibold ${
                  situacao === k ? "border-tinta-900 bg-tinta-900 text-white" : "border-tinta-200 text-tinta-600 hover:border-tinta-300"
                }`}
              >
                {SITUACOES[k].rotulo}
              </button>
            ))}
          </div>
          <textarea
            value={resposta}
            onChange={(e) => setResposta(e.target.value.slice(0, MAX))}
            rows={2}
            placeholder="Resposta para quem mandou (opcional)"
            className="w-full resize-y rounded-lg border border-tinta-200 px-3 py-2 text-[13px] outline-none focus:border-tema focus:ring-2 focus:ring-tema/20"
          />
          <div className="flex items-center gap-3">
            <Button type="button" size="sm" onClick={salvar} disabled={!mudou || salvando}>
              {salvando ? "Salvando..." : "Salvar"}
            </Button>
            {erro && <span className="text-[12px] text-red-600">{erro}</span>}
          </div>
        </div>
      )}
    </li>
  );
}
