# Decisões do Emanuel que não estão no código

Até 22/12/2026 isto morava só na memória local do Claude, presa à pasta antiga
(`pie-plataforma`). Trazido para cá para não se perder ao trocar de pasta ou de agente.
Repositório é público: nada de segredo aqui.

## Objetivo do ManuFlow: aprender, não lucrar (15/12/2026)

O ManuFlow não é feito agora para ganhar dinheiro. O objetivo é **aprender fazendo**:
programação, perfil no Instagram, vídeos. O quiz é a ideia fundadora (ver
`PLANO-PUBLICO.md`); quiz e notícias **não** são desvio do núcleo.

**Como aplicar:** avaliar o trabalho pelo plano dele e pelo que ele aprende, não por
tração ou receita. Antes de opinar sobre rumo do produto, reler `PLANO-PUBLICO.md`.

## Aparência: só o menu muda (15/12/2026)

Três modos — **Branco | Preto | Grafite** — que trocam **só a barra lateral**; o conteúdo
fica sempre no papel claro. Ele rejeitou escuro de tela inteira (azul-marinho e grafite).
Não reintroduzir escuro de tela inteira nem tom azulado no menu. Mudança de cor sempre com
prévia antes.

## Roteiro de lançamento (combinado em 15/12/2026)

1. Terminar as abas da Estratégia sem defeito.
2. Varredura de segurança e LGPD. Ele pediu bloquear o F12: explicar que não protege nada
   (view-source e curl continuam) — a proteção é no servidor. Se insistir, fazer só como
   dissuasão, avisando a limitação.
3. Instagram com vídeos de IA (feito a partir de 15/12; fábrica em
   `C:\Users\Emanuel Silva\videos-ia`, com notas próprias no `AGENTS.md` de lá).
4. Ads a partir de 16/12/2026.

## Pagamento — PAUSADO (15/12/2026, "depois vamos para essa parte")

Doação por Pix e planilha a R$ 67,00 pela conta Asaas dele, recebendo no CPF. Código no
ramo `pagamento-asaas`: migração 0063 **NÃO aplicada** (aplicar só com aprovação dele),
rotas `/api/planilha` e `/api/asaas/webhook`, botão com Pix. Falta dele: chave da API em
`.env.asaas.local` e no servidor, chave Pix aleatória no Asaas. **Não mesclar no `main`
antes da migração aplicada:** a trava do CSV bloquearia todo mundo.

## Checklist de segurança fica FORA do Git

`previas/SEGURANCA-checklist.md` (cópia em `Desktop\ManuFlow prévias`). Lista de falhas
abertas não pode ir para repositório público. Atualizar a cada falha achada ou corrigida e
recopiar para o Desktop. Em 15/12 as migrações 0064 e 0065 aguardavam autorização.

## Chrome: perfil certo para Vercel e GitHub

Vercel (`emanuel-02/pie-plataforma02`) e GitHub (`emanueltropamidias-cell`) só no perfil
"Emanuel" do Chrome = pasta `Profile 3` (há outro "Emanuel", Profile 5 — não confundir):
`"C:\Program Files\Google\Chrome\Application\chrome.exe" --profile-directory="Profile 3" <url>`.
Cloudflare do ManuFlow: perfil "Default" (ver DIARIO).
