/**
 * Páginas traduzidas (inglês e alemão). Ver docs/IDIOMAS.md.
 *
 * Cada arquivo em src/traducoes/<idioma>/ é a versão de uma página em português,
 * ligada a ela pelo campo `chave` (a mesma chave fica na página em português).
 * A página só é publicada quando o idioma está ativo em src/_data/idiomas.json
 * e o próprio arquivo não está marcado como rascunho. Antes disso ela não gera
 * nada: não aparece no site, no mapa do site nem nos buscadores.
 */
export default {
  layout: "layouts/traducao.njk",
  eleventyComputed: {
    lang: (data) => data.page.inputPath.split("/").at(-2),
    permalink: (data) => {
      const lang = data.page.inputPath.split("/").at(-2);
      const idioma = (data.idiomas?.lista ?? []).find((i) => i.codigo === lang);
      if (!idioma?.ativo || data.rascunho !== false || !data.endereco) return false;
      return data.endereco;
    },
  },
};
