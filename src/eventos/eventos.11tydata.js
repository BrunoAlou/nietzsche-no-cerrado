// Cada arquivo .md desta pasta é um evento (encontro mensal, palestra, minicurso...).
// Modelo em docs/modelos/evento.md. Cada um ganha página própria em /eventos/<nome do arquivo>/
// (com a data na frente, para dois encontros de mesmo nome não brigarem pelo endereço)
// e aparece na lista de Eventos, no calendário, no feed .ics e na home.
export default {
  layout: "layouts/evento.njk",
  permalink: (data) => `/eventos/${data.page.inputPath.split("/").pop().replace(/\.md$/, "")}/`,
};
