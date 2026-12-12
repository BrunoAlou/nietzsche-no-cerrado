import { test } from "node:test";
import assert from "node:assert/strict";
import { verificarToken, tokenDoPedido } from "../worker/acesso.js";
import { entrarNoPainel, CHAVE_DO_PAINEL } from "../worker/auth.js";
import { repassarAoGithub, caminhoPermitido } from "../worker/github.js";

const EQUIPE = "nietzsche.cloudflareaccess.com";
const AUD = "aud-de-teste";
const D = "nietzschenocerrado.com";

const par = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);
const publica = { ...(await crypto.subtle.exportKey("jwk", par.publicKey)), kid: "k1" };
const outroPar = await crypto.subtle.generateKey(
  { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
  true,
  ["sign", "verify"],
);

const b64 = (bytes) => Buffer.from(bytes).toString("base64url");
async function assinar(dados, { chave = par.privateKey, kid = "k1", alg = "RS256" } = {}) {
  const cab = b64(JSON.stringify({ alg, kid }));
  const corpo = b64(JSON.stringify(dados));
  const sig = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", chave, new TextEncoder().encode(`${cab}.${corpo}`));
  return `${cab}.${corpo}.${b64(new Uint8Array(sig))}`;
}
const agora = Math.floor(Date.now() / 1000);
const valido = { aud: [AUD], iss: `https://${EQUIPE}`, exp: agora + 3600, email: "Editora@Example.ORG" };
const opcoes = { equipe: EQUIPE, aud: AUD, chaves: [publica] };
const env = { ACCESS_EQUIPE: EQUIPE, ACCESS_AUD: AUD, GITHUB_TOKEN: "segredo-real", PAINEL_ADMINS: "editora@example.org" };

test("token válido do Access devolve o e-mail", async () => {
  assert.deepEqual(await verificarToken(await assinar(valido), opcoes), { email: "editora@example.org" });
});

test("token recusado: assinatura de outra chave, aud errado, vencido, emissor errado", async () => {
  assert.equal(await verificarToken(await assinar(valido, { chave: outroPar.privateKey }), opcoes), null);
  assert.equal(await verificarToken(await assinar({ ...valido, aud: ["outro"] }), opcoes), null);
  assert.equal(await verificarToken(await assinar({ ...valido, exp: agora - 10 }), opcoes), null);
  assert.equal(await verificarToken(await assinar({ ...valido, iss: "https://x.cloudflareaccess.com" }), opcoes), null);
  assert.equal(await verificarToken(await assinar(valido, { kid: "k2" }), opcoes), null);
  assert.equal(await verificarToken("nada", opcoes), null);
  assert.equal(await verificarToken(null, opcoes), null);
});

test("token alterado depois de assinado é recusado", async () => {
  const [cab, , sig] = (await assinar(valido)).split(".");
  const falso = b64(JSON.stringify({ ...valido, email: "intruso@example.org" }));
  assert.equal(await verificarToken(`${cab}.${falso}.${sig}`, opcoes), null);
});

test("token é lido do cabeçalho ou do cookie", () => {
  assert.equal(tokenDoPedido(new Request("https://x/", { headers: { "Cf-Access-Jwt-Assertion": "a" } })), "a");
  assert.equal(tokenDoPedido(new Request("https://x/", { headers: { Cookie: "x=1; CF_Authorization=b" } })), "b");
  assert.equal(tokenDoPedido(new Request("https://x/")), null);
});

test("entrar no painel: sem configuração ou sem login dá erro; com login entrega a chave de mentira", async () => {
  const req = (h = {}) => new Request(`https://${D}/api/auth?provider=github`, { headers: h });
  assert.match(await (await entrarNoPainel(req(), {})).text(), /authorization:github:error/);
  assert.match(await (await entrarNoPainel(req(), env, { chaves: [publica] })).text(), /authorization:github:error/);
  const html = await (await entrarNoPainel(req({ "Cf-Access-Jwt-Assertion": await assinar(valido) }), env, { chaves: [publica] })).text();
  assert.match(html, new RegExp(`authorization:github:success:.*${CHAVE_DO_PAINEL}`));
  assert.doesNotMatch(html, /segredo-real/);
});

test("caminhos permitidos: só o repositório e o usuário", () => {
  const R = "BrunoAlou/nietzsche-no-cerrado";
  assert.ok(caminhoPermitido("/user", R));
  assert.ok(caminhoPermitido(`/repos/${R}`, R));
  assert.ok(caminhoPermitido(`/repos/${R}/contents/src/membros`, R));
  assert.ok(!caminhoPermitido(`/repos/${R}-outro/contents`, R));
  assert.ok(!caminhoPermitido("/repos/BrunoAlou/outro", R));
  assert.ok(!caminhoPermitido("/user/repos", R));
  assert.ok(!caminhoPermitido(`/repos/${R}/../outro`, R));
  assert.ok(caminhoPermitido("/repositories/1487697968/contents?page=2", R));
  assert.ok(!caminhoPermitido("/repositories/123/contents", R));
});

test("ponte do GitHub: sem login responde 401 e não chama o GitHub", async () => {
  let chamou = false;
  const r = await repassarAoGithub(new Request(`https://${D}/api/github/user`), env, {
    chaves: [publica],
    buscar: async () => ((chamou = true), new Response("{}")),
  });
  assert.equal(r.status, 401);
  assert.equal(chamou, false);
});

test("ponte do GitHub: com login usa a chave guardada e reescreve a paginação", async () => {
  let pedido;
  const r = await repassarAoGithub(
    new Request(`https://${D}/api/github/repos/BrunoAlou/nietzsche-no-cerrado/contents/src?ref=main`, {
      method: "PUT",
      headers: { "Cf-Access-Jwt-Assertion": await assinar(valido), Authorization: `token ${CHAVE_DO_PAINEL}`, "Content-Type": "application/json" },
      body: '{"a":1}',
    }),
    env,
    {
      chaves: [publica],
      buscar: async (url, init) => {
        pedido = { url, init };
        return new Response("[]", {
          status: 200,
          headers: { "Content-Type": "application/json", Link: '<https://api.github.com/repositories/1/contents?page=2>; rel="next"' },
        });
      },
    },
  );
  assert.equal(r.status, 200);
  assert.equal(pedido.url, "https://api.github.com/repos/BrunoAlou/nietzsche-no-cerrado/contents/src?ref=main");
  assert.equal(pedido.init.method, "PUT");
  assert.equal(pedido.init.headers.get("Authorization"), "Bearer segredo-real");
  assert.equal(new TextDecoder().decode(pedido.init.body), '{"a":1}');
  assert.equal(r.headers.get("Link"), `<https://${D}/api/github/repositories/1/contents?page=2>; rel="next"`);
});

test("ponte do GitHub: caminho fora do repositório é barrado", async () => {
  const r = await repassarAoGithub(
    new Request(`https://${D}/api/github/user/repos`, { headers: { "Cf-Access-Jwt-Assertion": await assinar(valido) } }),
    env,
    { chaves: [publica], buscar: async () => new Response("{}") },
  );
  assert.equal(r.status, 403);
});

test("ponte do GitHub: escrita vinda de outro site é barrada", async () => {
  let chamou = false;
  const r = await repassarAoGithub(
    new Request(`https://${D}/api/github/repos/BrunoAlou/nietzsche-no-cerrado/contents/x`, {
      method: "PUT",
      headers: { "Cf-Access-Jwt-Assertion": await assinar(valido), Origin: "https://site-malicioso.example" },
      body: "{}",
    }),
    env,
    { chaves: [publica], buscar: async () => ((chamou = true), new Response("{}")) },
  );
  assert.equal(r.status, 403);
  assert.equal(chamou, false);
});

test("ponte do GitHub: alterar ou apagar o repositório em si é barrado", async () => {
  for (const method of ["DELETE", "PATCH"]) {
    const r = await repassarAoGithub(
      new Request(`https://${D}/api/github/repos/BrunoAlou/nietzsche-no-cerrado`, {
        method,
        headers: { "Cf-Access-Jwt-Assertion": await assinar(valido), Origin: `https://${D}` },
      }),
      env,
      { chaves: [publica], buscar: async () => new Response("{}") },
    );
    assert.equal(r.status, 403, method);
  }
});

test("caminhos com barra ou ponto codificados para sair do repositório são barrados", () => {
  const R = "BrunoAlou/nietzsche-no-cerrado";
  assert.ok(!caminhoPermitido(`/repos/${R}/contents/%2e%2e/x`, R));
  assert.ok(!caminhoPermitido(`/repos/${R}%2F..%2Foutro`, R));
  assert.ok(!caminhoPermitido(`/repos/${R}/git/trees/main:%2E%2E%252F%252E%252E`, R));
  assert.ok(!caminhoPermitido(`/repos/BrunoAlou%2Fnietzsche-no-cerrado/contents`, R));
  assert.ok(!caminhoPermitido(`/repos/${R}/contents/a%5C..%5Cb`, R));
  assert.ok(!caminhoPermitido(`/repos/${R}/contents/%E0%A4%A`, R));
});

test("a barra codificada que o Decap usa para abrir um arquivo passa", () => {
  const R = "BrunoAlou/nietzsche-no-cerrado";
  assert.ok(caminhoPermitido(`/repos/${R}/git/trees/main:src%2Fmembros`, R));
  assert.ok(caminhoPermitido(`/repos/${R}/git/trees/main:src%2Fcoloquio%2Fedicoes`, R));
});

test("painel entra direto com a mesma chave de mentira do Worker", async () => {
  const { readFile } = await import("node:fs/promises");
  const html = await readFile(new URL("../src/admin/index.html", import.meta.url), "utf8");
  assert.match(html, new RegExp(`token: "${CHAVE_DO_PAINEL}", backendName: "github"`));
  assert.ok(html.indexOf("decap-cms-user") < html.indexOf("decap-cms@"), "a chave precisa ser gravada antes de carregar o Decap");
});

test("ajustes do painel: pastas iguais às do config.yml e ordem dos scripts", async () => {
  const { readFile } = await import("node:fs/promises");
  const config = await readFile(new URL("../src/admin/config.yml", import.meta.url), "utf8");
  const script = await readFile(new URL("../src/admin/painel.js", import.meta.url), "utf8");
  const html = await readFile(new URL("../src/admin/index.html", import.meta.url), "utf8");

  // Coleções em pasta no config.yml: "  - name: x" seguido de "    folder: y".
  const pastas = {};
  for (const bloco of config.split(/\n  - name: /).slice(1)) {
    const nome = bloco.split("\n")[0].trim();
    const pasta = /\n    folder: (\S+)/.exec(bloco)?.[1];
    if (pasta) pastas[nome] = pasta;
  }
  assert.ok(Object.keys(pastas).length >= 5);
  for (const [nome, pasta] of Object.entries(pastas)) {
    assert.match(script, new RegExp(`${nome}: "${pasta}"`), `painel.js precisa conhecer a pasta de ${nome}`);
  }

  assert.match(config, /\nshow_preview_links: false\n/);
  const manual = html.indexOf("CMS_MANUAL_INIT = true");
  const decap = html.indexOf("decap-cms@");
  const ajustes = html.indexOf('src="/admin/painel.js"');
  assert.ok(manual !== -1 && manual < decap, "o início manual vem antes do Decap");
  assert.ok(ajustes > decap, "painel.js vem depois do Decap");
  assert.match(script, /window\.CMS\.init\(\)/, "painel.js inicia o painel");
});
