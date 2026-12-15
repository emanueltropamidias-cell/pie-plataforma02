"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { KeyRound, LogOut, ShieldCheck, Trash2, UserRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SENHA_MINIMA } from "@/lib/senha";

type Feedback = { tipo: "ok" | "erro"; texto: string } | null;


function Aviso({ fb }: { fb: NonNullable<Feedback> }) {
  return (
    <p role="status" className={`text-sm ${fb.tipo === "erro" ? "text-red-600" : "text-emerald-700"}`}>
      {fb.texto}
    </p>
  );
}

/** Cartão com ícone no título — o mesmo desenho para as quatro seções. */
function Secao({
  icone,
  titulo,
  descricao,
  perigo,
  children,
}: {
  icone: React.ReactNode;
  titulo: string;
  descricao?: string;
  perigo?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section
      className={`min-w-0 rounded-xl border bg-white shadow-[0_1px_2px_rgba(22,32,46,0.04)] ${
        perigo ? "border-red-200" : "border-tinta-200"
      }`}
    >
      <div className={`flex items-start gap-3 border-b px-5 py-3.5 ${perigo ? "border-red-100" : "border-tinta-100"}`}>
        <span
          className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
            perigo ? "bg-red-50 text-red-600" : "bg-tinta-50 text-tinta-600"
          }`}
        >
          {icone}
        </span>
        <div className="min-w-0">
          <h2 className={`text-[13.5px] font-bold ${perigo ? "text-red-700" : "text-tinta-800"}`}>{titulo}</h2>
          {descricao && <p className="mt-0.5 text-[12px] leading-relaxed text-tinta-500">{descricao}</p>}
        </div>
      </div>
      <div className="px-5 py-4">{children}</div>
    </section>
  );
}

export function ContaConfig({
  userId,
  email,
  nomeInicial,
  provedores,
}: {
  userId: string;
  email: string;
  nomeInicial: string;
  /** Como a conta entra: "email", "google"… (app_metadata.providers). */
  provedores: string[];
}) {
  const router = useRouter();
  const comGoogle = provedores.includes("google");
  const temSenha = provedores.includes("email");

  const [nome, setNome] = useState(nomeInicial);
  const [fbPerfil, setFbPerfil] = useState<Feedback>(null);
  const [salvandoPerfil, setSalvandoPerfil] = useState(false);

  const [senha, setSenha] = useState("");
  const [senha2, setSenha2] = useState("");
  const [fbSenha, setFbSenha] = useState<Feedback>(null);
  const [salvandoSenha, setSalvandoSenha] = useState(false);

  const [fbSessoes, setFbSessoes] = useState<Feedback>(null);
  const [saindo, setSaindo] = useState(false);

  const [abrirExcluir, setAbrirExcluir] = useState(false);
  const [confirmacao, setConfirmacao] = useState("");
  const [fbExcluir, setFbExcluir] = useState<Feedback>(null);
  const [excluindo, setExcluindo] = useState(false);

  async function salvarPerfil(e: React.FormEvent) {
    e.preventDefault();
    setFbPerfil(null);
    const limpo = nome.trim();
    if (!limpo) return setFbPerfil({ tipo: "erro", texto: "Informe seu nome." });
    setSalvandoPerfil(true);
    const supabase = createClient();
    // Os dois lugares: a tela lê `profiles.nome`; o login guarda o nome nos
    // metadados. Gravar só nos metadados (como era até 15/12/2026) fazia o
    // botão dizer "atualizado" e o nome continuar o antigo.
    const [{ error: e1 }, { error: e2 }] = await Promise.all([
      supabase.from("profiles").update({ nome: limpo }).eq("id", userId),
      supabase.auth.updateUser({ data: { nome: limpo } }),
    ]);
    setSalvandoPerfil(false);
    const erro = e1 ?? e2;
    if (erro) return setFbPerfil({ tipo: "erro", texto: erro.message });
    setFbPerfil({ tipo: "ok", texto: "Nome atualizado." });
    router.refresh();
  }

  async function alterarSenha(e: React.FormEvent) {
    e.preventDefault();
    setFbSenha(null);
    if (senha.length < SENHA_MINIMA)
      return setFbSenha({ tipo: "erro", texto: `A senha deve ter no mínimo ${SENHA_MINIMA} caracteres.` });
    if (senha !== senha2) return setFbSenha({ tipo: "erro", texto: "As senhas não conferem." });
    setSalvandoSenha(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: senha });
    setSalvandoSenha(false);
    if (error) return setFbSenha({ tipo: "erro", texto: error.message });
    setSenha("");
    setSenha2("");
    setFbSenha({ tipo: "ok", texto: temSenha ? "Senha alterada." : "Senha criada. Agora você também entra com e-mail e senha." });
    router.refresh();
  }

  async function sairDeTodos() {
    setFbSessoes(null);
    setSaindo(true);
    const supabase = createClient();
    const { error } = await supabase.auth.signOut({ scope: "global" });
    setSaindo(false);
    if (error) return setFbSessoes({ tipo: "erro", texto: error.message });
    router.replace("/login");
  }

  async function excluirConta(e: React.FormEvent) {
    e.preventDefault();
    setFbExcluir(null);
    setExcluindo(true);
    try {
      const r = await fetch("/api/conta/excluir", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmacao }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return setFbExcluir({ tipo: "erro", texto: j?.erro ?? "Não consegui excluir." });
      await createClient().auth.signOut();
      router.replace("/");
    } catch {
      setFbExcluir({ tipo: "erro", texto: "Falha de rede. Tente de novo." });
    } finally {
      setExcluindo(false);
    }
  }

  const confirmou = confirmacao.trim().toLowerCase() === email.toLowerCase();

  return (
    <div className="grid gap-5">
      <Secao icone={<UserRound size={15} />} titulo="Meu perfil" descricao="O nome que aparece para você na plataforma.">
        <form onSubmit={salvarPerfil} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="cfg-nome">Nome</Label>
            <Input id="cfg-nome" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome" maxLength={80} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="cfg-email">E-mail</Label>
            <Input id="cfg-email" value={email} disabled className="bg-tinta-50 text-tinta-500" />
          </div>
          {fbPerfil && <Aviso fb={fbPerfil} />}
          <div>
            <Button type="submit" disabled={salvandoPerfil || nome.trim() === nomeInicial.trim()}>
              {salvandoPerfil ? "Salvando..." : "Salvar nome"}
            </Button>
          </div>
        </form>
      </Secao>

      <Secao
        icone={<KeyRound size={15} />}
        titulo={temSenha ? "Senha" : "Criar uma senha"}
        descricao={
          temSenha
            ? comGoogle
              ? "Você entra com o Google ou com e-mail e senha."
              : "Você entra com e-mail e senha."
            : "Você entra com o Google. Se quiser, crie uma senha para entrar também com o e-mail."
        }
      >
        <form onSubmit={alterarSenha} className="flex flex-col gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="cfg-senha">{temSenha ? "Nova senha" : "Senha"}</Label>
              <Input
                id="cfg-senha"
                type="password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
                placeholder={`Mínimo ${SENHA_MINIMA} caracteres`}
                autoComplete="new-password"
              />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="cfg-senha2">Repita a senha</Label>
              <Input
                id="cfg-senha2"
                type="password"
                value={senha2}
                onChange={(e) => setSenha2(e.target.value)}
                autoComplete="new-password"
              />
            </div>
          </div>
          {fbSenha && <Aviso fb={fbSenha} />}
          <div>
            <Button type="submit" disabled={salvandoSenha || !senha}>
              {salvandoSenha ? "Salvando..." : temSenha ? "Alterar senha" : "Criar senha"}
            </Button>
          </div>
        </form>
      </Secao>

      <Secao
        icone={<ShieldCheck size={15} />}
        titulo="Segurança e privacidade"
        descricao="Esqueceu a conta aberta num computador que não é seu? Saia de todos de uma vez."
      >
        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="outline" onClick={sairDeTodos} disabled={saindo}>
            <LogOut size={15} className="mr-1.5" />
            {saindo ? "Saindo..." : "Sair de todos os aparelhos"}
          </Button>
          <Link href="/privacidade" className="text-[13px] font-semibold text-tema hover:underline">
            Como tratamos seus dados
          </Link>
        </div>
        {fbSessoes && <div className="mt-3"><Aviso fb={fbSessoes} /></div>}
      </Secao>

      <Secao
        perigo
        icone={<Trash2 size={15} />}
        titulo="Excluir minha conta"
        descricao="Apaga seu login, seu nome e seu e-mail do ManuFlow. Não dá para desfazer."
      >
        {!abrirExcluir ? (
          <Button type="button" variant="outline" className="border-red-200 text-red-700 hover:bg-red-50" onClick={() => setAbrirExcluir(true)}>
            Quero excluir minha conta
          </Button>
        ) : (
          <form onSubmit={excluirConta} className="flex flex-col gap-3">
            <Label htmlFor="cfg-excluir" className="text-[13px] font-normal leading-relaxed text-tinta-600">
              Para confirmar, digite o seu e-mail: <b className="text-tinta-900">{email}</b>
            </Label>
            <Input
              id="cfg-excluir"
              value={confirmacao}
              onChange={(e) => setConfirmacao(e.target.value)}
              autoComplete="off"
              spellCheck={false}
            />
            {fbExcluir && <Aviso fb={fbExcluir} />}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={!confirmou || excluindo} className="bg-red-600 text-white hover:bg-red-700">
                {excluindo ? "Excluindo..." : "Excluir definitivamente"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                onClick={() => {
                  setAbrirExcluir(false);
                  setConfirmacao("");
                  setFbExcluir(null);
                }}
              >
                Cancelar
              </Button>
            </div>
          </form>
        )}
      </Secao>
    </div>
  );
}
