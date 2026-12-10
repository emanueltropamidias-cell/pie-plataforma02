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
No site `manuflow.site`, **sem login**, no celular e no computador. Ver tudo é grátis. Baixar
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

## Decisões em aberto

- O que é da campanha da Talita (CRM, lideranças, atendimento, tráfego, base, gabinete):
  **esconder** (código guardado) ou **apagar**?
- O site público substitui a área logada atual, ou as duas convivem (público + área da
  equipe)?
- Doação e planilha: em nome de quem (CPF ou CNPJ)? Qual meio de pagamento?
- Quando houver cobrança: passar a Vercel para o plano Pro (US$ 20/mês).

## Fases (rascunho — o Blueprint só vale depois da Visão aprovada)

1. **Site público só com a Estratégia** — página inicial com busca, sem login, o resto fora
   do menu. Prévia antes de publicar.
2. **Quiz das votações reais** — resultado grátis + imagem para compartilhar.
3. **Páginas de cidade e rankings** — custo por voto, puxadores de legenda, eleitos com menos
   votos; visitantes pelo Google.
4. **Doação e planilha de R$ 67.**

Ideias de abas, ainda sem fase: Início (busca), Candidato (já existe em `/candidato/[id]`),
Sua cidade, Quociente, Rankings, Comparar, Partidos, Quiz, Doe, Sobre os dados.
