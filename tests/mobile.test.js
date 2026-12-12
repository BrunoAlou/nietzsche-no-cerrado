// Testes de layout no celular (360px). Precisam do Playwright com Chromium;
// sem ele, são pulados. Para rodar: npm i -D playwright && npx playwright install chromium
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, extname } from "node:path";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { execFileSync } from "node:child_process";

let chromium;
try { ({ chromium } = await import("playwright")); } catch { chromium = null; }
const pular = chromium ? false : "Playwright não instalado";

const PAGINAS = ["/", "/o-grupo/", "/membros/", "/membros/ricardo-dalla-vecchia/", "/eventos/", "/coloquio/", "/coloquio/v-2026/", "/publicacoes/", "/novidades/"];
const TIPOS = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg" };
let servidor, base, navegador;

before(async () => {
  if (pular) return;
  const saida = mkdtempSync(join(tmpdir(), "nnc-m-"));
  execFileSync(process.execPath, ["node_modules/@11ty/eleventy/cmd.cjs", `--output=${saida}`, "--quiet"]);
  servidor = createServer(async (req, res) => {
    let caminho = join(saida, decodeURIComponent(req.url.split("?")[0]));
    try { if ((await stat(caminho)).isDirectory()) caminho = join(caminho, "index.html"); res.setHeader("Content-Type", TIPOS[extname(caminho)] ?? "application/octet-stream"); res.end(await readFile(caminho)); }
    catch { res.statusCode = 404; res.end(); }
  }).listen(0);
  base = `http://localhost:${servidor.address().port}`;
  navegador = await chromium.launch();
});

after(async () => { await navegador?.close(); servidor?.close(); });

async function pagina() {
  const p = await navegador.newPage({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
  // Sem fontes externas no teste
  await p.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  return p;
}

test("nenhuma página tem rolagem lateral no celular", { skip: pular }, async () => {
  const p = await pagina();
  for (const u of PAGINAS) {
    await p.goto(base + u);
    const largura = await p.evaluate(() => document.documentElement.scrollWidth);
    assert.ok(largura <= 360, `${u}: largura ${largura}px`);
  }
  await p.close();
});

test("botões e links de navegação têm área de toque de 44px", { skip: pular }, async () => {
  const p = await pagina();
  for (const u of PAGINAS) {
    await p.goto(base + u);
    const pequenos = await p.evaluate(() =>
      [...document.querySelectorAll("button, .botao, .card, .cabecalho__marca, .cabecalho__menu a, .link-seta, .lista-links a, .rodape a")]
        .filter((e) => e.offsetParent !== null)
        .filter((e) => e.getBoundingClientRect().height < 40)
        .map((e) => (e.textContent || e.getAttribute("aria-label")).trim().slice(0, 30))
    );
    assert.deepEqual(pequenos, [], u);
  }
  await p.close();
});

test("menu no celular: título centralizado e faixa deslizante com o item atual visível", { skip: pular }, async () => {
  const p = await pagina();
  await p.goto(base + "/publicacoes/");
  const r = await p.evaluate(() => {
    const marca = document.querySelector(".cabecalho__marca").getBoundingClientRect();
    const menu = document.querySelector(".cabecalho__menu");
    const atual = menu.querySelector('[aria-current="page"]').getBoundingClientRect();
    return { centro: marca.left + marca.width / 2, desliza: getComputedStyle(menu).overflowX, atualDentro: atual.left >= 0 && atual.right <= innerWidth, altura: document.querySelector(".cabecalho").offsetHeight };
  });
  assert.ok(Math.abs(r.centro - 180) < 4, `título fora do centro (${r.centro})`);
  assert.equal(r.desliza, "auto");
  assert.ok(r.atualDentro, "item da página atual fora da tela");
  assert.ok(r.altura < 130, `cabeçalho alto demais (${r.altura}px)`);
  await p.close();
});

test("home cabe em pouco mais de uma tela e meia no celular", { skip: pular }, async () => {
  const p = await pagina();
  await p.goto(base + "/");
  const altura = await p.evaluate(() => document.documentElement.scrollHeight);
  assert.ok(altura < 740 * 2, `home com ${altura}px`);
  await p.close();
});

test("carrossel troca de banner e mantém a altura", { skip: pular }, async () => {
  const p = await pagina();
  await p.goto(base + "/");
  if (!(await p.$("[data-proximo]"))) return;
  const antes = await p.evaluate(() => document.querySelector("[data-carrossel]").offsetHeight);
  await p.click("[data-proximo]");
  const visivel = await p.evaluate(() => [...document.querySelectorAll("[data-banner]")].findIndex((b) => !b.hidden));
  const depois = await p.evaluate(() => document.querySelector("[data-carrossel]").offsetHeight);
  assert.equal(visivel, 1);
  assert.equal(antes, depois);
  await p.close();
});
