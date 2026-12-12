// Junta todos os arquivos CSS em /assets/css/site.css (um único download).
// Ordem: fontes -> tokens -> base -> componentes (ordem alfabética).
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const pasta = dirname(fileURLToPath(import.meta.url));

export const data = { permalink: "/assets/css/site.css", eleventyExcludeFromCollections: true };

export function render() {
  const componentes = readdirSync(join(pasta, "componentes"))
    .filter((f) => f.endsWith(".css"))
    .sort()
    .map((f) => join("componentes", f));
  return ["fontes.css", "tokens.css", "base.css", ...componentes]
    .map((f) => `/* ${f} */\n${readFileSync(join(pasta, f), "utf8")}`)
    .join("\n");
}
