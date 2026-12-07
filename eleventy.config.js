import { HtmlBasePlugin } from "@11ty/eleventy";

/**
 * Configuração do Eleventy.
 * - Os arquivos de src/assets são copiados como estão.
 * - O HtmlBasePlugin permite publicar o site em um subcaminho
 *   (ex.: migração futura para um servidor da UFG) sem quebrar links:
 *   npm run build:ufg
 */
export default function (eleventyConfig) {
  eleventyConfig.addPlugin(HtmlBasePlugin);

  eleventyConfig.addPassthroughCopy("src/assets");
  eleventyConfig.addPassthroughCopy("src/admin");

  // Filtros utilitários
  eleventyConfig.addFilter("ativos", (lista = []) =>
    lista.filter((item) => item.ativo !== false)
  );
  // Banner fixo primeiro, depois os extras ativos na ordem do arquivo
  eleventyConfig.addFilter("bannersOrdenados", (lista = []) => {
    const ativos = lista.filter((b) => b.ativo !== false);
    return [...ativos.filter((b) => b.fixo), ...ativos.filter((b) => !b.fixo)];
  });
  eleventyConfig.addFilter("dataBR", (valor) => {
    const d = new Date(valor);
    return isNaN(d) ? valor : d.toLocaleDateString("pt-BR", { timeZone: "UTC" });
  });
}

export const config = {
  dir: {
    input: "src",
    includes: "_includes",
    data: "_data",
    output: "_site",
  },
  markdownTemplateEngine: "njk",
  htmlTemplateEngine: "njk",
};
