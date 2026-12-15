// Os textos dos "?" da tela de Dados Eleitorais, num lugar só.
//
// Pedido de 10/12/2026: cada função explica o que faz, em português de quem
// não é especialista. Texto escrito aqui e só aqui: o mesmo conceito aparece em
// mais de uma tela (quociente, % dos válidos), e duas cópias desencontram.
//
// As regras do quociente seguem src/lib/quociente.ts (Código Eleitoral, arts.
// 106 a 109, Lei 14.211/2021 e a decisão do STF de fev/2024). Mudou a regra
// lá, muda o texto aqui.

export type TextoAjuda = { titulo: string; paragrafos: string[] };

export const AJUDA = {
  // ── Abas ──────────────────────────────────────────────────────────────────
  "aba-mapa": {
    titulo: "Mapa de votos",
    paragrafos: [
      "Mostra onde o candidato teve voto, município a município. Quanto mais escura a cor, mais voto.",
      "Clique numa cidade para ver o detalhe dela: zonas eleitorais, comparecimento e posição do candidato ali.",
    ],
  },
  "aba-eleicao": {
    titulo: "Disputa e quociente",
    paragrafos: [
      "Mostra a eleição inteira, e não só o candidato aberto.",
      "Para prefeito, governador, senador e presidente: quem ganhou, por quanto e onde cada um venceu.",
      "Para deputado e vereador: o quociente eleitoral, quantas cadeiras cada partido levou e onde o candidato ficou dentro da própria chapa.",
    ],
  },
  "aba-partido": {
    titulo: "Partido",
    paragrafos: [
      "A votação do partido do candidato no mesmo cargo e estado: a soma de todos os candidatos dele mais o voto na legenda.",
      "Serve para ver onde o partido é forte e comparar com o candidato. Onde o partido vai bem e o candidato não, há espaço para crescer.",
    ],
  },
  "aba-comparar": {
    titulo: "Comparar",
    paragrafos: [
      "Põe dois candidatos lado a lado, cidade a cidade: onde cada um é mais forte, as cidades em comum e quem venceu em cada uma.",
      "Também compara o mesmo candidato em duas eleições diferentes.",
    ],
  },
  "aba-trajetoria": {
    titulo: "Trajetória",
    paragrafos: [
      "Todas as candidaturas da mesma pessoa desde 2010, reconhecida pelo título de eleitor, mesmo quando mudou de cargo, partido ou nome de urna.",
      "De 2022 em diante cada candidatura traz os votos e abre no mapa. De 2010 a 2020 aparece só o registro do TSE: cargo, lugar, partido e resultado.",
      "Para ver onde ganhou ou perdeu voto de uma eleição para a outra, use a aba Evolução.",
    ],
  },
  "aba-evolucao": {
    titulo: "Evolução",
    paragrafos: [
      "Compara duas votações no mesmo território e mostra onde o voto cresceu e onde caiu: por cidade, por bairro e por local de votação.",
      "Por padrão compara o candidato com a candidatura anterior da mesma pessoa. Também dá para comparar com qualquer outro candidato, por exemplo um aliado, para ver se os votos foram parar com ele.",
      "Com o mesmo cargo, a medida é votos. Com cargos diferentes (vereador em 2024 e deputado em 2026), use \"% do eleitorado\": a diferença da fatia dos eleitores que votou no candidato, em pontos percentuais. Assim um cargo que naturalmente tem mais votos não parece crescer em toda parte.",
      "Os locais de votação têm o mesmo código nas três eleições. Escola nova ou desativada aparece só de um lado.",
    ],
  },
  "aba-eleitorado": {
    titulo: "Eleitorado",
    paragrafos: [
      "Mostra quem vota: gênero, idade e escolaridade do eleitorado, pelo cadastro do TSE, e em que tipo de cidade o candidato vai melhor.",
      "O voto é secreto, então a conta é por cidade, nunca por pessoa. \"Onde ele tem voto\" é o perfil médio das cidades, pesado pelos votos que ele teve em cada uma.",
      "No cruzamento, as cidades são divididas em quatro grupos com o mesmo número de eleitores, do menos ao mais jovem (ou com mais mulheres, mais diploma…), e a aba mostra a fatia do eleitorado de cada grupo que votou nele.",
      "Para vereador e prefeito, mostra o retrato da cidade comparado com a média do estado. O perfil por local de votação ainda não foi importado.",
    ],
  },
  "aba-politico": {
    titulo: "Perfil do político",
    paragrafos: [
      "Mostra quem é o candidato pela ficha de candidatura do TSE (gênero, idade, instrução e ocupação) e compara com quem disputou o mesmo cargo no mesmo lugar.",
      "As barras vêm em três tons: cinza é o eleitorado, azul são todos os candidatos e marinho são os eleitos. A faixa do candidato fica marcada em verde.",
      "Serve para ver se o candidato se parece com quem vota e com quem costuma ganhar. Em disputa pequena (governador, senador, prefeito), o perfil lista todos os candidatos lado a lado.",
      "A idade é contada no ano da eleição. A escolaridade usa os mesmos cinco níveis do perfil do eleitorado, para as barras serem comparáveis.",
    ],
  },
  "aba-oportunidades": {
    titulo: "Oportunidades",
    paragrafos: [
      "Mostra onde há muito eleitor e pouco voto do candidato: as cidades, os bairros e os locais de votação com mais espaço para crescer.",
      "A conta é a mesma em todos os níveis: votos em jogo = meta × eleitores do lugar − votos que ele já tem. Lugar acima da meta aparece como já acima e não entra na soma.",
      "A meta é uma fatia do eleitorado tirada do próprio candidato. \"Sua média\" é a fatia que ele fez no estado (ou na cidade). \"Suas melhores\" é o nível que ele alcança nos lugares onde vai melhor, até somar um quarto do eleitorado: mais ambiciosa, mas já provada por ele.",
      "Dentro de uma cidade a meta é recalculada com os locais dela, para mostrar em que parte da cidade ele está abaixo do que faz ali.",
      "É espaço, não promessa: um lugar fraco pode ser fraco por motivo que não muda (reduto de adversário, outra região). Use para escolher onde olhar primeiro.",
    ],
  },
  "aba-gastos": {
    titulo: "Gastos de campanha",
    paragrafos: [
      "Quanto o candidato declarou ao TSE que arrecadou e gastou, e com o quê.",
      "O custo por voto é o total gasto dividido pelos votos recebidos. São valores declarados pelo próprio candidato na prestação de contas.",
    ],
  },
  "aba-perguntar": {
    titulo: "Perguntar aos dados",
    paragrafos: [
      "Escreva uma pergunta em português sobre o candidato aberto, por exemplo \"em quais cidades ele cresceu mais?\". A resposta sai dos dados do TSE desta tela.",
      "É uma inteligência artificial: confira os números importantes nas outras abas.",
    ],
  },

  // ── Quociente ─────────────────────────────────────────────────────────────
  quociente: {
    titulo: "Como funciona o quociente eleitoral",
    paragrafos: [
      "Deputado e vereador são eleitos pelo sistema proporcional: primeiro se conta quantas cadeiras cada partido ganhou, e só depois quem as ocupa.",
      "1. Quociente eleitoral (QE): os votos válidos (nos candidatos e nas legendas) divididos pelo número de vagas. É o \"preço\" de uma cadeira.",
      "2. Quociente partidário (QP): os votos do partido ou federação divididos pelo QE, sem a parte depois da vírgula. Um partido com 2,7 quocientes leva 2 cadeiras direto.",
      "3. As cadeiras vão para os mais votados de cada partido, mas só para quem fez pelo menos 10% do QE em votos próprios.",
      "4. As cadeiras que sobram são distribuídas uma a uma pela maior média (votos do partido ÷ cadeiras que já tem + 1). Disputam os partidos com pelo menos 80% do QE e candidatos com pelo menos 20% do QE. Quando ninguém mais cumpre isso, todos os partidos entram (decisão do STF de 2024).",
      "Por isso um candidato com muito voto pode ficar de fora e outro com menos voto ser eleito: depende da força da chapa inteira.",
    ],
  },
  "quociente-valor": {
    titulo: "Quociente eleitoral",
    paragrafos: [
      "Votos válidos divididos pelo número de vagas. É quantos votos a chapa precisa para garantir uma cadeira.",
      "Fração até meio é desprezada; acima de meio, arredonda para cima.",
    ],
  },
  "minimo-individual": {
    titulo: "Mínimo individual (10% do QE)",
    paragrafos: [
      "Para ocupar uma das cadeiras que o partido ganhou pelo quociente, o candidato precisa ter pelo menos 10% do quociente eleitoral em votos próprios.",
      "Quem não alcança fica de fora, mesmo sendo o mais votado da chapa.",
    ],
  },
  "minimo-sobras": {
    titulo: "Mínimo nas sobras (20% do QE)",
    paragrafos: [
      "Na disputa das cadeiras que sobram, o candidato precisa ter pelo menos 20% do quociente eleitoral, e o partido pelo menos 80%.",
      "Quando nenhum partido cumpre mais essas condições, as cadeiras restantes vão para todos pela maior média.",
    ],
  },
  chapa: {
    titulo: "Dentro da chapa",
    paragrafos: [
      "Chapa é o partido ou a federação. A posição mostra onde o candidato ficou entre os colegas de chapa.",
      "As cadeiras da chapa vão, em ordem, para os mais votados dela. O último eleito e o primeiro suplente mostram a linha de corte: quantos votos faltaram ou sobraram.",
    ],
  },
  simulador: {
    titulo: "Simulador de chapa",
    paragrafos: [
      "Responde \"e se\": quantas cadeiras os partidos teriam levado se tivessem concorrido juntos, numa federação ou coligação.",
      "Antes de simular, a tela refaz a conta com os votos reais e confere com o resultado oficial. Se não bater, a simulação não aparece.",
    ],
  },

  // ── Disputa majoritária ───────────────────────────────────────────────────
  "segundo-turno": {
    titulo: "Do 1º para o 2º turno",
    paragrafos: [
      "Compara os dois finalistas nas duas votações, cidade a cidade.",
      "O ganho entre as voltas mostra onde cada um conquistou os eleitores de quem ficou fora no 1º turno.",
    ],
  },
  diferenca: {
    titulo: "Diferença final",
    paragrafos: [
      "A distância entre o primeiro e o segundo colocado, em pontos percentuais dos votos válidos (p.p.).",
      "51% contra 49% é uma diferença de 2 p.p.",
    ],
  },
  "mapa-vencedor": {
    titulo: "Quem venceu em cada lugar",
    paragrafos: [
      "Cada estado ou município recebe a cor de quem teve mais votos ali.",
      "A cor mais forte indica vitória folgada (mais de 15 pontos de vantagem). A mais clara indica disputa apertada (menos de 5 pontos).",
    ],
  },

  // ── Números do candidato ──────────────────────────────────────────────────
  medidas: {
    titulo: "Votos, % do eleitorado e % dos válidos",
    paragrafos: [
      "Votos: o número absoluto. Destaca onde mora mais gente.",
      "% do eleitorado: votos divididos pelos eleitores aptos da cidade. Mostra o alcance real, comparando cidades grandes e pequenas.",
      "% dos válidos: a fatia dos votos válidos do cargo na cidade. É o desempenho de fato contra os adversários.",
    ],
  },
  validos: {
    titulo: "% dos votos válidos",
    paragrafos: [
      "Votos válidos são os dados a candidatos e legendas, sem brancos e nulos.",
      "O número mostra a fatia desses votos que ficou com o candidato no cargo dele.",
    ],
  },
  eleitorado: {
    titulo: "% do eleitorado",
    paragrafos: [
      "Votos do candidato divididos por todos os eleitores aptos, inclusive quem não foi votar.",
      "É sempre menor que a % dos válidos e mostra o alcance real na população.",
    ],
  },
  concentracao: {
    titulo: "Concentração",
    paragrafos: [
      "Quanto da votação do candidato veio das 10 cidades onde ele teve mais voto.",
      "Alta (acima de 60%): voto concentrado em poucas bases. Baixa: voto espalhado pelo estado.",
    ],
  },
  presenca: {
    titulo: "Presença",
    paragrafos: ["Em quantos municípios do estado o candidato teve pelo menos um voto."],
  },
  comparecimento: {
    titulo: "Comparecimento",
    paragrafos: [
      "A parcela dos eleitores aptos que foi votar. Quem faltou é a abstenção.",
    ],
  },
  redutos: {
    titulo: "Principais redutos",
    paragrafos: [
      "As cidades onde o candidato teve mais votos.",
      "Embaixo de cada uma aparece a % do eleitorado, que mostra se o voto ali é grande por ser cidade grande ou por força do candidato.",
    ],
  },

  // ── Partido e comparação ──────────────────────────────────────────────────
  "partido-forca": {
    titulo: "Onde o partido é mais forte",
    paragrafos: ["As cidades onde o partido somou mais votos no cargo: candidatos mais legenda."],
  },
  "ranking-partidos": {
    titulo: "Ranking dos partidos",
    paragrafos: ["Todos os partidos no mesmo cargo e estado, do mais votado ao menos votado."],
  },
  lacuna: {
    titulo: "Lacuna",
    paragrafos: [
      "Cidades onde o partido foi bem e o candidato teve pouco voto.",
      "O eleitor ali já vota no partido e é o espaço mais barato para o candidato crescer.",
    ],
  },
  bases: {
    titulo: "Bases em comum",
    paragrafos: [
      "Cidades onde os dois candidatos tiveram voto, e as que são só de um deles.",
      "Muita base em comum indica que os dois disputam o mesmo eleitor.",
    ],
  },
} satisfies Record<string, TextoAjuda>;

export type IdAjuda = keyof typeof AJUDA;
