// Bandeiras: o tema de cada projeto, pela ementa. Um classificador SÓ, usado
// por todas as fontes (Câmara, Senado, assembleias), para que "saúde" de um
// deputado federal e de um estadual signifiquem a mesma coisa.
//
// A Câmara tem tema oficial por projeto, mas as assembleias não: usar o
// oficial num lado e palavra-chave no outro deixaria os perfis incomparáveis.
//
// Homenagem (utilidade pública, nome de rua, título de cidadão, comenda,
// moção) NÃO é bandeira: é o projeto mais comum de quase todo parlamentar e
// não diz qual causa ele defende. Conta à parte.

const sem = (s) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export const HOMENAGEM =
  /utilidade publica|denomina|da (a )?denominacao|confere (o )?titulo|titulo de cidadao|cidadao (honorario|benemerito)|comenda|medalha|mocao|homenag|voto de (aplauso|louvor|pesar)|declara de utilidade/;

// Ordem importa só para desempate visual; um projeto pode ter mais de um tema.
export const TEMAS = [
  ["Saúde", /\bsaude\b|\bsus\b|hospita|medic(o|a|amento|ina)|doenca|vacina|cancer|oncolog|autis|\btea\b|enfermag|tratamento|paciente|fibromialg|diabet|saude mental|\bupa\b|ambulat|cirurg/],
  ["Educação", /educa|escola|ensino|professor|estudant|alun|universid|creche|magisterio|bolsa de estudo|tecnico integrad/],
  ["Mulheres", /mulher|feminic|femin|gestant|violencia domestica|maria da penha|materni|\bmaes?\b|parto|obstetric|lactant/],
  ["Crianças e adolescentes", /crianca|adolescen|infan|\beca\b|estatuto da crianca|menor de idade|pediatr/],
  ["Segurança pública", /seguranca publica|polici|crime|criminal|penal|\barmas?\b|presidi|sistema prisional|bombeir|guarda municipal|trafico|furto|roubo/],
  ["Pessoas com deficiência", /deficien|\bpcd\b|acessibil|libras|cadeirante|mobilidade reduzida|neurodiver/],
  ["Idosos", /idos|terceira idade|envelhec|aposentad/],
  ["Fé e família", /religi|igreja|crista|evangel|\bculto|templo|biblia|familia|valores/],
  ["Meio ambiente", /ambient|florest|desmat|saneamento|residuos|reciclag|clima|poluic|recursos hidricos|\bagua\b|energia (solar|renovavel)/],
  ["Proteção animal", /\banima(l|is)\b|maus.tratos|\bpets?\b|\bcaes\b|\bgatos\b|zoonos|veterin/],
  ["Economia e emprego", /tribut|impost|\bicms\b|\biss\b|fiscal|empresa|empreend|emprego|trabalh|renda|microempre|comercio|industria|credito|consumidor/],
  ["Agro e campo", /agro|rural|agricult|pecuar|produtor|pesca|cooperativ|assentament/],
  ["Transporte e trânsito", /transito|transporte|rodovi|estrada|veicul|onibus|motorist|caminhon|aplicativo|mobilidade urbana|pedagio/],
  ["Cultura e esporte", /cultur|esport|artes?\b|turism|patrimonio historic|festa|carnaval|musica|atleta/],
  ["Servidores públicos", /servidor|carreira|concurso publico|remuneracao|piso salarial|plano de cargos/],
  ["Direitos e igualdade", /racial|racismo|negr(o|a|os|as)\b|quilombol|indigen|lgbt|direitos humanos|igualdade|discrimina|povos tradicionais/],
  ["Habitação e cidades", /habitac|moradia|imovel|urban|regularizacao fundiaria|condominio|aluguel/],
  ["Juventude", /juventude|\bjove(m|ns)\b/],
];

/** Os temas da ementa; [] se for homenagem ou se nada casar. */
export function temasDe(ementa) {
  const e = sem(ementa);
  if (!e || HOMENAGEM.test(e)) return [];
  return TEMAS.filter(([, re]) => re.test(e)).map(([t]) => t);
}

export const ehHomenagem = (ementa) => HOMENAGEM.test(sem(ementa));
export const normalizarNome = (s) => sem(s).replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
