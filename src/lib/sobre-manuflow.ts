// Quem é o ManuFlow, em texto: um lugar só para o site institucional
// (src/app/page.tsx) e a página Sobre de dentro da plataforma
// (src/app/(app)/sobre/page.tsx). Mudou o valor da planilha, o @ ou a
// história? Muda aqui.
//
// Textos aprovados pelo Emanuel no site em 15/12/2026.

export const INSTAGRAM = { arroba: "@manuflow.oficial", url: "https://www.instagram.com/manuflow.oficial/" };
export const RESPONSAVEL = "Emanuel Rodrigues Silva";
/** Contribuição para baixar em planilha os dados de eleição de um candidato. */
export const CONTRIBUICAO = "R$ 67,00";

export const OBJETIVO =
  "O ManuFlow não existe para vender. Existe para levar informação e conhecimento político, de graça e sem lado, a jovens, adultos e idosos. Quem entende como o voto funciona escolhe melhor, cobra melhor e participa mais.";

export const O_QUE_E = [
  "Uma plataforma que transforma os dados abertos do TSE e do IBGE em mapas e respostas claras. Você escolhe um candidato, um partido ou uma cidade e vê onde estão os votos, como mudaram de uma eleição para outra e quem é quem na política, do estado até a escola onde a pessoa votou.",
  "Sem torcida: qualquer candidato, de qualquer partido, aparece com as mesmas contas. A gente não cria nem mexe em número, só organiza.",
];

export const ORIGEM =
  "Começou em 2026, como ferramenta de uma pré-campanha na Bahia, para responder onde estão os votos. A resposta existia, mas em planilhas que ninguém conseguia ler. Viramos planilha em mapa, deu certo, e em outubro de 2026 o ManuFlow foi aberto para o Brasil inteiro: entender eleição não pode ser privilégio de quem paga consultoria.";

export const NOME = {
  titulo: "O nome veio de uma brincadeira. E pegou.",
  texto:
    "Foram as pessoas em volta do projeto que começaram a chamar assim. A gente gostou e ficou. Depois percebemos que ele conta bem o que a plataforma faz:",
  partes: [
    { palavra: "Manu", sentido: "mão, em latim", texto: "O voto conquistado de mão em mão, rua por rua." },
    { palavra: "Flow", sentido: "fluxo", texto: "O caminho dos votos pelo território, de uma eleição para a outra." },
  ],
};

export const APOIO = [
  { titulo: "Consultar é grátis, sempre", texto: "Mapas, perfis, partidos e notícias: tudo aberto para quem tem conta, sem cobrança." },
  { titulo: "Doações de qualquer valor", texto: "Servidor, dados e desenvolvimento custam. A doação é o que mantém o ManuFlow no ar." },
  {
    titulo: `Planilha do candidato: ${CONTRIBUICAO}`,
    texto: "Para baixar os dados de eleição de um candidato em planilha, pedimos essa contribuição. Ela vai inteira para o projeto.",
  },
];
