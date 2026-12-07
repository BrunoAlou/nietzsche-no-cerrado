// Gera o site em uma pasta temporária e confere a estrutura e a acessibilidade básica.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

let saida;
const ler = (caminho) => readFileSync(join(saida, caminho), "utf8");

function htmls(pasta = saida, lista = []) {
  for (const nome of readdirSync(pasta)) {
    const p = join(pasta, nome);
    if (statSync(p).isDirectory()) htmls(p, lista);
    else if (nome.endsWith(".html") && !p.includes(`${saida}/admin`)) lista.push(p);
  }
  return lista;
}

before(() => {
  saida = mkdtempSync(join(tmpdir(), "nnc-"));
  execFileSync(process.execPath, ["node_modules/@11ty/eleventy/cmd.cjs", `--output=${saida}`, "--quiet"], { stdio: "pipe" });
});

const PAGINAS = [
  "index.html", "o-grupo/index.html", "membros/index.html", "agenda/index.html",
  "coloquio/index.html", "publicacoes/index.html", "novidades/index.html", "404.html",
  "admin/index.html", "admin/config.yml", "assets/css/site.css",
];

test("todas as páginas principais são geradas", () => {
  for (const p of PAGINAS) assert.ok(existsSync(join(saida, p)), `faltando: ${p}`);
});

test("cada membro e cada edição do colóquio têm página", () => {
  for (const pasta of ["membros", "coloquio/edicoes"]) {
    const arquivos = readdirSync(join("src", pasta)).filter((f) => f.endsWith(".md"));
    assert.ok(arquivos.length > 0);
    const destino = pasta === "membros" ? "membros" : "coloquio";
    for (const a of arquivos) {
      const slug = a.replace(/\.md$/, "");
      assert.ok(existsSync(join(saida, destino, slug, "index.html")), `sem página: ${destino}/${slug}`);
    }
  }
});

test("home tem banner, cards e novidades", () => {
  const html = ler("index.html");
  assert.match(html, /data-carrossel/);
  assert.match(html, /class="banner__titulo">Nietzsche no Cerrado/);
  assert.equal((html.match(/class="card card--/g) ?? []).length, 4);
  assert.match(html, /class="novidades/);
});

test("um único banner não mostra controles do carrossel", () => {
  const banners = JSON.parse(readFileSync("src/_data/banners.json", "utf8")).itens.filter((b) => b.ativo !== false);
  const html = ler("index.html");
  assert.equal(html.includes("carrossel__controles"), banners.length > 1);
});

test("exatamente um banner fixo", () => {
  const banners = JSON.parse(readFileSync("src/_data/banners.json", "utf8")).itens;
  assert.equal(banners.filter((b) => b.fixo).length, 1);
});

test("seções sem conteúdo mostram estado vazio", () => {
  if (!readdirSync("src/publicacoes").some((f) => f.endsWith(".md"))) {
    assert.match(ler("publicacoes/index.html"), /data-vazio/);
  }
  assert.match(ler("agenda/index.html"), /data-agenda-vazia/);
});

test("toda página tem idioma, título, um h1 e imagens com alt", () => {
  for (const arquivo of htmls()) {
    const html = readFileSync(arquivo, "utf8");
    const nome = arquivo.replace(saida, "");
    assert.match(html, /<html lang="pt-BR">/, nome);
    assert.match(html, /<title>[^<]+<\/title>/, nome);
    assert.equal((html.match(/<h1[\s>]/g) ?? []).length, 1, `${nome}: deve ter um h1`);
    for (const img of html.match(/<img\b[^>]*>/g) ?? []) assert.match(img, /\balt="/, `${nome}: ${img}`);
  }
});

test("links internos e arquivos referenciados existem", () => {
  const quebrados = [];
  for (const arquivo of htmls()) {
    const html = readFileSync(arquivo, "utf8");
    for (const [, url] of html.matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      const alvo = join(saida, url);
      const ok = existsSync(alvo) && (statSync(alvo).isFile() || existsSync(join(alvo, "index.html")));
      if (!ok) quebrados.push(`${arquivo.replace(saida, "")} -> ${url}`);
    }
  }
  assert.deepEqual(quebrados, []);
});

test("menu marca a seção atual", () => {
  assert.match(ler("coloquio/v-2026/index.html"), /href="\/coloquio\/" aria-current="page"/);
});
