# Plano — ManuFlow público

Método: `.agents/rules/06-vlaeg.md`. Este arquivo é o `task_plan` do protocolo: fases,
objetivos e checklists. O que foi feito vai no `DIARIO.md`, não aqui.

**Estado:** etapa **V (Visão)** em andamento — respostas de descoberta aguardando o Emanuel.
Nenhum código de fase nova antes da Visão aprovada.

## V — As 5 perguntas de descoberta

Pré-preenchidas em 10/12/2026 com o que o Emanuel disse na conversa. `[A CONFIRMAR]` até ele
validar.

### 1. Estrela-guia — qual é o resultado único desejado?
**Audiência.** Um site público e gratuito de dados eleitorais do Brasil que as pessoas
procurem, usem e compartilhem. Monetizar não é objetivo agora. `[A CONFIRMAR]`

Origem da ideia: um anúncio de quiz "qual é o seu partido" que cobrava para mostrar o
resultado. Muita gente foi até o fim (interesse existe) e reclamou da cobrança (o paywall
irritou, não o tema).

### 2. Integrações — que serviços externos? As chaves estão prontas?
| Serviço | Para quê | Estado |
|---|---|---|
| Cloudflare R2 | arquivos de eleição (2022/2024/2026) | pronto, testado 10/12 |
| Supabase (`hnelwggx…`, grátis) | contas, doações, o que precisar de banco | pronto, testado 10/12 |
| Vercel (`emanuel-02`, Hobby) | hospedagem | pronto — Hobby **não permite uso comercial** |
| Domínio `manuflow.site` (Hostinger) | endereço público | DNS apontado em 10/12, propagando |
| TSE (dados abertos) | fonte dos votos, gastos, candidatos | funcionando |
| Câmara dos Deputados (dados abertos) | votações nominais, para o quiz | **não testado** |
| Meio de pagamento (Pix) | doações e planilha de R$ 67 | **não escolhido** |
`[A CONFIRMAR]`

### 3. Fonte da verdade — onde vivem os dados primários?
Dados abertos do TSE, regerados por `scripts/gerar-eleicao-*.mjs` e servidos do R2. Para o
quiz, votações nominais da Câmara. Nada digitado à mão. `[A CONFIRMAR]`

### 4. Entrega — como e onde chega o resultado?
No site `manuflow.site`, **com login obrigatório** (decisão do Emanuel em 10/12/2026: "até para ter um controle"), no celular e no computador. Ver tudo é grátis para quem tem conta. Baixar
os dados em planilha custa **R$ 67,00**, explicado como incentivo ao projeto. Aba de
**doação**. `[A CONFIRMAR]`

### 5. Regras de comportamento — como o site age e o que não faz?
Propostas, a confirmar uma a uma:
- Resultado de quiz **nunca** cobrado.
- **Neutro**: nenhuma tela toma lado; perguntas do quiz vêm de votações reais e públicas.
- Opinião política é **dado sensível** (LGPD): resposta de quiz calculada no aparelho da
  pessoa e não guardada, ou guardada só anônima e com consentimento.
- Tudo que custa por uso (IA da aba Perguntar) tem limite ou fica fora do público.
- Linguagem para cidadão comum, não para consultor político.
- Página de "sobre" dizendo de onde vem cada dado e que os dados do TSE são públicos — a
  cobrança é pelo trabalho de organizar.
`[A CONFIRMAR]`

## Estrutura definida pelo Emanuel (10/12/2026)

Plataforma com **menu lateral** e seis áreas, como a área logada de antes:

1. **Sobre o ManuFlow**
2. **Dados Eleitorais** — o que a Estratégia já tem: quociente, histórico/trajetória, valor do
   voto, gastos, comparar, mapa, partido
3. **Redes sociais dos políticos** (saiu do menu em 15/12/2026: as redes ficam no Perfil; `/estrategia/redes` segue no endereço pelo acompanhamento de MG)
4. **Quiz político**
5. **Últimas notícias**
6. **Notícias da minha cidade**

**Público:** pessoas comuns que gostam de política, assessores, parlamentares e
estrategistas. Toda tela precisa servir aos dois níveis: leitura rápida para o cidadão,
profundidade (filtros, planilha) para o profissional.

**Modelo:** audiência primeiro. Ver tudo é grátis; doação; planilha para baixar a R$ 67,00
como incentivo ao projeto. Sem monetização além disso por agora.

### Referências levantadas (10/12/2026)
- Quiz: Wahl-O-Mat (Alemanha; 38 teses, concordo/neutro/discordo, "não é recomendação de
  voto"), Bússola Eleitoral (BR; mapa de proximidade, só candidatos que responderam), Match
  Eleitoral (Folha/Datafolha, estilo "Tinder").
- Votações: Radar do Congresso (Congresso em Foco) e Basômetro (Estadão) — governismo de
  cada deputado a partir das votações nominais.
- Redes: Índice de Popularidade Digital da Quaest (0 a 100; alcance, engajamento,
  mobilização).
- Cidade: Atlas da Notícia (Projor) — censo de veículos locais por município e "desertos de
  notícias".

## Decisões em aberto

- O que é da campanha da Talita (CRM, lideranças, atendimento, tráfego, base, gabinete):
  **esconder** (código guardado) ou **apagar**?
- Doação e planilha: em nome de quem (CPF ou CNPJ)? Qual meio de pagamento?
- Quando houver cobrança: passar a Vercel para o plano Pro (US$ 20/mês).

## Fases (rascunho — o Blueprint só vale depois da Visão aprovada)

1. **Site público só com a Estratégia** — página inicial com busca, atrás do login, o resto fora
   do menu. Prévia antes de publicar.
2. **Quiz das votações reais** — resultado grátis + imagem para compartilhar.
3. **Páginas de cidade e rankings** — custo por voto, puxadores de legenda, eleitos com menos
   votos; visitantes pelo Google.
4. **Doação e planilha de R$ 67.**

Ideias de abas, ainda sem fase: Início (busca), Candidato (já existe em `/candidato/[id]`),
Sua cidade, Quociente, Rankings, Comparar, Partidos, Quiz, Doe, Sobre os dados.

## Lista de próximas áreas e melhorias (pedidos do Emanuel)

- **Aba Notícias** (pedido em 15/12/2026; etapa 1 no ar em 15/12: `/noticias` com 16 feeds RSS
  testados, título + resumo + link, nunca texto inteiro; filtro por tema, estado, veículo e busca;
  coluna de checagens (Lupa, Estadão Verifica); cache de 10 min, sem cron). Próximas etapas, na
  ordem combinada: (2) notícia ligada ao político e ao partido — reconhecer nomes da base e mostrar
  no Perfil e na página do partido; (3) mesmo assunto agrupado entre veículos + agenda do Congresso
  (APIs da Câmara e do Senado); (4) seguir político e resumo por IA (custo por uso; Emanuel pediu
  para deixar a IA por último). Mais portais regionais por estado conforme acharmos feed que funcione.
- **Aba Partidos** (pedido em 15/12/2026; etapa 1 no ar em 15/12: vitrine `/partidos` com a régua,
  tamanho, extintos; página `/partidos/[sigla]` com evolução 2010–2026, mapa, origem, quem
  chegou e saiu, eleitos de 2026. Etapa 2 em 15/12: busca + grade de logos na vitrine, régua
  contínua 0–10, mapa na cor do partido, estatuto (link da página do TSE + “O que é o estatuto”;
  PCdoB, Novo e Agir sem endereço próprio, caem na lista geral) e federações de 2026. Faltam: filiados, fundo partidário e eleitoral, fundação,
  presidente, e programa/estatuto resumidos) — todos os partidos do Brasil, cada um com página
  própria: logo, número, nome, fundação, o que virou (fusões e trocas de nome), ideais e
  doutrina, estatuto e programa, posição entre esquerda e direita, presidente, quantos
  eleitos tem e onde, e a lista dos seus políticos. Já existe a base em
  `src/lib/partidos.ts` (número, cor, logo, sucessão, nota do estudo Bolognesi, Ribeiro e
  Codato 2023). Estatuto e programa: publicados pelo TSE (página de cada partido em
  tse.jus.br) — ler e resumir citando o documento, nunca opinar. A ideologia segue a
  mesma regra do Quem é: fonte citada, nada classificado pelo ManuFlow.
- **Bandeiras, feitos e premiações no Perfil** (pedido em 15/12/2026) — deputados federais e
  senadores pelas APIs da Câmara e do Senado (frentes parlamentares, temas dos projetos,
  leis aprovadas, liderança e comissões); premiações só com fonte (Wikipedia/Wikidata).
  Para os demais, sem fonte pública: avaliar o próprio político preencher, com selo
  "informado pelo candidato".
