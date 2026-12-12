import { HtmlBasePlugin } from "@11ty/eleventy";
import * as filtros from "./src/_config/filtros.js";
import * as eventos from "./src/_config/eventos.js";

/**
 * Configuração do Eleventy.
 * - src/assets e src/admin são copiados como estão.
 * - HtmlBasePlugin permite publicar em um subcaminho (migração para a UFG):
 *   npm run build:ufg
 * - Filtros ficam em src/_config/filtros.js (testados em tests/).
 */
export default function (eleventyConfig) {
  eleventyConfig.addPlugin(HtmlBasePlugin);

  for (const pasta of ["img", "js", "docs", "fontes"]) eleventyConfig.addPassthroughCopy(`src/assets/${pasta}`);
  eleventyConfig.addPassthroughCopy("src/admin");
  eleventyConfig.addPassthroughCopy({ "src/assets/img/identidade/favicon.svg": "favicon.svg" });
  // Arquivos de verificação de buscadores (Bing Webmaster Tools etc.), servidos na raiz
  eleventyConfig.addPassthroughCopy({ "src/assets/verificacao/*": "/" });

  for (const modulo of [filtros, eventos]) {
    for (const [nome, fn] of Object.entries(modulo)) {
      if (typeof fn === "function") eleventyConfig.addFilter(nome, fn);
    }
  }
  eleventyConfig.addFilter("markdown", (texto = "") => md.render(String(texto)));

  // Coleções (cada pasta de conteúdo vira uma coleção)
  const pasta = (glob) => (api) => api.getFilteredByGlob(glob);
  eleventyConfig.addCollection("membros", (api) => filtros.ordenarMembros(pasta("src/membros/*.md")(api)));
  eleventyConfig.addCollection("eventos", (api) =>
    pasta("src/eventos/*.md")(api).sort((a, b) => new Date(a.data.quando) - new Date(b.data.quando))
  );
  eleventyConfig.addCollection("edicoes", (api) =>
    pasta("src/coloquio/edicoes/*.md")(api).sort((a, b) => b.data.numero - a.data.numero)
  );
  eleventyConfig.addCollection("publicacoes", (api) =>
    pasta("src/publicacoes/*.md")(api).sort((a, b) => (b.data.ano ?? 0) - (a.data.ano ?? 0))
  );
  eleventyConfig.addCollection("novidades", (api) =>
    pasta("src/novidades/*.md")(api).sort((a, b) => b.date - a.date)
  );

  // Eventos cadastrados + edições do Colóquio, numa lista única (src/_config/eventos.js)
  eleventyConfig.addCollection("agendaEventos", (api) =>
    eventos.juntarEventos(pasta("src/eventos/*.md")(api), pasta("src/coloquio/edicoes/*.md")(api))
  );

  // Momento do build (usado para separar encontros futuros e passados)
  eleventyConfig.addGlobalData("agora", () => new Date());

  let md;
  eleventyConfig.amendLibrary("md", (lib) => (md = lib));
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
