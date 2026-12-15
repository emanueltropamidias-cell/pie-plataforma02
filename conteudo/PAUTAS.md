# Série diária: política explicada (vídeos virais)

Decidido em 15/12/2026: um vídeo por dia explicando um assunto de política, para crescer no
orgânico. No fim de cada um: pedir para curtir, seguir e comentar, e chamar para conhecer o
ManuFlow. O engajamento da série é o que traz gente para a plataforma.

## Como cada vídeo é feito

- **Fábrica:** `C:\Users\Emanuel Silva\videos-ia\explicador`. Cada vídeo é uma pasta em
  `videos-ia\virais\<NN-tema>\` com um `cenas.json`. Um comando gera voz, animação, legenda,
  música e MP4:
  - prévia (uma foto por cena): `node ../../explicador/fazer.mjs . previa`
  - vídeo final: `node ../../explicador/fazer.mjs . final`, que copia para
    `Desktop\ManuFlow - Material\3 - Videos\Virais\`
- **Tipos de cena:** `gancho` (frase de impacto no escuro), `frase` (texto grande; `*palavra*`
  destaca), `conta` (A ÷ B = resultado, com contagem), `cadeiras` (cadeiras enchendo por
  grupo), `versus` (dois cartões lado a lado), `print` (tela da plataforma), `cta` (curte,
  segue, comenta + ManuFlow), `personagem` (boneco falando com balão).
- **Personagens (pedido do Emanuel, 15/12/2026):** bonecos desenhados em código, nunca pessoa real. Cada um escolhe pele, cabelo (curto, lateral, longo, coque, cacheado, careca), roupa (terno com gravata, camiseta, blusa), óculos e barba. A expressão muda na cena: no `versus`, quem perde fica triste e quem ganha sorri.
- **Cores livres:** a série não precisa seguir a identidade da plataforma. Cada vídeo pode ter `tema` próprio no `cenas.json`. O 01 usa creme, azul-marinho, coral e amarelo.
- **Regras da série:**
  - 35 a 55 s, uma ideia por vídeo, e o gancho nos 2 primeiros segundos;
  - terminar com pergunta, que puxa comentário;
  - **neutro**: nenhum partido ou político citado como bom ou ruim, e sem rosto ou voz de
    político real;
  - exemplo com número inventado sempre marcado como "exemplo";
  - fato só com a lei ou a fonte oficial ao lado (coluna "Base" abaixo), conferido antes de
    gravar;
  - marcar no Instagram que o vídeo é feito com IA;
  - crédito da música na legenda.

## Legenda padrão do post

```
<pergunta do gancho>
<uma linha resumindo a resposta>
Comenta aí: <pergunta do fim> 👇
Segue @manuflow.oficial pra entender política todo dia.
Dados de todas as eleições, de graça: link na bio.
Música: "Inspired" de Kevin MacLeod (incompetech.com) · CC BY 4.0
#politica #eleicoes #<tema> #manuflow
```

## Banco de pautas

Status: ✅ feito · ⬜ a fazer. "Conferir" = fato que precisa de número atualizado da fonte
antes de gravar.

| # | Gancho | O que explica | Base | Liga com o ManuFlow | Status |
|---|---|---|---|---|---|
| 1 | Teve mais votos e não foi eleito | Quociente eleitoral | Código Eleitoral, art. 106 a 108 | Selo "eleito por quociente" | ✅ |
| 2 | Votar nulo anula a eleição? | Mito: nulo e branco não contam como voto válido | Código Eleitoral, art. 106 e 224 (nulidade é por fraude, não por protesto) | Dados eleitorais | ⬜ |
| 3 | Eleito "por média": o que é isso? | Sobras: as vagas que o quociente não preenche | Código Eleitoral, art. 109; STF, fev/2024 | Selo "eleito por média" | ⬜ |
| 4 | Por que tem segundo turno na sua cidade e não na vizinha? | Segundo turno só acima de 200 mil eleitores | CF, art. 29, II e art. 77 | Mapa por cidade | ⬜ |
| 5 | Senador fica 8 anos. Por quê? | Mandato de 8 anos, renovação de 1/3 e 2/3 | CF, art. 46 | Perfil dos políticos | ⬜ |
| 6 | Seu estado tem mais deputados que o vizinho. Justo? | Mínimo de 8 e máximo de 70 por estado | CF, art. 45, §1º | Dados por estado | ⬜ |
| 7 | Quem decide quantos vereadores sua cidade tem? | Faixas pela população, de 9 a 55 | CF, art. 29, IV | Vereadores 2024 | ⬜ |
| 8 | Suplente: quem é e quando assume | Ordem de votação dentro do partido | Código Eleitoral, art. 112 | Selo "suplente" | ⬜ |
| 9 | Esquerda e direita: de onde vem isso? | Assentos da Assembleia na Revolução Francesa | História | Régua dos partidos | ⬜ |
| 10 | Federação partidária: casamento de 4 anos | Partidos que atuam como um só | Lei 14.208/2021 | Partidos do Brasil | ⬜ |
| 11 | O fim das coligações para vereador | Coligação proporcional proibida desde 2020 | EC 97/2017 | Partidos do Brasil | ⬜ |
| 12 | Cláusula de barreira: o partido que pode sumir | Desempenho mínimo para ter fundo e TV | EC 97/2017 (conferir a faixa do ano) | Partidos: eleitos por partido | ⬜ |
| 13 | Fundo eleitoral × fundo partidário | Para que serve cada um | Lei 9.096/1995; Lei 13.487/2017 | Gastos de campanha | ⬜ |
| 14 | Prefeito pode se reeleger quantas vezes? | Uma reeleição seguida | CF, art. 14, §5º | Trajetória do político | ⬜ |
| 15 | Voto obrigatório: até que idade? | Obrigatório dos 18 aos 70; facultativo aos 16, 17, acima de 70 e para analfabetos | CF, art. 14, §1º | Retrato do eleitorado | ⬜ |
| 16 | Não votou. E agora? | Justificativa, multa e o que fica bloqueado | Código Eleitoral, art. 7º | — | ⬜ |
| 17 | Ficha Limpa: quem não pode se candidatar | Inelegibilidade por 8 anos | LC 135/2010 | Ficha da candidatura | ⬜ |
| 18 | Como um projeto vira lei | Câmara, Senado, sanção ou veto | CF, art. 61 a 69 | Quiz (votações reais) | ⬜ |
| 19 | Medida provisória: a lei que já vale antes de votar | Vale 60 + 60 dias | CF, art. 62 | Quiz | ⬜ |
| 20 | Impeachment em 40 segundos | Câmara autoriza (2/3), Senado julga | CF, art. 51, 52 e 86 | — | ⬜ |
| 21 | Imunidade parlamentar não é "carta branca" | O que protege e o que não protege | CF, art. 53 | — | ⬜ |
| 22 | Para que serve o vice? | Substituir e suceder | CF, art. 79 | — | ⬜ |
| 23 | Zona e seção eleitoral: o endereço do seu voto | Como o voto é contado por local | Código Eleitoral | Mapa até a escola | ⬜ |
| 24 | Puxador de voto: um candidato elege vários | Efeito do quociente (sem citar nome) | Código Eleitoral, art. 108 (mínimo de 10% do quociente) | Simulador de chapa | ⬜ |
| 25 | Quantos partidos existem no Brasil? | Registrados no TSE (conferir número) | TSE, partidos registrados | Partidos do Brasil | ⬜ |
| 26 | O que faz um deputado estadual? | Assembleia Legislativa, leis do estado, fiscalização | CF, art. 27 | Deputados por estado | ⬜ |
| 27 | Margem de erro: por que a pesquisa "errou"? | Intervalo, não número exato | Estatística; registro no TSE (Lei 9.504, art. 33) | — | ⬜ |
| 28 | Como checar se uma notícia de política é falsa | Agências de checagem e fonte oficial | Agências (Lupa, Estadão Verifica…) | Checagem de fatos | ⬜ |
| 29 | Quem paga a campanha? | Doação de pessoa física, fundos, limites | Lei 9.504/1997 | Gastos de campanha | ⬜ |
| 30 | Bancada: o que é? | Grupos por tema que atravessam partidos (explicação neutra) | Câmara dos Deputados | Perfil dos políticos | ⬜ |
