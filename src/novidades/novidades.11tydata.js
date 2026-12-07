// Cada arquivo .md desta pasta é uma novidade (aparece na home). Modelo em docs/modelos/novidade.md
export default {
  layout: "layouts/pagina.njk",
  permalink: (data) => `/novidades/${data.page.fileSlug}/`,
};
