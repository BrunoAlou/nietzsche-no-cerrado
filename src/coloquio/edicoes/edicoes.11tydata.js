// Cada arquivo .md desta pasta é uma edição do Colóquio. Modelo em docs/modelos/edicao.md
export default {
  layout: "layouts/edicao.njk",
  permalink: (data) => `/coloquio/${data.page.fileSlug}/`,
};
