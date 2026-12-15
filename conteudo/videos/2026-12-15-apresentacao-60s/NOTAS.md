# 2026-12-15 · Apresentação do ManuFlow (60 s)

- **Formato:** Reels vertical 1080×1920, 30 qps, 60,5 s · narração `pt-BR-ThalitaMultilingualNeural` (Edge, grátis) · legenda queimada
- **Visual:** identidade de 10/12/2026 (papel `#e4e1da`, petróleo `#004243`, Inter Tight) · animação em HTML renderizada quadro a quadro (puppeteer + FFmpeg)
- **Imagens:** os prints de `public/sobre/` (mapa de MG, bairros de BH, Evolução e Oportunidades recortados só no mapa). Ficaram de fora `busca.jpg` e `redes.jpg` porque mostram nome e partido de político real: o perfil é neutro.
- **Fonte do texto:** a página `/sobre`. Nenhum número no vídeo.
- **Arquivos de trabalho (fora do git):** `C:\Users\Emanuel Silva\videos-ia\manuflow-60s` (`cenas.json`, `video.html`, `render.mjs`, `render-par.mjs`)
- **Saída:** `Desktop\Videos IA\manuflow-apresentacao-60s.mp4`

## Roteiro

| Cena | Narração | Na tela |
|---|---|---|
| gancho | Você sabe onde estão os votos da sua cidade? | Texto sobre petróleo, contorno do Brasil |
| marca | Esse é o ManuFlow: os dados oficiais das eleições, do jeito que qualquer pessoa entende. | Pino + ManuFlow |
| busca | Escolha um candidato. Qualquer um, de qualquer partido: de vereador a presidente. | Campo de busca e cargos (desenhados, sem nomes) |
| mapa | Cada cidade aparece pintada pela votação… onde a pessoa é forte. | `mapa.jpg` |
| cidade | Clicou na cidade, entrou nela: bairro por bairro, até a escola onde as pessoas votaram. | `cidade.jpg` |
| evolucao | Compare duas eleições. Verde é onde o voto cresceu. Vermelho, onde caiu. | `evolucao.jpg` (só o mapa) |
| oportunidades | E descubra onde ainda tem voto em jogo: muito eleitor, e pouco voto. | `oportunidades.jpg` (só o mapa) |
| fonte | Tudo vem do TSE e do IBGE… 2022, 2024 e 2026, no Brasil inteiro. | Brasil por estados + anos |
| cta | ManuFlow. Consultar é de graça. Crie a sua conta: o link está na bio. | Logo e botão (sem "uma empresa Opifex", a pedido em 15/12) |

## Pendências

- Trilha resolvida na versão 2 (abaixo).
- Link da bio ainda é `pie-plataforma02.vercel.app`.

## Versão 2 (motion), 15/12/2026

- Pedido do Emanuel: mais motion, música de fundo e sem "uma empresa Opifex".
- Motion: transição de empurrão com mola, títulos palavra a palavra, prints em 3D, Brasil se desenhando, legenda que acende a palavra falada, fundo com grade e luzes.
- Música: "Inspired", Kevin MacLeod (incompetech.com), CC BY 4.0. **O crédito vai na legenda do post.** Abaixa sozinha quando a voz fala.
- Saída: `Desktop\Videos IA\manuflow-60s-motion.mp4`
- Voz continua a do Edge: o serviço grátis recusa SSML (pausa, tom, ênfase). Entonação natural depende da voz do Gemini (chave do Google AI Studio).
- Skill do Remotion (`remotion-dev/skills`) avaliada; a instalação foi barrada pela permissão do Claude Code. Licença do Remotion: grátis até 3 funcionários.
