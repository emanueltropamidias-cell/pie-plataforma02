# ManuFlow — dados eleitorais abertos

Plataforma pública de dados eleitorais do Brasil, desenvolvida por Emanuel Rodrigues Silva.
Resultados, quociente, histórico, custo do voto e gastos de campanha, a partir dos dados abertos
do TSE.

Produção: **https://manuflow.site** (Vercel) · plano do produto em [.agents/PLANO-PUBLICO.md](.agents/PLANO-PUBLICO.md)

## Stack

| Camada | Tecnologia |
|---|---|
| Framework | Next.js 16 (App Router, React 19) |
| Contas e banco | Supabase (Postgres + Auth) |
| Arquivos da eleição | Cloudflare R2 (`manuflow-eleicao`), gerados de `cdn.tse.jus.br` |
| Mapa | d3-geo (malhas em `public/malhas/`) |
| IA | Anthropic Claude (perguntas sobre os dados) |

## Rodando localmente

```bash
npm install
npm run dev     # http://localhost:3000
```

`.env.local` na raiz (o `.gitignore` bloqueia `.env*`):

```bash
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
SUPABASE_SERVICE_ROLE_KEY=     # excluir conta (Configurações)
NEXT_PUBLIC_ELEICAO_URL=       # endereço público do R2 com os arquivos da eleição
NEXT_PUBLIC_SITE_URL=          # padrão https://manuflow.site
NEXT_PUBLIC_CONTATO_EMAIL=     # canal LGPD mostrado em /privacidade
ANTHROPIC_API_KEY=             # opcional: perguntas por IA
META_ACCESS_TOKEN=             # opcional: coleta das redes sociais dos políticos
IG_CONSULTA_ID=
CRON_SECRET=
```

## Rotas

| Rota | O que é |
|---|---|
| `/estrategia` | Dados eleitorais: mapa, resultados, quociente, histórico, gastos, comparar |
| `/estrategia/redes` | Redes sociais dos políticos |
| `/candidato/[id]` | Página pública de cada candidatura (indexável, com sitemap) |
| `/config` | Conta e aprovação de usuários (admin) |
| `/privacidade` | Política de privacidade |

## Dados da eleição

Os arquivos por candidato e por estado são gerados dos CSVs do TSE e sobem para o R2:

```bash
node scripts/gerar-eleicao-arquivos.mjs   # gera em .cache/
node scripts/gerar-eleicao-extras.mjs     # receitas, despesas, eleitorado
node scripts/subir-eleicao-arquivos.mjs   # envia para o R2 (credenciais em .env.r2.local)
```

SQL no banco: `node scripts/rodar-sql.mjs <arquivo> --candidato=manuflow --confirmo=manuflow`.
Estrutura do banco: `supabase/migrations/0000_base.sql` (gerada por `scripts/gerar-base.mjs`).

## Convenções

- Código, comentários e interface em **português**.
- Next.js 16 muda APIs em relação a versões anteriores — consultar `node_modules/next/dist/docs/`
  antes de escrever código (ver [AGENTS.md](AGENTS.md)).
- Regras de trabalho em `.agents/rules/`.
