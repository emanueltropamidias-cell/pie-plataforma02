"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, Eye, EyeOff, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Input } from "@/components/ui/input";
import { LogoManuFlow } from "@/components/marca/logo-manuflow";
import { CaixaTurnstile } from "@/components/auth/turnstile";
import { destinoSeguro } from "@/lib/destino-seguro";
import { SENHA_MINIMA } from "@/lib/senha";
import { ArteLogin } from "@/components/auth/arte-login";

type Msg = { tipo: "erro" | "ok"; texto: string } | null;

const INPUT_CLS =
  "h-12 border-tinta-200 bg-tinta-50 focus-visible:border-tema focus-visible:ring-tema/15";

/**
 * Para onde voltar depois de entrar (`?proximo=/estrategia?c=…`): quem chega
 * pela página pública de um candidato quer abrir a análise dele. Só caminho interno — "//site.com" levaria para fora da plataforma.
 */
/**
 * Qual forma de entrar a pessoa usou da última vez, para a etiqueta "Último
 * usado" (ideia do Reel @jorgedaweb, 15/12/2026). Fica só no navegador dela.
 */
const CHAVE_ULTIMO = "mf_ultimo_login";
type Forma = "google" | "email";
function lerForma(): Forma | null {
  try {
    const u = localStorage.getItem(CHAVE_ULTIMO);
    return u === "google" || u === "email" ? u : null;
  } catch {
    return null;
  }
}
function lembrarForma(f: Forma) {
  try {
    localStorage.setItem(CHAVE_ULTIMO, f);
  } catch {}
}

function destinoDepoisDeEntrar() {
  return destinoSeguro(new URLSearchParams(window.location.search).get("proximo"));
}

export default function LoginPage() {
  const router = useRouter();
  const supabase = createClient();

  // inicio: só os botões (Google e "Continuar com e-mail"). O formulário de
  // e-mail abre num segundo passo: quase todo mundo entra pelo Google.
  const [modo, setModo] = useState<"inicio" | "geral" | "criar">("inicio");
  // Lido do navegador sem efeito: no servidor (página pré-gerada) vale null.
  const ultimo = useSyncExternalStore(() => () => {}, lerForma, () => null);

  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [msg, setMsg] = useState<Msg>(null);
  const [carregando, setCarregando] = useState(false);

  // Caixinha da Cloudflare: o Supabase só aceita senha, cadastro e "esqueci a
  // senha" com o token dela (ver components/auth/turnstile.tsx). Cada token
  // vale uma tentativa; `novoToken` pede outro depois de usar.
  const [captcha, setCaptcha] = useState<string | null>(null);
  const [rodada, setRodada] = useState(0);
  const novoToken = () => setRodada((r) => r + 1);
  const SEM_CAPTCHA: Msg = { tipo: "erro", texto: "Marque a caixinha de confirmação antes de continuar." };

  // O login social falha longe daqui, no Supabase, e volta com o motivo na URL.
  // Lido pelo window em vez de useSearchParams para não obrigar esta página a
  // viver dentro de um Suspense só por causa de um aviso.
  const [detalhe, setDetalhe] = useState<string | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(window.location.search);
    // O botão "Criar conta" do site (/) chega com ?criar=1 e já abre o cadastro.
    if (p.has("criar")) setModo("criar");
    const erro = p.get("erro");
    if (!erro) return;
    setMsg({ tipo: "erro", texto: erro });
    setDetalhe(p.get("det"));
    // Limpa a URL: recarregar a página não deve ressuscitar o aviso. O
    // destino (`proximo`) fica.
    const destino = p.get("proximo");
    window.history.replaceState({}, "", destino ? `${window.location.pathname}?proximo=${encodeURIComponent(destino)}` : window.location.pathname);
  }, []);

  // O botão do Google só aparece com o Google ligado no Supabase
  // (Authentication → Providers). Desligado, o clique dava erro: em 15/12/2026
  // o botão estava no ar e o provedor não. Perguntando ao próprio Supabase, o
  // botão surge sozinho no dia em que o provedor for ligado.
  const [googleLigado, setGoogleLigado] = useState(false);
  useEffect(() => {
    let vivo = true;
    fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "" },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => vivo && setGoogleLigado(!!j?.external?.google))
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, []);

  function trocarModo(novo: "inicio" | "geral" | "criar") {
    setModo(novo);
    setMsg(null);
    setCaptcha(null); // a caixinha remonta no outro formulário
  }

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (!captcha) return setMsg(SEM_CAPTCHA);
    setCarregando(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password: senha, options: { captchaToken: captcha } });
    setCarregando(false);
    novoToken();
    if (error) return setMsg({ tipo: "erro", texto: traduzErro(error.message) });
    lembrarForma("email");
    router.push(destinoDepoisDeEntrar());
    router.refresh();
  }

  async function criarConta() {
    setMsg(null);
    if (!nome.trim() || !email || !senha)
      return setMsg({ tipo: "erro", texto: "Preencha nome, e-mail e senha." });
    if (senha.length < SENHA_MINIMA)
      return setMsg({ tipo: "erro", texto: `A senha deve ter no mínimo ${SENHA_MINIMA} caracteres.` });
    if (!captcha) return setMsg(SEM_CAPTCHA);
    setCarregando(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password: senha,
      options: {
        data: { nome: nome.trim() },
        captchaToken: captcha,
        emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destinoDepoisDeEntrar())}`,
      },
    });
    setCarregando(false);
    novoToken();
    if (error) return setMsg({ tipo: "erro", texto: traduzErro(error.message) });
    lembrarForma("email");
    // Com a confirmação de e-mail ligada no Supabase, signUp não abre sessão:
    // a pessoa entra pelo link. Desligada, a sessão já vem e ela segue direto.
    if (data.session) {
      router.push(destinoDepoisDeEntrar());
      router.refresh();
      return;
    }
    setMsg({ tipo: "ok", texto: "Conta criada! Confirme pelo link que enviamos para o seu e-mail e você já entra." });
  }

  // Google: o Supabase leva para a tela do Google e devolve em /auth/callback,
  // que troca o código pela sessão. A conta nasce ativa (migração 0062).
  async function entrarComGoogle() {
    setMsg(null);
    setCarregando(true);
    lembrarForma("google");
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(destinoDepoisDeEntrar())}`,
      },
    });
    if (error) {
      setCarregando(false);
      setMsg({ tipo: "erro", texto: traduzErro(error.message) });
    }
  }

  async function esqueciSenha() {
    setMsg(null);
    if (!email) return setMsg({ tipo: "erro", texto: "Digite seu e-mail primeiro." });
    if (!captcha) return setMsg(SEM_CAPTCHA);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/auth/callback?next=/estrategia`,
      captchaToken: captcha,
    });
    novoToken();
    if (error) return setMsg({ tipo: "erro", texto: traduzErro(error.message) });
    setMsg({ tipo: "ok", texto: "Enviamos um link de redefinição para o seu e-mail." });
  }

  const titulo = modo === "inicio" ? "Entre no ManuFlow" : modo === "geral" ? "Entrar com e-mail" : "Criar sua conta";

  return (
    <main className="area-app fundo-app flex min-h-dvh w-full flex-col lg:grid lg:grid-cols-[1.05fr_1fr]">
      <ArteLogin />

      {/* No celular os botões ficam embaixo, onde o polegar alcança; no
          computador, centralizados ao lado da arte. */}
      <section className="relative z-10 -mt-7 rounded-t-[28px] bg-background px-5 pb-6 pt-7 shadow-[0_-12px_32px_rgba(0,0,0,0.18)] sm:px-8 lg:mt-0 lg:flex lg:flex-col lg:justify-center lg:rounded-none lg:py-12 lg:shadow-none">
        <div className="mx-auto w-full max-w-[380px]">
          {modo !== "inicio" && (
            <button
              type="button"
              onClick={() => trocarModo("inicio")}
              className="mb-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-tinta-500 hover:text-tinta-900"
            >
              <ArrowLeft size={15} /> Outras formas de entrar
            </button>
          )}

          <div className="hidden lg:block">
            <LogoManuFlow tamanho={38} />
          </div>
          <h1 className="text-[26px] font-extrabold leading-tight tracking-[-0.02em] text-tinta-900 lg:mt-6">{titulo}</h1>
          {modo === "inicio" && (
            <p className="mt-1.5 text-[14px] leading-relaxed text-tinta-500">
              Votos, candidatos e partidos de todo o Brasil, cidade por cidade. Grátis.
            </p>
          )}

          {/* ══ INÍCIO: só os botões ══ */}
          {modo === "inicio" && (
            <div className="mt-7 flex flex-col gap-3">
              {googleLigado && (
                <BotaoGoogle onClick={entrarComGoogle} disabled={carregando} ultimo={ultimo === "google"} />
              )}
              <BotaoForma onClick={() => trocarModo("geral")} ultimo={ultimo === "email"}>
                <Mail size={18} className="text-tinta-600" /> Continuar com e-mail
              </BotaoForma>

              {msg && <Aviso msg={msg} detalhe={detalhe} />}

              <p className="mt-2 text-center text-[13px] text-tinta-500">
                Primeira vez?{" "}
                <button type="button" onClick={() => trocarModo("criar")} className="font-semibold text-tema underline underline-offset-2">
                  Criar conta com e-mail
                </button>
                {googleLigado && <span className="block text-[12px] text-tinta-400">Com o Google, a conta é criada na hora.</span>}
              </p>
            </div>
          )}

          {/* ══ ENTRAR COM E-MAIL ══ */}
          {modo === "geral" && (
            <form onSubmit={entrar} className="mt-6 flex flex-col gap-3 text-left">
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail" autoComplete="email" autoFocus className={INPUT_CLS} />
              <SenhaInput senha={senha} setSenha={setSenha} verSenha={verSenha} setVerSenha={setVerSenha} />

              <button type="button" onClick={esqueciSenha} className="-mt-1 self-end text-[12px] text-tema hover:underline">
                Esqueci minha senha
              </button>

              <CaixaTurnstile onToken={setCaptcha} rodada={rodada} />

              {msg && <Aviso msg={msg} detalhe={detalhe} />}

              <BotaoPrincipal type="submit" disabled={carregando}>
                {carregando ? "..." : "Entrar"}
              </BotaoPrincipal>

              <p className="mt-2 text-center text-[13px] text-tinta-500">
                Não tem conta?{" "}
                <button type="button" onClick={() => trocarModo("criar")} className="font-semibold text-tema underline underline-offset-2">
                  Criar conta
                </button>
              </p>
            </form>
          )}

          {/* ══ CRIAR CONTA ══ */}
          {modo === "criar" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                criarConta();
              }}
              className="mt-6 flex flex-col gap-3 text-left"
            >
              {/* O "Criar conta" do site cai aqui direto: sem o Google nesta tela,
                  quem chegava por ele não tinha como criar conta com o Google. */}
              {googleLigado && (
                <>
                  <BotaoGoogle onClick={entrarComGoogle} disabled={carregando} />
                  <div className="my-1 flex items-center gap-3 text-[12px] text-tinta-400">
                    <span className="h-px flex-1 bg-tinta-200" />
                    ou com e-mail
                    <span className="h-px flex-1 bg-tinta-200" />
                  </div>
                </>
              )}
              <Input type="text" value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome" autoComplete="name" autoFocus className={INPUT_CLS} />
              <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Seu e-mail" autoComplete="email" className={INPUT_CLS} />
              <div>
                <SenhaInput senha={senha} setSenha={setSenha} verSenha={verSenha} setVerSenha={setVerSenha} novaSenha />
                {/* A regra aparece antes de ser quebrada, não como erro depois */}
                <p className="mt-1.5 text-[11.5px] text-tinta-400">Crie uma senha de {SENHA_MINIMA} ou mais caracteres.</p>
              </div>

              <CaixaTurnstile onToken={setCaptcha} rodada={rodada} />

              {msg && <Aviso msg={msg} detalhe={detalhe} />}

              <BotaoPrincipal type="submit" disabled={carregando}>
                {carregando ? "..." : "Criar conta grátis"}
              </BotaoPrincipal>

              <p className="text-center text-[11.5px] leading-relaxed text-tinta-400">
                O acesso é imediato — sem esperar e-mail de confirmação.
              </p>
            </form>
          )}

          <p className="mt-8 text-center text-[11.5px] leading-relaxed text-tinta-400">
            Ao continuar, você concorda com a{" "}
            <a href="/privacidade" className="underline underline-offset-2 hover:text-tinta-700">
              Política de privacidade
            </a>
            .
          </p>
        </div>
      </section>
    </main>
  );
}

/** Etiqueta "Último usado" no canto do botão da forma usada da última vez. */
function EtiquetaUltimo() {
  return (
    <span className="absolute -top-2.5 right-3 rounded-full bg-tema px-2 py-0.5 text-[10px] font-bold uppercase tracking-[0.08em] text-white">
      Último usado
    </span>
  );
}

function BotaoForma({ children, onClick, ultimo }: { children: React.ReactNode; onClick: () => void; ultimo?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative flex h-12 w-full items-center justify-center gap-3 rounded-[10px] border bg-white text-[15px] font-semibold text-tinta-800 transition-colors hover:bg-tinta-50 ${
        ultimo ? "border-tema ring-1 ring-tema" : "border-tinta-300"
      }`}
    >
      {ultimo && <EtiquetaUltimo />}
      {children}
    </button>
  );
}

function BotaoGoogle({ onClick, disabled, ultimo }: { onClick: () => void; disabled?: boolean; ultimo?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`relative flex h-12 w-full items-center justify-center gap-3 rounded-[10px] border bg-white text-[15px] font-semibold text-tinta-800 transition-colors hover:bg-tinta-50 disabled:opacity-60 ${
        ultimo ? "border-tema ring-1 ring-tema" : "border-tinta-300"
      }`}
    >
      {ultimo && <EtiquetaUltimo />}
      <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden>
        <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
        <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
        <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
        <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
      </svg>
      Continuar com o Google
    </button>
  );
}

function BotaoPrincipal({ children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      // Na cor de destaque (petróleo por padrão), não no gradiente azul antigo.
      className="mt-2 h-12 w-full rounded-[10px] bg-tema text-[15px] font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
    >
      {children}
    </button>
  );
}

function SenhaInput({
  senha,
  setSenha,
  verSenha,
  setVerSenha,
  novaSenha,
}: {
  novaSenha?: boolean;
  senha: string;
  setSenha: (v: string) => void;
  verSenha: boolean;
  setVerSenha: (f: (v: boolean) => boolean) => void;
}) {
  return (
    <div className="relative">
      <Input
        type={verSenha ? "text" : "password"}
        value={senha}
        onChange={(e) => setSenha(e.target.value)}
        placeholder="Senha"
        autoComplete={novaSenha ? "new-password" : "current-password"}
        className={`${INPUT_CLS} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVerSenha((v) => !v)}
        className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
        aria-label="Mostrar senha"
      >
        {verSenha ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
  );
}

function Aviso({ msg, detalhe }: { msg: NonNullable<Msg>; detalhe?: string | null }) {
  return (
    <div>
      <p className={`text-sm ${msg.tipo === "erro" ? "text-red-600" : "text-green-600"}`}>{msg.texto}</p>
      {/* O detalhe técnico fica discreto: não ajuda quem só quer entrar, e é a
          única coisa que ajuda quem vai consertar. */}
      {detalhe && msg.tipo === "erro" && (
        <p className="mt-1 break-words font-mono text-[10.5px] leading-snug text-zinc-400">{detalhe}</p>
      )}
    </div>
  );
}

function traduzErro(m: string) {
  if (m.includes("Invalid login credentials")) return "E-mail ou senha incorretos.";
  if (m.includes("Email not confirmed")) return "Confirme o seu e-mail pelo link que enviamos e tente de novo.";
  if (m.includes("provider is not enabled") || m.includes("Unsupported provider")) return "O login com Google ainda não está disponível. Entre com e-mail.";
  if (m.includes("already registered")) return "Esse e-mail já tem conta. Clique em Entrar.";
  if (m.includes("Password should be")) return `A senha deve ter no mínimo ${SENHA_MINIMA} caracteres.`;
  if (m.toLowerCase().includes("captcha")) return "A confirmação expirou. Marque a caixinha de novo e tente outra vez.";
  return m;
}
