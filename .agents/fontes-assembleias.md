# Fontes: assembleias legislativas (26 estados + DF)

Levantado em 16/12/2026 abrindo cada site, sem confiar só em documentação. Objetivo:
alimentar o "Quem é" do perfil do político com biografia, mandatos, comissões e projetos
de deputados estaduais (atuais e ex-deputados).

## Por tipo de acesso

**API pronta (dados estruturados, melhor caminho)**
- **MG** — `dadosabertos.almg.gov.br/api/v2/deputados/<id>?formato=json` (naturalidade, filiação, legislaturas, comissões). Lista: `/ws/deputados/em_exercicio`.
- **SAPL** (sistema do Interlegis, mesma API em todas): `https://<host>/api/parlamentares/parlamentar/` tem campo `biografia`; `/api/materia/materialegislativa/` tem os projetos.
  - AM `sapl.al.am.leg.br` (67 parlamentares, 49 com biografia)
  - PB `sapl3.al.pb.leg.br` (168)
  - RO `sapl.al.ro.leg.br` (221)
  - PI `sapl.al.pi.leg.br` (inclui ex-deputados históricos, biografia longa)
  - MA tem SAPL antigo em `sapl.al.ma.leg.br:8080`, que não respondeu.

**Site com página de biografia por deputado (ler o HTML)**
- **BA** — `al.ba.gov.br/deputados/ex-deputado-estadual/<id>` e legislatura atual; galeria de ex-deputados por legislatura (1ª a 19ª). Biografia oficial (Departamento de Pesquisa): formação, profissão, mandatos, filiação partidária, cargos e comissões. Projetos em DOIS sistemas com ids diferentes (`/atividade-legislativa/proposicoes?deputado=` antigo e `/atividade-legislativa-nova/...` novo) — ler os dois; listas paginadas.
- **PR** — `assembleia.pr.leg.br/deputados/perfil/<slug>` (biografia, leis, notícias).
- **RJ** — `alerj.rj.gov.br/Deputados/PerfilDeputado/<id>?Legislatura=<n>` (biografia, atuação, base histórica).
- **RN** — `al.rn.leg.br/deputado/<id>/<slug>`.
- **CE** — `al.ce.gov.br/deputados/<slug>`; há também PDF "deputados na história".
- **MT** — `al.mt.gov.br/parlamento/deputados/<id>/perfil`; existe `api.al.mt.gov.br` (não explorada).
- **ES** — `al.es.gov.br/Deputado/<Nome>` (nascimento, formação, mandatos, proposições).
- **SC** — `alesc.sc.gov.br/deputado/<slug>/` (biografia curta + proposições e pronunciamentos).
- **SE** — `aleselegis.al.se.leg.br/spl/parlamentar.aspx?id=<n>` (biografia, proposições, leis, frequência, mandatos).
- **MA** — `al.ma.leg.br/sitealema/deputado/<slug>/` (biografia em texto corrido).
- **TO** — `al.to.leg.br/perfil/parlamentar/<nome>/<id>` (biografia).

**Página de deputado sem biografia encontrada**
- GO `portal.al.go.leg.br/deputados/perfil/<id>` (legislatura e comissões; tem lista "fora de exercício").
- AP `al.ap.leg.br/pagina.php?pg=exibir_parlamentar&iddeputado=<n>` (projetos e comissões).
- RR `al.rr.leg.br/deputados-estaduais-2023/` e `/deputadoslegislaturas-anteriores/`.

**Resolvidos depois (16/12, 2ª rodada)**
- **SP** — API do portal: `legis-api-portal-prd.al.sp.gov.br/parlamentar-portal/` (todos, inclusive históricos, com `nuMatricula`) e `/biografia/<nuMatricula>` (`txHistorico` = biografia em HTML). Legislaturas: `/legislaturas/todos`.
- **PE** — `dadosabertos.alepe.pe.gov.br/api/v1/parlamentares/` (nomes) e `/api/v1/proposicoes/projetos/` (XML); perfil em `alepe.pe.gov.br/parlamentar/<slug>` (lista só aparece renderizada).
- **RS** — perfil em `ww4.al.rs.gov.br/deputados/<id>` (lista só aparece renderizada no navegador).
- **AC** — usa SAPL: `sapl.al.ac.leg.br`.

**Resolvidos na 3ª rodada (16/12, com pistas de outra IA, testados aqui)**
- **DF** — `cl.df.gov.br/todos-os-deputados` só mostra a lista renderizada (Chrome headless): itens `.busca-deputados__item`, links `/<slug>?legislatura=<n>` — TODOS os distritais, históricos inclusive. Perfil com biografia longa (ex.: `/agaciel-maia?legislatura=8`). Sitemap só traz o layout antigo (2011–2014). O site responde 429 se pedir rápido: ir devagar.
- **PA** — lista por DevExpress CardView; os ids estão no HTML renderizado (`'keys':['1024',...]`, 41 atuais) e o perfil é `alepa.pa.gov.br/Institucional/Deputado/<id>` (biografia: naturalidade, idade, formação). Ex-deputados: não verificado.
- **MS** — perfil em `al.ms.gov.br/Deputados/Visualizar/<id>` (achado por busca; mandatos, formação, comissões). Lista: não achada ainda — enumerar ids.
- **AL** — SAPL em `sapl.al.al.leg.br`: API `/api/parlamentares/parlamentar/` (132 parlamentares, 46 com biografia).

## Placar

**27 de 27 com fonte.** Biografia: MG, SAPL (AM PB RO PI AC AL), SP, PE, DF, PA, MS e páginas de BA PR RJ RN CE MT ES SC SE MA TO RS. Sem biografia (só mandato/projetos): GO, AP, RR.

## Cuidados

- Ligar a pessoa do TSE à da assembleia pelo nome é frágil (nome de urna ≠ nome civil;
  BA grava o nome de casada: "Talita Santos de Oliveira Peixoto"). Casar por nome civil
  normalizado + UF + legislatura, e conferir quando houver mais de um candidato.
- Guardar o texto obtido com o link da fonte; o "Quem é" cita a fonte em cada bloco.
- Sites mudam sem aviso: cada leitor precisa falhar em silêncio (sem biografia) e não
  derrubar a página.

## TSE — propostas de governo (achado em 16/12/2026)

Não estão no pacote "candidatos" do portal, mas existem no CDN, um zip por UF e ano:
`https://cdn.tse.jus.br/estatistica/sead/odsele/proposta_governo/proposta_governo_<ANO>_<UF>.zip`
(UF = `BR` para presidente; não há zip sem UF). Dentro: `<UF>/<ANO><UF><SQ_CANDIDATO>.pdf`
+ `leiame.pdf`. Conferido: 2022_BR (14 arquivos, 16 MB), 2022_BA (16 MB), 2026_BA (14 MB),
2026_BR (18 MB), 2024_AC (62 MB), 2024_BA (850 MB — todos os prefeitos do estado).
O SQ no nome do arquivo liga ao candidato. São PDF: precisa extrair o texto para resumir.
Pista vinda de outra IA consultada pelo Emanuel (prints ilegíveis de tão pequenos); endereço testado aqui.

## Projetos de lei (levantado em 16/12/2026, 4ª rodada)

Ligados em `projetosAssembleias` (scripts/gerar-mandatos.mjs), que junta os projetos à
pessoa da fonte da biografia pelo nome:
- **SC** — `portalelegis.alesc.sc.gov.br/proposicoes/processo-legislativo?iniciativa=<slug do perfil>&tipoPropositura=1|2|7&arquivados=1&page=` (HTML, 10 por página).
- **AP** — `elegis.al.ap.leg.br/portal/proposicoes?origem=<nome>&tipo_proposicao=1|2|4&status=&page=`; status 3 (Sancionado) e 16 (Promulgada) = virou lei.
- **SE, GO, ES** — o mesmo SPL: `<base>/consulta-producao.aspx?tipo=<t>&autor=<a>`; 100 por página por postback (`ddl_ItensExibidos`), depois `lbNext`. Bases: `aleselegis.al.se.leg.br/spl/`, `alegodigital.al.go.leg.br/spl/`, `www3.al.es.gov.br/spl/`. Em SE e GO os tipos e o código de autor vêm do perfil (`parlamentar.aspx?id=`); no ES, de `consulta-autor.aspx` (PL = 5, PLC = 4).
- **CE** — `www2.al.ce.gov.br/legislativo/proposicoes/busca_nova.php?descricao=1|4|5&nome=30_legislatura|31_legislatura&opcao=D|T&escolha=autor&pesquisa=<nome em base64, tirado do perfil>&pagina=`; a coluna "Lei" traz o número da lei.
- **RN** — API `api-transparencialegislativa.al.rn.leg.br/elegis-api-transp-legislativa/processo?pagina=&tamanhoPagina=1000` (JSON; `informacaoLei` = virou lei).
- **MA** — API `alemalegis.al.ma.leg.br/api/v1/public/legislative-matter/filter/access?page=&size=1000` (JSON; `legalNorms` = virou lei). O SAPL antigo (`sapl.al.ma.leg.br`) está com certificado vencido.
- **TO, RR** — SAPL (`sapl.al.to.leg.br`, `sapl.al.rr.leg.br`), na fonte `sapl`. RR passa a ter deputados (antes não tinha fonte).

Sem projetos, e por quê:
- **PR** — `consultas.assembleia.pr.leg.br` exige reCAPTCHA na API (`/api/public/proposicao`).
- **MT** — `al.mt.gov.br/proposicao` atrás de verificação anti-robô (Cloudflare Turnstile).
- **MS** — `sgpl.consulta.al.ms.gov.br/sgpl/sgpl-api/public/...` responde 403.
- **PA** — busca em DevExpress por callback (`/Legislativo/CardViewProposicoes`); não tentado.
- **RJ** — Lotus Notes derruba a conexão.
- **DF, RS** — sites bloqueando ou fora do ar nesta rodada.
