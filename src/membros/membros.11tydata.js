// Cada arquivo .md desta pasta é um membro. Modelo em docs/modelos/membro.md
export default {
  layout: "layouts/membro.njk",
  permalink: (data) => `/membros/${data.page.fileSlug}/`,
  eleventyComputed: {
    title: (data) => data.nome,
    slug: (data) => data.page.fileSlug,
  },
};
