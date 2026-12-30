import { test } from "node:test";
import assert from "node:assert/strict";
import { slugDoSubdominio, resolverRota } from "../worker/rotas.js";
import { paginaResposta } from "../worker/auth.js";
import worker, { comCabecalhos } from "../worker/index.js";

const D = "nietzschenocerrado.com";

test("slugDoSubdominio reconhece membros e ignora o resto", () => {
  assert.equal(slugDoSubdominio(`ana-silva.${D}`, D), "ana-silva");
  assert.equal(slugDoSubdominio(`ANA.${D}:443`, D), "ana");
  assert.equal(slugDoSubdominio(D, D), null);
  assert.equal(slugDoSubdominio(`www.${D}`, D), null);
  assert.equal(slugDoSubdominio(`admin.${D}`, D), null);
  assert.equal(slugDoSubdominio(`a.b.${D}`, D), null);
  assert.equal(slugDoSubdominio("nietzsche-no-cerrado.bruunieng.workers.dev", D), null);
  assert.equal(slugDoSubdominio(`-ruim.${D}`, D), null);
});

test("resolverRota: domínio principal serve arquivos normalmente", () => {
  assert.deepEqual(resolverRota(`https://${D}/eventos/`, D), { tipo: "assets", caminho: "/eventos/" });
  assert.deepEqual(resolverRota("https://x.workers.dev/membros/ana/", D), { tipo: "assets", caminho: "/membros/ana/" });
});

test("resolverRota: subdomínio de membro", () => {
  assert.deepEqual(resolverRota(`https://ana.${D}/`, D), { tipo: "assets", caminho: "/membros/ana/", membro: "ana" });
  assert.deepEqual(resolverRota(`https://ana.${D}/assets/css/site.css`, D), { tipo: "assets", caminho: "/assets/css/site.css" });
  assert.deepEqual(resolverRota(`https://ana.${D}/agenda/?x=1`, D), { tipo: "redirecionar", url: `https://${D}/agenda/?x=1`, status: 302 });
});

test("resolverRota: www redireciona e /api vai para o login", () => {
  assert.equal(resolverRota(`https://www.${D}/coloquio/`, D).url, `https://${D}/coloquio/`);
  assert.equal(resolverRota(`https://${D}/api/auth?provider=github`, D).tipo, "auth");
  assert.equal(resolverRota(`https://${D}/api/github/user`, D).tipo, "github");
  assert.equal(resolverRota(`https://${D}/api/githubx`, D).tipo, "assets");
});

test("worker: subdomínio busca a página do membro nos assets", async () => {
  const pedidos = [];
  const env = {
    DOMINIO_BASE: D,
    ASSETS: { fetch: async (req) => (pedidos.push(new URL(req.url).pathname), new Response("ok")) },
  };
  const r = await worker.fetch(new Request(`https://ana.${D}/`), env);
  assert.equal(r.status, 200);
  assert.deepEqual(pedidos, ["/membros/ana/"]);
});

test("worker: membro inexistente volta para a lista", async () => {
  const env = { DOMINIO_BASE: D, ASSETS: { fetch: async () => new Response("", { status: 404 }) } };
  const r = await worker.fetch(new Request(`https://ninguem.${D}/`), env);
  assert.equal(r.status, 302);
  assert.equal(r.headers.get("Location"), `https://${D}/membros/`);
});

test("página de resposta segue o protocolo do Decap", async () => {
  const html = await paginaResposta("success", { token: "t", provider: "github" }).text();
  assert.match(html, /authorization:github:success:\{\\"token\\":\\"t\\"/);
  assert.match(html, /authorizing:github/);
});

test("resolverRota: workers.dev só redireciona para o domínio quando ligado", () => {
  const W = "https://nietzsche-no-cerrado.bruunieng.workers.dev/coloquio/v-2026/?a=1";
  assert.equal(resolverRota(W, D).tipo, "assets");
  assert.deepEqual(resolverRota(W, D, { redirecionarWorkersDev: true }), {
    tipo: "redirecionar", url: `https://${D}/coloquio/v-2026/?a=1`, status: 301,
  });
  assert.equal(resolverRota(`https://${D}/eventos/`, D, { redirecionarWorkersDev: true }).tipo, "assets");
});

test("cabeçalhos de segurança: painel nunca abre dentro de outro site", () => {
  const painel = comCabecalhos(new Response("x"), "/admin/");
  assert.equal(painel.headers.get("X-Frame-Options"), "DENY");
  assert.equal(painel.headers.get("Content-Security-Policy"), "frame-ancestors 'none'");
  assert.equal(painel.headers.get("X-Content-Type-Options"), "nosniff");
  const pagina = comCabecalhos(new Response("x"), "/agenda/");
  assert.equal(pagina.headers.get("X-Frame-Options"), "SAMEORIGIN");
  const redir = comCabecalhos(Response.redirect("https://exemplo.test/", 301), "/x");
  assert.equal(redir.status, 301);
  assert.equal(redir.headers.get("Location"), "https://exemplo.test/");
});

test("resolverRota: a antiga Agenda leva para Eventos", () => {
  for (const caminho of ["/agenda", "/agenda/"]) {
    assert.deepEqual(resolverRota(`https://${D}${caminho}?ano=2027`, D), {
      tipo: "redirecionar", url: `https://${D}/eventos/?ano=2027`, status: 301,
    });
  }
  assert.equal(resolverRota(`https://${D}/agenda/velho/`, D).tipo, "assets");
});

test("http vira https com 301, menos no computador local", () => {
  const d = "nietzschenocerrado.com";
  assert.deepEqual(resolverRota("http://nietzschenocerrado.com/coloquio/?a=1", d), {
    tipo: "redirecionar",
    url: "https://nietzschenocerrado.com/coloquio/?a=1",
    status: 301,
  });
  // /agenda/ em http vai direto para o https, e só depois para /eventos/
  assert.equal(resolverRota("http://nietzschenocerrado.com/agenda/", d).url, "https://nietzschenocerrado.com/agenda/");
  assert.equal(resolverRota("https://nietzschenocerrado.com/agenda/", d).url, "https://nietzschenocerrado.com/eventos/");
  assert.equal(resolverRota("http://ricardo.nietzschenocerrado.com/", d).url, "https://ricardo.nietzschenocerrado.com/");
  assert.equal(resolverRota("http://localhost:8787/coloquio/", d).tipo, "assets");
  assert.equal(resolverRota("http://127.0.0.1:8787/", d).tipo, "assets");
  assert.equal(resolverRota("https://nietzschenocerrado.com/coloquio/", d).tipo, "assets");
});
