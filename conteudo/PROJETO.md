# PROJETO — Manuflow

> Contexto de **conteúdo** do Manuflow para o setor Criação de Vídeo da Opifex (processo: `~/Desktop/V.E.R.T.U.S/architecture/pop_setor_estudio.md`). O contexto técnico do produto continua em `AGENTS.md` e `.agents/` (raiz deste repositório). O que não está aqui, o setor pergunta; nada é inventado. Campo sem resposta = "a definir".

## 1. O que é
- **Projeto:** Manuflow (antigo PIE) · **id:** manuflow · **aberto em:** 2026-10-22
- **Em uma frase:** plataforma de inteligência eleitoral que reúne num só lugar a rede de lideranças, o mapa eleitoral (Brasil → estado → município), o placar de metas e a gestão do tráfego pago de uma campanha. Fonte: `README.md`.
- **O que a plataforma mostra hoje (prints em `referencias/`):** mapa do Brasil com Câmara (513) e Senado (81) e os maiores colégios eleitorais; calor da votação por município, redutos e "votos sem liderança cadastrada"; comparação de candidatos por ano, estado e cargo.
- **Origem:** nasceu como plataforma da pré-campanha de Talita Oliveira (BA); está preparada para instalar para outros candidatos.
- **Marca-mãe:** "Manuflow, uma empresa Opifex" (`vertus.md`, Seção 7).
- **Origem do nome (Emanuel, 15/12/2026):** surgiu de uma brincadeira: as pessoas deram o nome brincando, e ele gostou. Não inventar outra origem. Leitura que pode ser usada por cima, sem dizer que é a origem: "Manu" = mão em latim (corpo a corpo, de mão em mão); "Flow" = o fluxo dos votos pelo território. Frase candidata: "Voto tem endereço."
- **Objetivo dos vídeos (decidido em 15/12/2026):** volume de visualizações no orgânico para atrair gente a conhecer e usar o ManuFlow. Fórmula: vídeo 100% IA sobre um assunto de política → no fim, chamada para conhecer o ManuFlow.

## 2. Para quem
- **Público:** a definir (candidatos, coordenadores de campanha, consultores políticos, eleitores?)
- **O que essa pessoa quer / teme:** a definir

## 3. Canais e ritmo
| Canal | Perfil | Frequência | Duração |
|---|---|---|---|
| Instagram Reels | @manuflow.oficial | 3 por dia (meta do `plano_vertus.md`) | a definir |

## 4. Voz e tom
- **Tom:** a definir
- **Narração:** voz neural grátis do Edge (`pt-BR-FranciscaNeural` / `pt-BR-AntonioNeural`), gerada por `C:\\Users\\Emanuel Silva\\videos-ia\\voz.mjs`. A voz do macOS saiu com o Mac.
- **Palavras e assuntos proibidos:** a definir (tema político: decidir se o perfil toma lado ou se fica neutro)

## 5. Marca
- **Fonte da verdade:** `src/app/globals.css` (bloco "IDENTIDADE MANUFLOW", 20/10/2026) e `src/app/layout.tsx`. Se mudar lá, vale para os vídeos.
- **Resumo (22/10/2026):** azul elétrico `#3b6cff` (tema); modo escuro padrão com fundo `#080b14` e cartões `#111727`; modo claro com menu preto. Fontes: **Inter** no texto e **Sora** em títulos e números.
- **Logo:** "**Manu**Flow" (Manu em negrito, Flow fino) com o ícone "M"; `conteudo/referencias/logo.png`. Subtítulo: "Plataforma de Inteligência".
- **Assinatura no fim do vídeo:** nenhuma. Emanuel pediu em 15/12/2026 para tirar "uma empresa Opifex" dos vídeos.
- **Chamada (CTA):** fechar todo vídeo convidando a conhecer o ManuFlow (link na bio). Texto exato e endereço a definir: hoje o site é `pie-plataforma02.vercel.app`, que não serve de vitrine.

## 6. Formatos que o projeto usa
- `apresentacao-produto` (`~/Desktop/V.E.R.T.U.S/estudio/formatos/apresentacao-produto/FORMATO.md`): mostrar a plataforma com prints reais.

## 7. Regras do projeto
- **Só ferramentas gratuitas** (decisão de 15/12/2026): imagem no Google AI Studio, animação nos créditos grátis do Higgsfield (operado pelo agent-desktop), voz do Edge, montagem no FFmpeg.
- **Nada de rosto ou voz de político real gerado por IA.** Deepfake de político é proibido pela Justiça Eleitoral e derruba o perfil. Político real só em foto de fonte oficial e com decisão do Emanuel.
- Marcar no Instagram que o conteúdo é feito com IA.
- Números e dados eleitorais só da plataforma ou de fonte oficial (TSE, Câmara, Senado), conferidos pelo checador.
- **Rosto de político real:** os prints de candidatos mostram fotos reais; usar em post público só com decisão do Emanuel (risco de direito de imagem). Até lá, desfocar.

## 8. Referências
- Vídeos que o Emanuel gosta: a definir
- Material: `conteudo/referencias/` (logo e prints de 2026-10-22, fora do git)
- Vídeos feitos: `conteudo/videos/<AAAA-MM-DD>-<tema>/` (`material.json` + `NOTAS.md`; o MP4 fica fora do git)

## 9. Aprendizados (ajustes que viraram regra)
- 2026-12-15 · **Perfil do Instagram definido (@manuflow.oficial):** nome "ManuFlow | Política em dados"; bio "Política se estuda. Se aprende. Se faz. / Inteligência política, sem lado." + link com título "Conheça a ManuFlow" (clean, sem emoji; no ar em 15/12). A bio dá o tom e não lista o que a plataforma faz: o perfil vai tratar de notícias, políticos e dados, e os vídeos institucionais é que explicam. "Voto tem endereço" fica como frase de vídeo sobre a parte de dados.
- 2026-12-15 · **Foto de perfil definida:** fundo papel claro com textura, Brasil inteiro em traço petróleo, pino petróleo no centro com a ponta em Brasília (neutro). Arquivo: `Desktop\Videos IA\foto-perfil-instagram-FINAL.png`; fonte em `C:\Users\Emanuel Silva\videos-ia\perfil\v2\papel-mapa.html` (versão 8).
- 2026-12-15 · **Vídeo de 60 s com motion aprovado ("ficou perfeito") e escolhido como o primeiro post.** Vira o modelo dos próximos: `C:\Users\Emanuel Silva\videos-ia\manuflow-60s` (video.html + render-par.mjs). Próximo: mesmo formato falando das outras atividades da plataforma.
- 2026-12-15 · Emanuel definiu objetivo, canal e a fórmula assunto político → CTA ManuFlow. Ainda aberto: se o perfil toma lado.
- 2026-10-22 · Contexto de conteúdo trazido do V.E.R.T.U.S para cá; a cor que eu tinha tirado dos prints (`#2f5bea`) estava errada: a oficial é `#3b6cff`.
- 2026-10-22 · Primeiro vídeo (apresentação, 25 s) aprovado como "não ficou ruim para um primeiro": prints em cartão com movimento lento funcionam.
