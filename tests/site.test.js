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
  "index.html", "o-grupo/index.html", "membros/index.html", "eventos/index.html", "eventos.ics",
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
  assert.match(ler("eventos/index.html"), /data-eventos-vazio/);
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

/* ---------- Busca (Google) e IAs ---------- */
const jsonLdDe = (html) => {
  const m = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(m, "sem JSON-LD");
  return JSON.parse(m[1]);
};
const tipos = (ld) => ld["@graph"].map((n) => n["@type"]).flat();

test("cada página indexável tem título, descrição, canonical e JSON-LD válidos", () => {
  for (const arquivo of htmls()) {
    if (arquivo.endsWith("404.html")) continue;
    const html = readFileSync(arquivo, "utf8");
    assert.equal((html.match(/<title>/g) ?? []).length, 1, `título em ${arquivo}`);
    const desc = html.match(/<meta name="description" content="([^"]*)">/)?.[1] ?? "";
    assert.ok(desc.length >= 50 && desc.length <= 170, `descrição de ${arquivo}: ${desc.length}`);
    assert.match(html, /<link rel="canonical" href="https:\/\/[^"]+">/, `canonical em ${arquivo}`);
    const ld = jsonLdDe(html);
    assert.ok(tipos(ld).includes("Organization"), `Organization em ${arquivo}`);
  }
});

test("eventos têm offers e performer para o Google", () => {
  const eventos = (html) => jsonLdDe(html)["@graph"].filter((n) => n["@type"] === "Event");
  const coloquio = eventos(ler("coloquio/v-2026/index.html"));
  const agenda = eventos(ler("eventos/index.html"));
  assert.ok(coloquio.length > 0);
  for (const ev of [...coloquio, ...agenda]) {
    assert.equal(ev.offers?.price, 0, ev.name);
    assert.equal(ev.offers?.priceCurrency, "BRL", ev.name);
    assert.ok(ev.performer, ev.name);
  }
  const nomes = [].concat(coloquio[0].performer).map((p) => p.name);
  assert.ok(nomes.some((n) => n.includes("André Luis Muniz Garcia")));
});

test("404 não é indexada", () => {
  const html = ler("404.html");
  assert.match(html, /<meta name="robots" content="noindex/);
  assert.doesNotMatch(html, /rel="canonical"/);
});

test("dados estruturados por tipo de página", () => {
  assert.ok(tipos(jsonLdDe(ler("coloquio/v-2026/index.html"))).includes("Event"));
  assert.ok(tipos(jsonLdDe(ler("membros/ricardo-dalla-vecchia/index.html"))).includes("Person"));
  const novidade = readdirSync(join(saida, "novidades")).find((n) => n !== "index.html");
  assert.ok(tipos(jsonLdDe(ler(`novidades/${novidade}/index.html`))).includes("NewsArticle"));
});

test("sitemap.xml, robots.txt e llms.txt", () => {
  const site = JSON.parse(readFileSync("src/_data/site.json", "utf8"));
  const sitemap = ler("sitemap.xml");
  assert.match(sitemap, /^<\?xml/);
  for (const p of ["/", "/o-grupo/", "/coloquio/v-2026/", "/membros/ricardo-dalla-vecchia/"]) {
    assert.ok(sitemap.includes(`<loc>${site.url}${p}</loc>`), `sitemap sem ${p}`);
  }
  assert.ok(!sitemap.includes("404") && !sitemap.includes("/admin/"));
  const robots = ler("robots.txt");
  assert.match(robots, /Disallow: \/admin\//);
  assert.ok(robots.includes(`Sitemap: ${site.url}/sitemap.xml`));
  const llms = ler("llms.txt");
  assert.match(llms, /^# Nietzsche no Cerrado/);
  assert.match(llms, /V Colóquio Nietzsche no Cerrado/);
  assert.ok(llms.includes(site.pagina_ufg));
});

test("fase 8: fonte do próprio site, sem Google Fonts", () => {
  for (const p of htmls()) assert.ok(!readFileSync(p, "utf8").includes("fonts.googleapis.com"), `Google Fonts em ${p}`);
  assert.ok(existsSync(join(saida, "assets/fontes/archivo-latin.woff2")));
  assert.match(ler("assets/css/site.css"), /@font-face[\s\S]*\.\.\/fontes\/archivo-latin\.woff2/);
});

test("fase 8: página de privacidade, com link no rodapé de todas as páginas", () => {
  assert.match(ler("privacidade/index.html"), /Lei Geral de Proteção de Dados/);
  for (const p of htmls()) {
    if (p.endsWith("404.html")) continue;
    assert.match(readFileSync(p, "utf8"), /<a href="\/privacidade\/">Privacidade<\/a>/, `sem link de privacidade: ${p}`);
  }
});

test("fase 8: medição de acesso só entra com o token preenchido", () => {
  const site = JSON.parse(readFileSync("src/_data/site.json", "utf8"));
  const tem = ler("index.html").includes("static.cloudflareinsights.com");
  assert.equal(tem, Boolean(site.medicao?.cloudflare_token));
});

test("fase 8: traduções em rascunho ou idioma desligado não geram páginas", () => {
  const idiomas = JSON.parse(readFileSync("src/_data/idiomas.json", "utf8"));
  for (const { codigo, ativo } of idiomas.lista) {
    if (codigo === idiomas.padrao || ativo) continue;
    assert.ok(!existsSync(join(saida, codigo)), `/${codigo}/ gerado com o idioma desligado`);
    assert.ok(!ler("sitemap.xml").includes(`/${codigo}/`));
  }
  assert.match(ler("index.html"), /<html lang="pt-BR">/);
  assert.ok(!ler("o-grupo/index.html").includes('class="idiomas"'), "seletor de idioma sem tradução publicada");
});

test("fase 8: nenhum link interno quebrado", async () => {
  const { conferirInternos } = await import("../scripts/conferir-links.mjs");
  const site = JSON.parse(readFileSync("src/_data/site.json", "utf8"));
  assert.deepEqual(conferirInternos(saida, site.dominio), []);
});
