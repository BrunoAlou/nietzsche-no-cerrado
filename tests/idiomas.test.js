// Idiomas (docs/IDIOMAS.md): versões de uma página e ativação de inglês e alemão.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync, cpSync, existsSync, rmSync, mkdirSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { versoesDe, urlNoIdioma, localeOg } from "../src/_config/filtros.js";
import { conferirInternos, linksDe } from "../scripts/conferir-links.mjs";

const idiomas = {
  padrao: "pt-BR",
  lista: [
    { codigo: "pt-BR", nome: "Português", og: "pt_BR", ativo: true },
    { codigo: "en", nome: "English", og: "en_US", ativo: true },
    { codigo: "de", nome: "Deutsch", og: "de_DE", ativo: false },
  ],
};
const paginas = [
  { url: "/en/about/", data: { chave: "grupo", lang: "en" } },
  { url: false, data: { chave: "grupo", lang: "de" } },
  { url: "/o-grupo/", data: { chave: "grupo" } },
  { url: "/coloquio/", data: { chave: "coloquio" } },
];

test("versoesDe: só idiomas ativos e páginas publicadas, português primeiro", () => {
  assert.deepEqual(versoesDe(paginas, "grupo", idiomas), [
    { codigo: "pt-BR", nome: "Português", url: "/o-grupo/" },
    { codigo: "en", nome: "English", url: "/en/about/" },
  ]);
  assert.equal(versoesDe(paginas, "coloquio", idiomas).length, 1);
  assert.deepEqual(versoesDe(paginas, undefined, idiomas), []);
});

test("urlNoIdioma: versão traduzida ou, sem ela, a página em português", () => {
  assert.equal(urlNoIdioma(paginas, "grupo", "en", idiomas, "/o-grupo/"), "/en/about/");
  assert.equal(urlNoIdioma(paginas, "grupo", "de", idiomas, "/o-grupo/"), "/o-grupo/");
  assert.equal(urlNoIdioma(paginas, "coloquio", "en", idiomas, "/coloquio/"), "/coloquio/");
});

test("localeOg", () => {
  assert.equal(localeOg("de", idiomas), "de_DE");
  assert.equal(localeOg("pt-BR", {}), "pt_BR");
});

test("ativar inglês e alemão gera as páginas, o seletor e o hreflang", () => {
  const raiz = mkdtempSync(join(tmpdir(), "nnc-idiomas-"));
  try {
    for (const p of ["src", "eleventy.config.js", "package.json"]) cpSync(p, join(raiz, p), { recursive: true });
    symlinkSync(join(process.cwd(), "node_modules"), join(raiz, "node_modules"), "dir");
    const arq = join(raiz, "src/_data/idiomas.json");
    const dados = JSON.parse(readFileSync(arq, "utf8"));
    dados.lista.forEach((i) => (i.ativo = true));
    writeFileSync(arq, JSON.stringify(dados));
    for (const lang of ["en", "de"]) {
      const md = join(raiz, `src/traducoes/${lang}/o-grupo.md`);
      writeFileSync(md, readFileSync(md, "utf8").replace("rascunho: true", "rascunho: false"));
    }
    const saida = join(raiz, "_site");
    execFileSync(process.execPath, [join(process.cwd(), "node_modules/@11ty/eleventy/cmd.cjs"), `--input=src`, `--output=${saida}`, "--quiet"], {
      cwd: raiz,
      stdio: "pipe",
    });
    const en = readFileSync(join(saida, "en/about/index.html"), "utf8");
    assert.match(en, /<html lang="en">/);
    assert.match(en, /og:locale" content="en_US"/);
    assert.match(en, /hreflang="pt-BR" href="[^"]*\/o-grupo\/"/);
    assert.match(en, /Skip to content/);
    // O colóquio em inglês segue em rascunho: o menu leva à página em português.
    assert.match(en, /<a href="\/coloquio\/">Colloquium<\/a>/);
    assert.ok(existsSync(join(saida, "de/ueber-uns/index.html")));
    assert.ok(!existsSync(join(saida, "en/colloquium")));
    const pt = readFileSync(join(saida, "o-grupo/index.html"), "utf8");
    assert.match(pt, /class="idiomas"[\s\S]*hreflang="en"[\s\S]*English/);
    assert.match(readFileSync(join(saida, "sitemap.xml"), "utf8"), /\/de\/ueber-uns\//);
    assert.deepEqual(conferirInternos(saida, "nietzschenocerrado.com"), []);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test("conferir-links acha link quebrado e âncora inexistente", () => {
  const raiz = mkdtempSync(join(tmpdir(), "nnc-links-"));
  try {
    mkdirSync(join(raiz, "a"));
    writeFileSync(join(raiz, "index.html"), '<a href="/a/">ok</a><a href="/sumiu/">x</a><a href="/a/#nada">y</a><a href="mailto:a@b">m</a>');
    writeFileSync(join(raiz, "a/index.html"), '<h1 id="topo">A</h1><a href="#topo">t</a>');
    const p = conferirInternos(raiz, "exemplo.com");
    assert.deepEqual(p.map((x) => x.alvo).sort(), ["/a/#nada", "/sumiu/"]);
    assert.equal(linksDe('<a href="tel:1">').length, 0);
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});
