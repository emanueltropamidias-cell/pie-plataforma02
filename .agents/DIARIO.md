# Diário de bordo — Claude ⇄ Gemini

Regras de uso em `.agents/rules/05-passagem-de-bastao.md`. Ler antes de mexer; atualizar a
cada ação concluída.

## Em andamento

- 10/12/2026 · Claude · MIGRAÇÃO PARA SUPABASE NOVO (o `lrccsrz…`/torta-02 foi bloqueado por cota; o Emanuel não quer assinar). Projeto novo `hnelwggx…` em São Paulo, org nova: estrutura (`0000_base.sql` regerada) + 60 tabelas/1.426.022 linhas do backup, conferidas tabela a tabela; 4 logins; 6 crons; 323 MB. Arquivos de eleição regerados do TSE e no Cloudflare R2 (bucket `manuflow-eleicao`, `NEXT_PUBLIC_ELEICAO_URL`). Vercel com as 4 variáveis novas. PERDIDO: 104 mídias de conversa (marcadas em `mensagens.midia_erro`) e as fotos do balde `urna` (a tela usa a do TSE). Decisão do Emanuel: WhatsApp não é mais usado, a aba Atendimento fica; `NEXT_PUBLIC_WA_NUMERO` deixou de ser obrigatória. Credenciais locais: `.env.manuflow.local`, `.env.r2.local`. FALTA: conferir login em produção; domínio `manuflow.site` (ou `manulflow.site`, grafia a confirmar) comprado em 10/12; o Emanuel trocar a senha do banco do torta-02 (passou pelo chat).
- 22/11/2026 · Claude · DOSSIÊ DO MANDATO (pedido do Emanuel: currículo político + análise personalizada para os 77 deputados estaduais eleitos de MG em 2026 — 51 reeleitos pela base do TSE, ele conta 54 com suplentes que assumiram; envio para todos os partidos). Plano em passos, um por vez: (1) coleta do Instagram pela API da Meta (business_discovery) — FEITO: migração `0061_redes_instagram.sql` (aplicada), `src/lib/redes/instagram.ts`, rota `src/app/api/redes/instagram/route.ts`, cron diário em `vercel.json`; o token é SEGREDO na Vercel (não dá para ler de fora), então só testa publicado: POST `{"acao":"diagnostico"}` logado. (2) FEITO: os 77 em `redes_perfis` (80 perfis: onde ALMG e TSE divergem entram os dois; 38 conferidos), arquivo `supabase/dados/redes-deputados-mg-2026.sql`; contatos e @ de cada um em `.cache/dossie/eleitos.json` (e-mail do gabinete, grupo) e `.cache/dossie/almg-detalhe.json` (API da ALMG). Tela `/estrategia/redes` (atalho no topo da Estratégia) lista os 77 e o @; seguidores aparecem quando a coleta rodar. (3) FEITO: `scripts/dossie-territorio.mjs` → `.cache/dossie/territorio-MG-2026.json` (concentração, 13 regiões do IBGE com nome popular, 2022→2026 para 60, vizinhos por sobreposição GEOGRÁFICA — não ideológica, prefeitos 2024, espaço para crescer); precisa de `.cache/dossie/ibge-mg.json` (IBGE localidades). PILOTO escolhido: Pablo Almeida (PL, novato, BH), Mauro Tramonte (Republicanos, reeleito BH, caiu 29%), Gil Pereira (PSD, reeleito Norte de Minas, caiu 9%). FALTA: (4) narrativa: IA marca tema e cidade dos posts e cruza com os votos; piloto com 3 deputados (1 reeleito forte em BH, 1 reeleito do interior, 1 novato) fora da plataforma; (5) tela Dossiê + PDF; depois ranking dos 77, gasto com impulsionamento (contas/ só tem 2 totais: reprocessar TSE), Biblioteca de Anúncios. Currículo político em paralelo: "Comunicação digital e inteligência eleitoral", campanha a deputada federal na BA 2026 SEM o nome da Talita, ManuFlow entra. Fonte dos currículos em `~/Desktop/Currículo Emanuel/.fonte/completo/cv-verde.html`.
- 29/10/2026 · Claude · migração do Mac (PAUSADA pelo Emanuel em 11/11; não insistir, retomar quando ele pedir) da conta `talitasantosdeoliveira` para `emanuelsilva`: cópia feita (e atualizada em 10/11, código no `2085f3f`) em `/Users/Shared/Emanuel-transferencia` (passo a passo em `LEIA-ME.md` lá dentro). FALTA: o Emanuel entrar na conta nova e o Claude de lá seguir o LEIA-ME; Documentos fica com a Talita (decisão do Emanuel, não copiar); só depois limpar a conta da Talita, com confirmação dele.
- 26/10/2026 · Claude · Estratégia v2 NO AR (pieplataforma.vercel.app e talitaoliveiraoficial.com). FALTA: o Emanuel entrar e testar a aba Perguntar logado; 2º turno de 2026 quando o TSE publicar (`PRESIDENTE|2` em `apuracao/BA.json`): `gerar-eleicao-arquivos.mjs --ano=2026` (APAGA a pasta do ano), depois `gerar-eleicao-extras.mjs --ano=2026` e `--pessoas`, e subir; contas finais de 2026 quando o TSE fechar.

## Feito (mais recente no topo)

- 16/12/2026 · Claude · "Na imprensa" sem homônimo (Emanuel achou: técnico de futebol no perfil da Talita, senador Paulo Rocha no de outro Paulo Rocha). O filtro só pedia o primeiro nome. Agora `ehDele` em `src/lib/noticias-politico.ts`: nome de urna completo + partido ou número, ou lugar/UF junto de palavra de política. Testado em Talita (11 certas, técnico fora), Paulo Rocha BA estadual (3 certas, novela fora), RR e vereador de Salvador (nada; antes vinha o ator). Na dúvida fica vazio
- 16/12/2026 · Claude · perfil do político: bloco "Mandato e bandeiras" (área Perfil e /candidato), logo abaixo do "Quem é": casa, período, cargos e comissões, bandeiras = temas das ementas dos projetos (classificador único `scripts/bandeiras.mjs`, homenagens fora da conta), até 6 projetos em destaque (lei > com tema > mais recente), biografia oficial. Gerador `scripts/gerar-mandatos.mjs` (cada fonte grava `.cache/mandatos/fontes/<fonte>.json`, a saída junta todas) → `mandatos/<UF>.json` em 2026, lido por `mandatosDe` (nome completo, com sobrenome a mais; senão nome de urna único no estado). COBERTO: Câmara (896 deputados desde 2019), Senado (318), ALBA (144, com biografia), SAPL (AM PB RO PI AC AL). FALTA: as outras 20 assembleias (SP PE DF PA MS MG e as de HTML — fontes em `.agents/fontes-assembleias.md`), câmaras municipais, propostas de governo do TSE (PDF)
- 16/12/2026 · Claude · perfil do político (área Perfil e página pública /candidato): blocos "Dinheiro da campanha" (de onde veio — fundo eleitoral, partidário, partido, pessoas, próprio —, 5 maiores doadores, 7 maiores gastos, patrimônio declarado com variação entre eleições) e "Na imprensa" (Google Notícias por nome de urna + lugar, 6 h de cache, `src/lib/noticias-politico.ts`). Dados novos: `financas/<UF>/<SQ%32>.json` e `bens/<UF>.json` (`gerar-eleicao-extras.mjs --so=financas,bens`), gerados e subidos para 2022, 2024 e 2026 (manifesto local conferido igual ao remoto antes). Vale para eleito e não eleito. PRÓXIMO: mandato (Câmara, Senado e as 27 casas — ver `.agents/fontes-assembleias.md`)
- 16/12/2026 · Claude · levantamento das 27 casas legislativas estaduais para o "Quem é" do perfil (biografia, mandatos, projetos): 16 com biografia acessível, 3 só com perfil, 8 pendentes — fontes, endereços e cuidados em `.agents/fontes-assembleias.md`. Também testadas: API da Câmara (projetos, comissões), Senado, Wikipedia, Google Notícias; propostas de governo do TSE bloqueiam acesso automático
- 16/12/2026 · Claude · confirmação de e-mail DESLIGADA no Supabase a pedido do Emanuel (conferido: `mailer_autoconfirm: true`; 0 contas presas sem confirmar, de 5). Cadastro com e-mail entra na hora; o captcha continua. Custo: dá para cadastrar com e-mail inventado ou de outra pessoa. Painel, não arquivo — registrado em `supabase/emails/LEIA.md`
- 16/12/2026 · Claude · tela "Criar conta" ganha o botão do Google (o "Criar conta" do site caía nela sem ele). E-mails de confirmação e de senha com a cara do ManuFlow em `supabase/emails/` (português, petróleo); FALTA no painel do Supabase: SMTP próprio (remetente "ManuFlow", tira o limite de 2 e-mails/hora) e colar os modelos — passo a passo em `supabase/emails/LEIA.md`
- 15/12/2026 · Claude · site institucional na raiz (manuflow.site): objetivo (informar, não vender), quem somos (o que é, origem, nome), funcionalidades (de `areas-manuflow.ts`), apoio (doação + planilha R$ 67, valor em `CONTRIBUICAO`), LGPD, perguntas, contato; botões Entrar e Criar conta (`/login?criar=1` abre o cadastro). Quem está logado vê o site com "Abrir a plataforma" (antes a raiz mandava direto ao login/estratégia). FALTA: e-mail de contato (`NEXT_PUBLIC_CONTATO_EMAIL`; até lá o canal é o direct do Instagram), CNPJ (puxar da brasilapi), meio de pagamento (o "Quero apoiar" só leva ao contato), botão azul antigo no cadastro
- 10/12/2026 · Claude · scripts acham a raiz do projeto no Windows (`fileURLToPath`; com espaço no caminho liam o `.env` errado) · `971b2e2`
- 05/11/2026 · Claude · regra `05-manuflow.md` com o contexto do produto, importada no `CLAUDE.md`; conferida contra o código (provedor de WhatsApp corrigido, `/config` e bucket `urna` incluídos)
- 27/10/2026 · Claude · endereço da plataforma vira manuflow-app.vercel.app (domínio do projeto na Vercel; `manuflow.vercel.app` é de outra conta) e os recados de acesso apontam para ele
- 27/10/2026 · Claude · recado de conta nova e de liderança apontam para o endereço principal (`CANDIDATO.app` = pieplataforma.vercel.app), não mais para `atendimento.…` · `6d35df7` · publicado
- 27/10/2026 · Claude · textos da plataforma viram ManuFlow (aba, barra lateral, relatórios, painel, espera de aprovação, package.json, README) · `22f54d2` — publicado 27/10
- 27/10/2026 · Claude · publicado em produção com o `ddfe675` (2º turno sem apuração)
- 26/10/2026 · Claude · Estratégia: presidente na lista de cargos do estado; filtro por resultado; resultado final do 2º turno no selo; 1º → 2º turno por cidade (aba Disputa); planilhas (lista filtrada e votos por cidade); aba Partido com lacunas do candidato (dados `partido/<UF>.json`, etapa `partido` do gerador); simulador de chapa (`src/lib/quociente.ts`, reproduz o oficial em 23/23 disputas testadas). No ar desde a publicação de 26/10 14:08
- 26/10/2026 · Claude + Emanuel · produção consertada: as variáveis da Vercel apontavam para o Supabase antigo (`unmjcm…`, apagado depois da migração de 20/10); trocadas pelas do banco novo (`lrccsrz…`), publicado pelo Emanuel. Dados de 2026 regerados e subidos (18.543 arquivos)
- 24/10/2026 · Claude · aba Comparar testada no navegador (sem erros); medida "as bases se parecem X%"; legenda sem chave repetida; `.vercelignore` (sem `.cache/` e `conteudo/`); token do GitHub tirado do endereço do `origin` — o git usa o login do `gh`
- 22/10/2026 · Claude · login volta para onde a pessoa ia (`?proximo=`), sitemaps de candidatos e robots.txt
- 22/10/2026 · Claude · Estratégia v2 (branch `estrategia-v2`): abas Quociente/Disputa, Comparar, Trajetória, Gastos, Perguntar; mapa em % do eleitorado; cidade com eleitorado e perfil; página pública `/candidato/[id]`; dados extras do TSE via `scripts/gerar-eleicao-extras.mjs`
- 22/10/2026 · Claude · pasta `conteudo/` criada: contexto de conteúdo do Manuflow para o setor Criação de Vídeo da Opifex (`conteudo/PROJETO.md`) e os vídeos feitos (`conteudo/videos/`); mídia fora do git · `357c33e`
- 22/10/2026 · Gemini · foto de urna preenchendo o círculo no card da Estratégia (removido span wrapper com border redundante) · `d9514bc`
- 21/10/2026 · Claude · criado este diário e a regra 05 de passagem de bastão
- 20/10/2026 · — · layout de celular na Estratégia e nos indicadores · `51bada9`
- 20/10/2026 · — · identidade ManuFlow (pino, escuro padrão, claro com menu preto) · `4bafe24`
- 20/10/2026 · — · escolher as abas de cada usuário ao criar a conta (migração 0060) · `ec4790f`
- 20/10/2026 · — · atalhos de lideranças saem da Estratégia para `/liderancas` · `27b7b5a`
- 20/10/2026 · — · fotos de urna maiores · `fbf99c3`

## Armadilhas

- 10/12/2026: Supabase grátis bloqueia o projeto INTEIRO (login incluso) ao passar 1 GB de arquivos ou 0,5 GB de banco, e só libera com upgrade ou na virada do ciclo — apagar arquivo não destrava na hora. O banco grava em Storage todo áudio/foto/vídeo recebido (`src/lib/midia.ts`), sem limite desde 03/10.

- 22/11/2026: produção mudou para `pie-plataforma02.vercel.app` (conta `emanuel-02`, publica sozinho no push do `main`); a conta antiga está suspensa (402). O projeto novo NÃO tem `META_ACCESS_TOKEN`, `ANTHROPIC_API_KEY`, `CRON_SECRET` nem as da Evolution — diagnóstico do Instagram devolveu "nenhum token". Ver `05-manuflow.md`.

- Renomear para ManuFlow NÃO alcança o que é da campanha da Talita: página 1022, política de privacidade (ela é a controladora na LGPD), mensagens de WhatsApp, `site-talita/`, `linktree/`, links de panfleto `talitaoliveiraoficial.com/l/…` e `evo.talitaoliveiraoficial.com` (WhatsApp depende dele). `manuflow.com.br` e `manuflow.com` já têm dono (27/10).

- Sobras do quociente: a última fase vai para TODAS as agremiações (STF, fev/2024), e isso vale também para 2022 — o TSE recontou (Amapá trocou deputados) e o dado oficial já é o recontado. Com a regra antiga o simulador erra o Amapá 2022.

- A Vercel NÃO publica a partir do GitHub: publicar é `npx vercel deploy --prod` na pasta (desde 27/10 liberado para o Claude em `.claude/settings.local.json`, só `npx vercel deploy --prod --yes`). As variáveis do banco moram na Vercel e NÃO acompanham o `.env.local`: trocou de banco, trocar lá também (`vercel env update NOME -e production`; as `NEXT_PUBLIC_` pedem `--type config`).

- `gerar-eleicao-arquivos.mjs --ano=X` (sem `--uf`) apaga `.cache/eleicao-arquivos/X/` inteira, inclusive os extras: sempre rodar `gerar-eleicao-extras.mjs --ano=X` e `--pessoas` logo depois.

- O `origin` tinha um token do GitHub dentro do endereço (`https://usuario:ghp_…@github.com/…`) e uma linha vazia de `credential.helper` no `.git/config`. Os dois foram tirados em 24/10: o envio usa o login do `gh` (conta com permissão no repositório). Nunca pôr token no endereço do remoto.

- Prestação de contas do TSE repete o mesmo gasto em várias prestações (relatório financeiro, parcial, final, regularização). O gerador usa UMA por candidato; somar o arquivo inteiro infla o valor.
- A CDN do TSE limita cada conexão a ~40 KB/s: arquivo grande só baixa em pedaços paralelos (faixas de bytes).
- Chrome sem janela não desenha abaixo de 500 px: print "de celular" com `--window-size=390` sai cortado e não é defeito da página.

- `conteudo/` é do setor de vídeo da Opifex (o processo mora em `~/Desktop/V.E.R.T.U.S`); não é importada pelo app. MP4, WAV e `conteudo/referencias/` ficam fora do git para não pesar no deploy.
- Desde 20/10/2026 só ManuFlow: não migrar nem conferir a instalação do Manassés.
- ManuFlow é multi-campanha: usar as classes de paleta de `src/app/globals.css`, não cor
  fixa.

- 15/12/2026: login com Google ligado. Google Cloud: projeto `manuflow-517818` (conta emanuel.tropamidias), app "ManuFlow" Externo e **em produção**, cliente Web com origens `https://www.manuflow.site` e `https://manuflow.site` e retorno `https://hnelwggxwjlzpsfsjayi.supabase.co/auth/v1/callback`. A chave secreta só existe no Supabase (o Google não mostra de novo; perdeu → gerar outra). Supabase (conta "Emanuel Silva 03", NÃO a da tropamidias): provedor Google ligado; Site URL estava `http://localhost:3000` e passou a `https://www.manuflow.site` (link de e-mail caía no localhost); redirecionamentos `https://manuflow.site`, `https://manuflow.site/**`, `https://www.manuflow.site/**`, `https://pie-plataforma02.vercel.app/**`. Nada disso mora em arquivo do repositório — é painel. Pôr logo no app do Google obriga verificação.

## 15/12/2026 — Caixinha de confirmação (Cloudflare Turnstile) no login

- Widget "ManuFlow login" na conta Cloudflare do perfil Emanuel Comercial; modo Gerenciado;
  hostnames `manuflow.site` (cobre www) e `pie-plataforma02.vercel.app`.
- Chave do site (pública) fica em `src/components/auth/turnstile.tsx`. A chave secreta existe
  só no Supabase → Authentication → Attack Protection (Captcha ligado, provedor Turnstile).
- Vale para entrar com senha, criar conta e "esqueci a senha". Google não passa pela caixinha.
- Conferido: pedido de senha sem token volta `captcha_failed`.
- Efeito colateral: qualquer script que faça login por senha direto na API (prints com a conta
  `teste-visual`) passa a falhar — precisa logar via navegador ou por chave de serviço.
- Novo domínio → adicionar o hostname no widget da Cloudflare, senão a caixinha dá erro.
