/**
 * Ponte entre o painel e a API do GitHub.
 *
 * O Decap CMS chama https://<site>/api/github/... (api_root em src/admin/config.yml).
 * Aqui conferimos o login do Cloudflare Access e repassamos o pedido para
 * https://api.github.com com a chave guardada no segredo GITHUB_TOKEN
 * (token "fine-grained" do GitHub, só para este repositório, permissão Contents: read and write).
 *
 * Só passam pedidos sobre o próprio repositório e sobre o usuário.
 */
import { quemEsta } from "./acesso.js";

export const PREFIXO = "/api/github";
const API = "https://api.github.com";

/** Número do repositório no GitHub (aparece nos links de paginação). */
const REPO_ID = "1487697968";

/** O caminho pedido pode ir ao GitHub? */
export function caminhoPermitido(caminho, repo, repoId = REPO_ID) {
  if (caminho === "/user") return true;
  const bruto = caminho.toLowerCase();
  // O Decap codifica a barra da pasta (ex.: git/trees/main:src%2Fmembros), então "%2F" é normal.
  // Para barrar truques, decodificamos até o fim e recusamos "..", "//" e barra invertida.
  let c = bruto;
  for (let i = 0; i < 3 && c.includes("%"); i++) {
    try {
      c = decodeURIComponent(c);
    } catch {
      return false;
    }
  }
  if (c.includes("%") && /%[0-9a-f]{2}/.test(c)) return false;
  if (c.includes("..") || c.includes("//") || c.includes("\\")) return false;
  for (const base of [`/repos/${repo}`.toLowerCase(), `/repositories/${repoId}`]) {
    // O começo (dono, repositório) tem de vir sem codificação nenhuma.
    if (bruto === base || bruto.startsWith(`${base}/`)) return true;
  }
  return false;
}

function json(status, dados) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/** Pedido de escrita vindo de outro site (CSRF)? */
export function origemAlheia(request, url) {
  if (["GET", "HEAD"].includes(request.method)) return false;
  const origem = request.headers.get("Origin");
  if (origem && origem !== url.origin) return true;
  const site = request.headers.get("Sec-Fetch-Site");
  return Boolean(site && site !== "same-origin");
}

export async function repassarAoGithub(request, env, opcoes = {}) {
  if (!env.GITHUB_TOKEN || !env.ACCESS_EQUIPE || !env.ACCESS_AUD) {
    return json(501, { message: "Painel ainda não configurado." });
  }
  const pessoa = await quemEsta(request, env, opcoes);
  if (!pessoa) return json(401, { message: "Entre com o seu e-mail na tela de acesso." });

  const url = new URL(request.url);
  if (origemAlheia(request, url)) return json(403, { message: "Origem não permitida." });
  const caminho = url.pathname.slice(PREFIXO.length) || "/";
  const repo = env.PAINEL_REPO ?? "BrunoAlou/nietzsche-no-cerrado";
  if (!caminhoPermitido(caminho, repo, env.PAINEL_REPO_ID ?? REPO_ID)) return json(403, { message: "Caminho não permitido." });
  // O painel só lê o repositório em si; alterar ou apagar o repositório nunca passa.
  const ehRaiz = caminho.toLowerCase() === `/repos/${repo}`.toLowerCase() || caminho === "/user";
  if (ehRaiz && !["GET", "HEAD"].includes(request.method)) return json(403, { message: "Operação não permitida." });

  const cabecalhos = new Headers({
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: request.headers.get("Accept") ?? "application/vnd.github+json",
    "User-Agent": "nietzsche-no-cerrado-painel",
    "X-GitHub-Api-Version": "2022-11-28",
  });
  const tipo = request.headers.get("Content-Type");
  if (tipo) cabecalhos.set("Content-Type", tipo);

  const temCorpo = !["GET", "HEAD"].includes(request.method);
  const buscar = opcoes.buscar ?? fetch;
  const resposta = await buscar(`${API}${caminho}${url.search}`, {
    method: request.method,
    headers: cabecalhos,
    body: temCorpo ? await request.arrayBuffer() : undefined,
  });

  const saida = new Headers();
  for (const nome of ["Content-Type", "ETag", "Last-Modified", "Link"]) {
    const valor = resposta.headers.get(nome);
    if (valor) saida.set(nome, valor.replaceAll(`${API}/`, `${url.origin}${PREFIXO}/`));
  }
  saida.set("Cache-Control", "no-store");
  return new Response(resposta.body, { status: resposta.status, headers: saida });
}
