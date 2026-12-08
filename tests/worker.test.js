import { test } from "node:test";
import assert from "node:assert/strict";
import { slugDoSubdominio, resolverRota } from "../worker/rotas.js";
import { iniciarLogin, concluirLogin, paginaResposta } from "../worker/auth.js";
import worker from "../worker/index.js";

const D = "nietzschenocerrado.com.br";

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
  assert.deepEqual(resolverRota(`https://${D}/agenda/`, D), { tipo: "assets", caminho: "/agenda/" });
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
  assert.equal(resolverRota(`https://${D}/api/callback?code=1`, D).tipo, "callback");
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

test("login: sem configuração responde 501", () => {
  assert.equal(iniciarLogin(new Request(`https://${D}/api/auth`), {}).status, 501);
});

test("login: redireciona para o GitHub com estado em cookie", () => {
  const r = iniciarLogin(new Request(`https://${D}/api/auth`), { GITHUB_CLIENT_ID: "abc" });
  const destino = new URL(r.headers.get("Location"));
  assert.equal(destino.hostname, "github.com");
  assert.equal(destino.searchParams.get("client_id"), "abc");
  assert.equal(destino.searchParams.get("redirect_uri"), `https://${D}/api/callback`);
  assert.match(r.headers.get("Set-Cookie"), new RegExp(`decap_estado=${destino.searchParams.get("state")}`));
});

test("callback: estado diferente do cookie é recusado", async () => {
  const req = new Request(`https://${D}/api/callback?code=x&state=a`, { headers: { Cookie: "decap_estado=b" } });
  const html = await (await concluirLogin(req, {})).text();
  assert.match(html, /authorization:github:error/);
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
  assert.equal(resolverRota(`https://${D}/agenda/`, D, { redirecionarWorkersDev: true }).tipo, "assets");
});
