# V.L.A.E.G. no ManuFlow

Em 10/12/2026 o Emanuel decidiu reestruturar o ManuFlow "do zero" como **site público de
dados eleitorais** e adotar o protocolo V.L.A.E.G. como método. O texto original está em
`.agents/vlaeg/protocolo-original.md`. Ele foi escrito para automações novas em Python. Esta
regra diz como ele se aplica aqui, num projeto Next.js que já roda.

## As cinco etapas, nesta ordem

| Etapa | Pergunta | Aqui |
|---|---|---|
| **V — Visão** | O que entra e o que sai? | As 5 perguntas de descoberta respondidas pelo Emanuel e o **formato dos dados** de cada tela definido em `.agents/PLANO-PUBLICO.md` **antes** de qualquer código da fase. |
| **L — Link** | Os fios estão ligados? | Testar cada serviço com chamada real (Supabase, R2, TSE, Câmara…) antes de construir em cima. Serviço quebrado para a fase. |
| **A — Arquitetura** | Quem faz o quê? | Ver as três camadas abaixo. |
| **E — Estilo** | Tá bonito? | Acabamento só depois de funcionar, e **prévia ao Emanuel antes de publicar** (já era a regra 02). |
| **G — Gatilho** | Roda sozinho? | Publicar (push no `main`), crons em `vercel.json`, e registrar a manutenção. |

**Nenhum código de uma fase nova começa sem a Visão dela aprovada no plano.** Correção de
defeito em produção não espera: segue as regras 00 e 01.

## As três camadas, traduzidas

- **Camada 1 — os POPs (o "como fazer")** = `.agents/rules/` e os comentários de topo de cada
  arquivo. Regra de ouro mantida: mudou a lógica, atualiza o texto antes do código.
- **Camada 2 — navegação** = o agente (Claude ou Gemini), que decide a ordem e chama as
  ferramentas.
- **Camada 3 — ferramentas** = `scripts/*.mjs` (JavaScript, não Python: é a linguagem do
  projeto e os scripts já existentes funcionam). Atômicos, testáveis, com saída que diz o que
  fez e o que NÃO fez.

## A memória do projeto NÃO é duplicada

O protocolo pede `gemini.md`, `task_plan.md`, `findings.md` e `progress.md`. Aqui cada um já
tem casa, e criar outra cópia violaria a regra 01 ("o mesmo fato em dois lugares sempre
desencontra"):

| O protocolo chama de | Mora em |
|---|---|
| `gemini.md` (constituição: esquemas, regras, invariantes) | `.agents/rules/` — o produto em `05-manuflow.md` |
| `task_plan.md` (fases, objetivos, checklists) | `.agents/PLANO-PUBLICO.md` |
| `findings.md` (descobertas, restrições) | `.agents/DIARIO.md`, seção **Armadilhas** |
| `progress.md` (feito, erros, testes) | `.agents/DIARIO.md`, seções **Em andamento** e **Feito** |
| `.tmp/` | `.cache/` (já no `.gitignore`) |
| `.env` | `.env.local` e `.env.<instalação>.local` — nunca no git |

## Loop de reparo

Quando algo quebra: ler o erro de verdade (log, stack trace), corrigir, testar com o dado
real e registrar o aprendizado nas **Armadilhas** do diário — ou no comentário do próprio
arquivo, se for dele. O mesmo erro não pode voltar pelo mesmo caminho.

## Pronto é quando está no ar

Uma fase só está concluída quando o resultado está publicado e conferido em produção, não
quando o código compila.
