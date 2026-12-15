import type { Metadata } from "next";
import Link from "next/link";
import { LogoManuFlow } from "@/components/marca/logo-manuflow";
import { SITE } from "@/lib/site";

// Política de privacidade do ManuFlow público.
//
// Escrita para ser lida por quem usa o site, não por advogado: frase curta e
// dizendo o que de fato acontece no sistema. Reescrita em 10/12/2026, quando a
// plataforma deixou de ser de uma campanha e virou site aberto.

export const metadata: Metadata = {
  title: `Política de Privacidade · ${SITE.nome}`,
  description: `Como o ${SITE.nome} coleta, usa e protege os dados de quem usa a plataforma.`,
};

const ATUALIZADO = "10 de dezembro de 2026";

function Secao({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section className="mt-9">
      <h2 className="text-[17px] font-extrabold tracking-[-0.01em] text-tinta-900">{titulo}</h2>
      <div className="mt-2.5 space-y-3 text-[14px] leading-relaxed text-tinta-600">{children}</div>
    </section>
  );
}

export default function PrivacidadePage() {
  return (
    <main className="min-h-dvh bg-white">
      <header className="border-b border-tinta-200 px-5 py-4 sm:px-8">
        <Link href="/" className="inline-flex items-center text-tinta-900">
          <LogoManuFlow tamanho={28} />
        </Link>
      </header>

      <article className="mx-auto max-w-2xl px-5 py-10 sm:px-8 sm:py-14">
        <p className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-tema">Privacidade</p>
        <h1 className="mt-2 text-[30px] font-extrabold leading-tight tracking-[-0.02em] text-tinta-900">
          Política de Privacidade
        </h1>
        <p className="mt-2.5 text-[13px] text-tinta-500">Última atualização: {ATUALIZADO}</p>

        <p className="mt-7 text-[14px] leading-relaxed text-tinta-600">
          O {SITE.nome} é uma plataforma de dados eleitorais públicos. Esta página explica quais dados
          pessoais ele coleta de quem usa o site, por que coleta, com quem compartilha e o que você pode
          exigir a respeito, conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).
        </p>

        <Secao titulo="Quem é o responsável">
          <p>
            O {SITE.nome} foi desenvolvido e é mantido por <b>Emanuel Rodrigues Silva</b>, responsável
            pelo tratamento dos dados descritos aqui.
          </p>
          <p>
            Canal para qualquer assunto ligado aos seus dados:{" "}
            {SITE.contato ? (
              <a href={`mailto:${SITE.contato}`} className="font-semibold text-tema hover:underline">
                {SITE.contato}
              </a>
            ) : (
              <span>em definição — será publicado nesta página.</span>
            )}
          </p>
        </Secao>

        <Secao titulo="Os dados eleitorais exibidos">
          <p>
            Votos, candidaturas, bens declarados, gastos de campanha e eleitorado vêm dos{" "}
            <b>dados abertos do Tribunal Superior Eleitoral</b>, publicados por lei. O {SITE.nome}{" "}
            organiza e apresenta essas informações; não acrescenta dado pessoal que não esteja na fonte
            oficial.
          </p>
        </Secao>

        <Secao titulo="O que coletamos de quem usa o site">
          <ul className="list-disc space-y-1.5 pl-5">
            <li>
              <b>Conta:</b> nome e e-mail, quando você cria um acesso. Servem só para você entrar.
            </li>
            <li>
              <b>Entrar com o Google:</b> se você escolher essa opção, o Google nos passa o seu nome, e-mail e
              foto de perfil. Usamos só o nome e o e-mail, para a conta funcionar. Não recebemos a sua senha
              nem nenhum outro dado da sua conta Google.
            </li>
            <li>
              <b>Dados técnicos:</b> registros de acesso que o servidor guarda automaticamente (endereço
              IP, data e hora), exigidos pelo Marco Civil da Internet.
            </li>
          </ul>
          <p>
            Não coletamos opinião política. Ferramentas como o quiz, quando existirem, mostram o
            resultado na sua tela e <b>não guardam as suas respostas</b>.
          </p>
        </Secao>

        <Secao titulo="Com quem compartilhamos">
          <p>
            Não vendemos nem cedemos dados. Eles ficam em serviços que hospedam a plataforma — Vercel
            (site), Supabase (contas) e Cloudflare (arquivos) — que só os processam para mantê-la no ar.
          </p>
        </Secao>

        <Secao titulo="Seus direitos">
          <p>
            Você pode, a qualquer momento, pedir para saber quais dados seus temos, corrigi-los ou
            apagá-los — inclusive a conta inteira — pelo canal indicado acima.
          </p>
        </Secao>
      </article>
    </main>
  );
}
