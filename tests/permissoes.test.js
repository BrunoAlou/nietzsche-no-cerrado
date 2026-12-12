import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  papelPeloEmail,
  papelDe,
  emailDoPerfil,
  arquivoPermitido,
  motivoTextoInseguro,
  configDoPapel,
  blocosDoConfig,
  perfisDoGithub,
  limparCache,
} from "../worker/papeis.js";
import { repassarAoGithub } from "../worker/github.js";
import { entrarNoPainel } from "../worker/auth.js";
import { servirConfig, servirPainel } from "../worker/painel.js";
import { resolverRota } from "../worker/rotas.js";

const EQUIPE = "nietzsche.cloudflareaccess.com";
const AUD = "aud-de-teste";
const D = "nietzschenocerrado.com";
const R = "BrunoAlou/nietzsche-no-cerrado";
const API = "https://api.github.com";

const par = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const publica = { ...(await crypto.subtle.exportKey("jwk", par.publicKey)), kid: "k1" };
const b64 = (bytes) => Buffer.from(bytes).toString("base64url");
async function tokenDe(email) {
  const cab = b64(JSON.stringify({ alg: "RS256", kid: "k1" }));
  const agora = Math.floor(Date.now() / 1000);
  const corpo = b64(JSON.stringify({ aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, email }));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", par.privateKey, new TextEncoder().encode(`${cab}.${corpo}`));
  return `${cab}.${corpo}.${b64(new Uint8Array(sig))}`;
}

const env = {
  ACCESS_EQUIPE: EQUIPE,
  ACCESS_AUD: AUD,
  GITHUB_TOKEN: "segredo-real",
  PAINEL_ADMINS: "admin@example.org",
  PAINEL_EDITORES: "editor@example.org, outra@example.org",
};
const perfilAna = `---\nnome: "Ana"\nemail: "Ana@Example.org"\nativo: true\n---\nTexto.\n`;
const perfis = async () => [
  { slug: "ana-souza", texto: perfilAna },
  { slug: "bia", texto: `---\nnome: Bia\nemail: ""\n---\n` },
];
const MEMBRO = { papel: "membro", slugs: ["ana-souza"] };
const EDITOR = { papel: "editor" };

// ------------------------------------------------------------------ Papéis
test("papel pelo e-mail: administradores e editores vêm dos segredos", () => {
  assert.equal(papelPeloEmail("ADMIN@example.org", env), "admin");
  assert.equal(papelPeloEmail("outra@example.org", env), "editor");
  assert.equal(papelPeloEmail("alguem@example.org", env), null);
  assert.equal(papelPeloEmail("admin@example.org", { ...env, PAINEL_ADMINS: undefined }), null, "sem PAINEL_ADMINS ninguém entra");
});

test("membro é quem aparece no campo e-mail de um perfil", async () => {
  assert.equal(emailDoPerfil(perfilAna), "ana@example.org");
  assert.equal(emailDoPerfil("sem front matter\nemail: x@y.z"), null);
  assert.deepEqual(await papelDe("ana@example.org", env, perfis), MEMBRO);
  assert.equal(await papelDe("bia@example.org", env, perfis), null);
  assert.deepEqual(await papelDe("editor@example.org", env, perfis), EDITOR);
  assert.equal(await papelDe("ana@example.org", { ...env, PAINEL_ADMINS: "" }, perfis), null);
});

test("perfis lidos do GitHub com a chave do Worker e guardados pelo sha", async () => {
  limparCache();
  const pedidos = [];
  const buscar = async (url, init) => {
    pedidos.push(url);
    assert.equal(init.headers.Authorization, "Bearer segredo-real");
    if (url.includes("/git/trees/")) {
      return Response.json({ tree: [{ path: "ana-souza.md", type: "blob", sha: "a1" }, { path: "membros.11tydata.js", type: "blob", sha: "b2" }] });
    }
    return new Response(perfilAna);
  };
  const lista = await perfisDoGithub(env, buscar, 1000);
  assert.deepEqual(lista.map((p) => p.slug), ["ana-souza"]);
  assert.equal(pedidos[0], `${API}/repos/${R}/git/trees/main:src%2Fmembros`);
  assert.ok(!pedidos.some((u) => u.includes("b2")), "só lê os .md");
  await perfisDoGithub(env, buscar, 2000);
  assert.equal(pedidos.length, 2, "a lista fica guardada por um minuto");
  limparCache();
});

// --------------------------------------------------------- Arquivos por papel
test("editor grava conteúdo e imagens, mas não configurações nem código", () => {
  const ok = (filename, status = "modified", extra = {}) => arquivoPermitido(EDITOR, { filename, status, ...extra });
  assert.ok(ok("src/novidades/2026-12-01-x.md", "added"));
  assert.ok(ok("src/membros/bia.md", "removed"));
  assert.ok(ok("src/coloquio/edicoes/v.md"));
  assert.ok(ok("src/assets/img/membros/foto.jpg", "added"));
  assert.ok(ok("src/eventos/novo.md", "renamed", { previous_filename: "src/eventos/velho.md" }));
  assert.ok(!ok("src/_data/site.json"));
  assert.ok(!ok("src/paginas/o-grupo.md"));
  assert.ok(!ok("src/membros/membros.11tydata.js"));
  assert.ok(!ok("src/assets/img/banners/a.jpg", "added"));
  assert.ok(!ok("src/assets/img/uploads/x.svg", "added"), "svg pode levar script");
  assert.ok(!ok("src/membros/sub/x.md", "added"));
  assert.ok(!ok("src/membros/../_data/site.json"));
  assert.ok(!ok("eleventy.config.js"));
  assert.ok(!ok("src/eventos/x.md", "renamed", { previous_filename: "src/_data/site.json" }));
});

test("membro grava só o próprio perfil e envia foto nova", () => {
  const ok = (filename, status = "modified", extra = {}) => arquivoPermitido(MEMBRO, { filename, status, ...extra });
  assert.ok(ok("src/membros/ana-souza.md"));
  assert.ok(ok("src/assets/img/membros/ana.webp", "added"));
  assert.ok(!ok("src/membros/bia.md"), "perfil de outra pessoa");
  assert.ok(!ok("src/membros/ana-souza.md", "removed"));
  assert.ok(!ok("src/membros/nova.md", "added"));
  assert.ok(!ok("src/membros/ana-souza.md", "renamed", { previous_filename: "src/membros/bia.md" }));
  assert.ok(!ok("src/assets/img/membros/bia.jpg"), "trocar a foto de outra pessoa");
  assert.ok(!ok("src/novidades/x.md", "added"));
});

test("membro não muda e-mail, função, ordem nem exibição", async () => {
  const { campoDaCoordenacaoMudou } = await import("../worker/papeis.js");
  assert.equal(campoDaCoordenacaoMudou(perfilAna, perfilAna.replace('"Ana@Example.org"', "Ana@Example.org").replace("Texto.", "Outro texto.")), null);
  assert.equal(campoDaCoordenacaoMudou(perfilAna, perfilAna.replace("ativo: true", "ativo: false")), "ativo");
  assert.equal(campoDaCoordenacaoMudou(perfilAna, perfilAna.replace("ativo: true", "ativo: true\nordem: 0")), "ordem");
});

test("texto de editor ou membro: nada que rode código ou ponha script no site", () => {
  const md = (frente, corpo = "Texto.") => `---\n${frente}\n---\n${corpo}\n`;
  assert.equal(motivoTextoInseguro(md('nome: "Ana"\nlattes: "http://lattes.cnpq.br/1"', "Data: 5 de novembro.")), null);
  assert.ok(motivoTextoInseguro("---js\n{ a: 1 }\n---\n"));
  assert.ok(motivoTextoInseguro("sem dados\n"));
  assert.ok(motivoTextoInseguro(md("nome: Ana", "{{ ''.constructor.constructor('return process')() }}")));
  assert.ok(motivoTextoInseguro(md("nome: Ana", "{% include 'x' %}")));
  assert.ok(motivoTextoInseguro(md("nome: Ana", "<script>alert(1)</script>")));
  assert.ok(motivoTextoInseguro(md("nome: Ana", "<img src=x onerror=alert(1)>")));
  assert.ok(motivoTextoInseguro(md('site_pessoal: "javascript:alert(1)"')));
  assert.ok(motivoTextoInseguro(md('site_pessoal: "java\tscript:alert(1)"')));
  assert.ok(motivoTextoInseguro(md('site_pessoal: "\\x6aavascript:alert(1)"')));
  assert.ok(motivoTextoInseguro(md('link: "data:text/html;base64,PHA+"')));
  assert.ok(motivoTextoInseguro(md('permalink: "/index.html"')));
  assert.ok(motivoTextoInseguro(md('"layout": "x"')));
  assert.ok(motivoTextoInseguro(md("eleventyComputed:\n  title: x")));
  assert.ok(motivoTextoInseguro(md("<<: *base")));
});

test("o conteúdo que já está no site passa na conferência", async () => {
  const { readdir } = await import("node:fs/promises");
  for (const pasta of ["novidades", "eventos", "membros", "publicacoes", "coloquio/edicoes"]) {
    const nomes = await readdir(new URL(`../src/${pasta}/`, import.meta.url)).catch(() => []);
    for (const nome of nomes.filter((n) => n.endsWith(".md"))) {
      const texto = await readFile(new URL(`../src/${pasta}/${nome}`, import.meta.url), "utf8");
      assert.equal(motivoTextoInseguro(texto), null, `${pasta}/${nome}`);
    }
  }
});

// --------------------------------------------------------------- config.yml
const configReal = await readFile(new URL("../src/admin/config.yml", import.meta.url), "utf8");

test("config do administrador é o arquivo inteiro", () => {
  assert.equal(configDoPapel(configReal, { papel: "admin" }), configReal);
});

test("config do editor tira só Páginas e configurações", () => {
  const nomes = (t) => blocosDoConfig(t).blocos.map((b) => b.nome);
  assert.deepEqual(nomes(configReal), ["novidades", "eventos", "membros", "publicacoes", "coloquio", "configuracoes"]);
  const editor = configDoPapel(configReal, EDITOR);
  assert.deepEqual(nomes(editor), ["novidades", "eventos", "membros", "publicacoes", "coloquio"]);
  assert.doesNotMatch(editor, /banners\.json|site\.json|o-grupo\.md/);
  assert.match(editor, /^backend:\n  name: github/m);
});

test("config do membro tem só o próprio perfil, com o e-mail escondido", () => {
  const t = configDoPapel(configReal, MEMBRO);
  const { blocos } = blocosDoConfig(t);
  assert.deepEqual(blocos.map((b) => b.nome), ["meu-perfil"]);
  assert.match(t, /\n        file: src\/membros\/ana-souza\.md\n/);
  assert.match(t, /\n          - \{ name: nome, label: Nome completo, widget: string \}\n/);
  for (const campo of ["email", "funcao", "ordem", "ativo"]) {
    assert.match(t, new RegExp(`\\n          - \\{ name: ${campo}, widget: hidden \\}\\n`), campo);
  }
  assert.doesNotMatch(t, /Coordenação/, "a lista de funções não aparece para o membro");
  assert.doesNotMatch(t, /folder: src\/novidades|create: true/);
  // Mesmos campos da coleção membros, nada a mais nem a menos.
  const campos = (texto) => [...texto.matchAll(/- \{ name: (\w+),|- name: (\w+)\n/g)].map((m) => m[1] ?? m[2]);
  const original = blocosDoConfig(configReal).blocos.find((b) => b.nome === "membros").linhas.join("\n");
  assert.deepEqual(campos(t).filter((c) => !["meu-perfil", "perfil"].includes(c)), campos(original).filter((c) => c !== "membros"));
});

// ------------------------------------------------------- Ponte do GitHub
/** GitHub de mentira: main em "a"*40, commit novo em "b"*40 com os arquivos dados. */
function githubFalso({ arquivos = [], textos = {}, antes = {}, status = "ahead" } = {}) {
  const pedidos = [];
  const buscar = async (url, init = {}) => {
    pedidos.push({ url, metodo: init.method ?? "GET" });
    if (url === `${API}/repos/${R}/git/ref/heads/main`) return Response.json({ object: { sha: "a".repeat(40) } });
    if (url.startsWith(`${API}/repos/${R}/compare/`)) return Response.json({ status, files: arquivos });
    if (url.includes("/contents/") && (init.method ?? "GET") === "GET") {
      const u = new URL(url);
      const caminho = decodeURIComponent(u.pathname.split("/contents/")[1]);
      const deAntes = u.searchParams.get("ref") === "a".repeat(40);
      return new Response((deAntes ? antes[caminho] : textos[caminho]) ?? perfilAna);
    }
    return Response.json({ ok: true });
  };
  return { pedidos, buscar, repassou: () => pedidos.filter((p) => p.metodo !== "GET") };
}

async function pedido(email, caminho, { method = "GET", corpo } = {}) {
  return new Request(`https://${D}/api/github/repos/${R}${caminho}`, {
    method,
    headers: { "Cf-Access-Jwt-Assertion": await tokenDe(email), Origin: `https://${D}`, "Content-Type": "application/json" },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
}
const mover = { sha: "b".repeat(40), force: false };

test("ponte: quem não tem papel não usa o painel, nem para ler", async () => {
  const gh = githubFalso();
  const r = await repassarAoGithub(await pedido("estranho@example.org", "/contents/src"), env, { chaves: [publica], perfis, buscar: gh.buscar });
  assert.equal(r.status, 403);
  assert.match((await r.json()).message, /não tem permissão/);
  assert.equal(gh.pedidos.length, 0);
});

test("ponte: membro salva o próprio perfil", async () => {
  const gh = githubFalso({ arquivos: [{ filename: "src/membros/ana-souza.md", status: "modified" }] });
  for (const passo of ["/git/blobs", "/git/trees", "/git/commits"]) {
    const r = await repassarAoGithub(await pedido("ana@example.org", passo, { method: "POST", corpo: {} }), env, { chaves: [publica], perfis, buscar: gh.buscar });
    assert.equal(r.status, 200, passo);
  }
  const r = await repassarAoGithub(await pedido("ana@example.org", "/git/refs/heads/main", { method: "PATCH", corpo: mover }), env, { chaves: [publica], perfis, buscar: gh.buscar });
  assert.equal(r.status, 200);
  assert.ok(gh.pedidos.some((p) => p.url === `${API}/repos/${R}/compare/${"a".repeat(40)}...${"b".repeat(40)}`));
  assert.ok(gh.pedidos.some((p) => p.url.endsWith(`/contents/src/membros/ana-souza.md?ref=${"b".repeat(40)}`)));
  assert.ok(gh.repassou().some((p) => p.metodo === "PATCH" && p.url === `${API}/repos/${R}/git/refs/heads/main`));
});

test("ponte: membro não grava o perfil de outra pessoa nem texto com código", async () => {
  const casos = [
    githubFalso({ arquivos: [{ filename: "src/membros/bia.md", status: "modified" }] }),
    githubFalso({ arquivos: [{ filename: "src/membros/ana-souza.md", status: "modified" }, { filename: "src/_data/site.json", status: "modified" }] }),
    githubFalso({ arquivos: [{ filename: "src/membros/ana-souza.md", status: "modified" }], textos: { "src/membros/ana-souza.md": "---\nnome: x\n---\n{{ 1 }}" } }),
    githubFalso({ arquivos: [{ filename: "src/membros/ana-souza.md", status: "modified" }], status: "diverged" }),
    githubFalso({
      arquivos: [{ filename: "src/membros/ana-souza.md", status: "modified" }],
      textos: { "src/membros/ana-souza.md": perfilAna.replace("ativo: true", "ativo: true\nfuncao: coordenacao") },
    }),
    githubFalso({
      arquivos: [{ filename: "src/membros/ana-souza.md", status: "modified" }],
      textos: { "src/membros/ana-souza.md": perfilAna.replace("Ana@Example.org", "outra@example.org") },
    }),
  ];
  for (const gh of casos) {
    const r = await repassarAoGithub(await pedido("ana@example.org", "/git/refs/heads/main", { method: "PATCH", corpo: mover }), env, { chaves: [publica], perfis, buscar: gh.buscar });
    assert.equal(r.status, 403);
    assert.ok(!gh.repassou().some((p) => p.metodo === "PATCH"), "não move o main");
  }
  const forcado = githubFalso({ arquivos: [{ filename: "src/membros/ana-souza.md", status: "modified" }] });
  const r = await repassarAoGithub(await pedido("ana@example.org", "/git/refs/heads/main", { method: "PATCH", corpo: { ...mover, force: true } }), env, { chaves: [publica], perfis, buscar: forcado.buscar });
  assert.equal(r.status, 403);
});

test("ponte: membro não cria ramo, não usa a API de arquivos e não exclui", async () => {
  const gh = githubFalso();
  const tentativas = [
    ["/git/refs", "POST", { ref: "refs/heads/x", sha: "b".repeat(40) }],
    ["/git/refs/heads/outro", "PATCH", mover],
    ["/contents/src/membros/ana-souza.md", "PUT", { content: "eA==", branch: "main" }],
    ["/contents/src/membros/ana-souza.md", "DELETE", { sha: "c", branch: "main" }],
  ];
  for (const [caminho, method, corpo] of tentativas) {
    const r = await repassarAoGithub(await pedido("ana@example.org", caminho, { method, corpo }), env, { chaves: [publica], perfis, buscar: gh.buscar });
    assert.equal(r.status, 403, `${method} ${caminho}`);
  }
  assert.equal(gh.repassou().length, 0);
});

test("ponte: editor exclui pela lista nas pastas dele, mas não configurações", async () => {
  const gh = githubFalso();
  const ok = await repassarAoGithub(await pedido("editor@example.org", "/contents/src/novidades/2026-x.md", { method: "DELETE", corpo: { sha: "c", branch: "main" } }), env, { chaves: [publica], perfis, buscar: gh.buscar });
  assert.equal(ok.status, 200);
  for (const caminho of ["/contents/src/_data/site.json", "/contents/src%2F_data%2Fsite.json", "/contents/src/novidades/..%2F..%2F_data%2Fsite.json"]) {
    const r = await repassarAoGithub(await pedido("editor@example.org", caminho, { method: "DELETE", corpo: { sha: "c", branch: "main" } }), env, { chaves: [publica], perfis, buscar: gh.buscar });
    assert.equal(r.status, 403, caminho);
  }
  const outroRamo = await repassarAoGithub(await pedido("editor@example.org", "/contents/src/novidades/x.md", { method: "DELETE", corpo: { sha: "c", branch: "teste" } }), env, { chaves: [publica], perfis, buscar: gh.buscar });
  assert.equal(outroRamo.status, 403);
});

test("ponte: editor não mexe em Páginas e configurações nem pelo commit", async () => {
  const gh = githubFalso({ arquivos: [{ filename: "src/paginas/o-grupo.md", status: "modified" }] });
  const r = await repassarAoGithub(await pedido("editor@example.org", "/git/refs/heads/main", { method: "PATCH", corpo: mover }), env, { chaves: [publica], perfis, buscar: gh.buscar });
  assert.equal(r.status, 403);
});

test("ponte: administrador grava sem conferência, como antes", async () => {
  const gh = githubFalso({ arquivos: [{ filename: "src/_data/site.json", status: "modified" }] });
  const r = await repassarAoGithub(await pedido("admin@example.org", "/git/refs/heads/main", { method: "PATCH", corpo: { ...mover, force: true } }), env, { chaves: [publica], perfis, buscar: gh.buscar });
  assert.equal(r.status, 200);
  assert.equal(gh.pedidos.length, 1, "vai direto ao GitHub");
});

test("login do painel: e-mail sem papel recebe o aviso", async () => {
  const req = async (email) => new Request(`https://${D}/api/auth?provider=github`, { headers: { "Cf-Access-Jwt-Assertion": await tokenDe(email) } });
  assert.match(await (await entrarNoPainel(await req("estranho@example.org"), env, { chaves: [publica], perfis })).text(), /error.*não tem permissão/);
  assert.match(await (await entrarNoPainel(await req("ana@example.org"), env, { chaves: [publica], perfis })).text(), /success/);
  assert.match(await (await entrarNoPainel(await req("admin@example.org"), { ...env, PAINEL_ADMINS: "" }, { chaves: [publica], perfis })).text(), /PAINEL_ADMINS/);
});

// --------------------------------------------------- Página e config servidos
const assets = {
  ASSETS: {
    fetch: async (req) => {
      const p = new URL(req.url).pathname;
      if (p === "/admin/config.yml") return new Response(configReal, { headers: { "Content-Type": "text/yaml" } });
      return new Response(`página ${p}`);
    },
  },
};

test("rotas: config.yml e a página do painel passam pelo Worker no domínio principal", () => {
  assert.deepEqual(resolverRota(`https://${D}/admin/config.yml`, D), { tipo: "config" });
  assert.deepEqual(resolverRota(`https://${D}/admin/`, D), { tipo: "painel", caminho: "/admin/" });
  assert.deepEqual(resolverRota(`https://${D}/admin/painel.js`, D), { tipo: "assets", caminho: "/admin/painel.js" });
});

test("config.yml servido conforme o papel", async () => {
  const req = async (email) => new Request(`https://${D}/admin/config.yml`, { headers: { "Cf-Access-Jwt-Assertion": await tokenDe(email) } });
  const e = { ...env, ...assets };
  const admin = await servirConfig(await req("admin@example.org"), e, { chaves: [publica], perfis });
  assert.equal(await admin.text(), configReal);
  const membro = await servirConfig(await req("ana@example.org"), e, { chaves: [publica], perfis });
  assert.match(await membro.text(), /file: src\/membros\/ana-souza\.md/);
  assert.equal(membro.headers.get("Cache-Control"), "no-store");
  const estranho = await servirConfig(await req("estranho@example.org"), e, { chaves: [publica], perfis });
  assert.equal(estranho.status, 403);
  // Antes de configurar o login, nada muda.
  const semLogin = await servirConfig(new Request(`https://${D}/admin/config.yml`), { ...assets }, {});
  assert.equal(await semLogin.text(), configReal);
});

test("página do painel: aviso para quem não tem papel, Decap para os outros", async () => {
  const req = async (email) => new Request(`https://${D}/admin/`, { headers: { "Cf-Access-Jwt-Assertion": await tokenDe(email) } });
  const e = { ...env, ...assets };
  const aviso = await servirPainel(await req("Estranho<b>@example.org"), e, "/admin/", { chaves: [publica], perfis });
  assert.equal(aviso.status, 403);
  const html = await aviso.text();
  assert.match(html, /Sem acesso ao painel/);
  assert.doesNotMatch(html, /<b>@/, "o e-mail aparece escapado");
  const painel = await servirPainel(await req("ana@example.org"), e, "/admin/", { chaves: [publica], perfis });
  assert.equal(await painel.text(), "página /admin/");
});
