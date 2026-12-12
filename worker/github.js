/**
 * Ponte entre o painel e a API do GitHub.
 *
 * O Decap CMS chama https://<site>/api/github/... (api_root em src/admin/config.yml).
 * Aqui conferimos o login do Cloudflare Access e repassamos o pedido para
 * https://api.github.com com a chave guardada no segredo GITHUB_TOKEN
 * (token "fine-grained" do GitHub, só para este repositório, permissão Contents: read and write).
 *
 * Só passam pedidos sobre o próprio repositório e sobre o usuário.
 * Quem não é administrador só grava o que o papel permite (conferirGravacao, papeis.js).
 */
import {
  acessoDoPedido,
  semPapel,
  arquivoPermitido,
  precisaConferirTexto,
  motivoTextoInseguro,
  campoDaCoordenacaoMudou,
  PASTA_MEMBROS,
} from "./papeis.js";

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

function cabecalhosDoGithub(env, accept = "application/vnd.github+json") {
  return new Headers({
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: accept,
    "User-Agent": "nietzsche-no-cerrado-painel",
    "X-GitHub-Api-Version": "2022-11-28",
  });
}

const NEGADO = "Seu nível de acesso no painel não permite essa alteração.";

/**
 * Gravação de quem não é administrador: confere antes de mandar ao GitHub.
 * O Decap salva em quatro passos: blobs, árvore e commit (objetos soltos, que não mudam
 * nada no site) e por fim move o ramo main para o commit novo. É nesse último passo que
 * comparamos o main atual com o commit novo e conferimos cada arquivo alterado.
 * Devolve o motivo da recusa, ou null.
 */
export async function conferirGravacao({ metodo, caminho, corpo, repo, acesso, env, buscar }) {
  const base = `/repos/${repo}`;
  if (!caminho.toLowerCase().startsWith(`${base.toLowerCase()}/`)) return NEGADO;
  const resto = caminho.slice(base.length);
  const pedir = (c, accept) => buscar(`${API}${base}${c}`, { headers: cabecalhosDoGithub(env, accept) });
  let dados = {};
  try {
    dados = corpo && corpo.byteLength ? JSON.parse(new TextDecoder().decode(corpo)) : {};
  } catch {
    return NEGADO;
  }

  if (metodo === "POST" && ["/git/blobs", "/git/trees", "/git/commits"].includes(resto)) return null;

  if (metodo === "PATCH" && resto === "/git/refs/heads/main") {
    if (dados.force) return NEGADO;
    if (!/^[0-9a-f]{40}$/.test(String(dados.sha))) return NEGADO;
    const ref = await pedir("/git/ref/heads/main");
    if (!ref.ok) return "Não foi possível conferir a alteração. Tente de novo.";
    const atual = (await ref.json())?.object?.sha;
    const comp = await pedir(`/compare/${atual}...${dados.sha}`);
    if (!comp.ok) return "Não foi possível conferir a alteração. Tente de novo.";
    const { status, files } = await comp.json();
    if (status === "identical") return null;
    // O GitHub lista no máximo 300 arquivos; acima disso não dá para conferir tudo.
    if (status !== "ahead" || !Array.isArray(files) || files.length >= 300) return NEGADO;
    for (const arquivo of files) {
      if (!arquivoPermitido(acesso, arquivo)) return `${NEGADO} (${arquivo.filename})`;
    }
    for (const arquivo of files.filter(precisaConferirTexto)) {
      const partes = arquivo.filename.split("/").map(encodeURIComponent).join("/");
      const r = await pedir(`/contents/${partes}?ref=${dados.sha}`, "application/vnd.github.raw");
      if (!r.ok) return "Não foi possível conferir a alteração. Tente de novo.";
      const texto = await r.text();
      const motivo = motivoTextoInseguro(texto);
      if (motivo) return `Não foi possível salvar: ${motivo}.`;
      if (acesso.papel === "membro" && arquivo.filename.startsWith(`${PASTA_MEMBROS}/`)) {
        const antes = await pedir(`/contents/${partes}?ref=${atual}`, "application/vnd.github.raw");
        if (!antes.ok) return "Não foi possível conferir a alteração. Tente de novo.";
        const campo = campoDaCoordenacaoMudou(await antes.text(), texto);
        if (campo) return `Não foi possível salvar: o campo "${campo}" só pode ser mudado pela coordenação.`;
      }
    }
    return null;
  }

  // Excluir pela lista do painel (src/admin/painel.js): só editor, só nas pastas dele.
  if (metodo === "DELETE" && resto.startsWith("/contents/") && acesso.papel === "editor") {
    let arquivo;
    try {
      arquivo = decodeURIComponent(resto.slice("/contents/".length));
    } catch {
      return NEGADO;
    }
    if (dados.branch && dados.branch !== "main") return NEGADO;
    return arquivoPermitido(acesso, { filename: arquivo, status: "removed" }) ? null : NEGADO;
  }

  return NEGADO;
}

export async function repassarAoGithub(request, env, opcoes = {}) {
  if (!env.GITHUB_TOKEN || !env.ACCESS_EQUIPE || !env.ACCESS_AUD) {
    return json(501, { message: "Painel ainda não configurado." });
  }
  const buscar = opcoes.buscar ?? fetch;
  const { pessoa, acesso } = await acessoDoPedido(request, env, { ...opcoes, buscar });
  if (!pessoa) return json(401, { message: "Entre com o seu e-mail na tela de acesso." });
  if (!acesso) return json(403, { message: semPapel(env) });

  const url = new URL(request.url);
  if (origemAlheia(request, url)) return json(403, { message: "Origem não permitida." });
  const caminho = url.pathname.slice(PREFIXO.length) || "/";
  const repo = env.PAINEL_REPO ?? "BrunoAlou/nietzsche-no-cerrado";
  if (!caminhoPermitido(caminho, repo, env.PAINEL_REPO_ID ?? REPO_ID)) return json(403, { message: "Caminho não permitido." });
  // O painel só lê o repositório em si; alterar ou apagar o repositório nunca passa.
  const ehRaiz = caminho.toLowerCase() === `/repos/${repo}`.toLowerCase() || caminho === "/user";
  if (ehRaiz && !["GET", "HEAD"].includes(request.method)) return json(403, { message: "Operação não permitida." });

  const temCorpo = !["GET", "HEAD"].includes(request.method);
  const corpo = temCorpo ? await request.arrayBuffer() : undefined;
  if (temCorpo && acesso.papel !== "admin") {
    const recusa = await conferirGravacao({ metodo: request.method, caminho, corpo, repo, acesso, env, buscar });
    if (recusa) return json(403, { message: recusa });
  }

  const cabecalhos = cabecalhosDoGithub(env, request.headers.get("Accept") ?? "application/vnd.github+json");
  const tipo = request.headers.get("Content-Type");
  if (tipo) cabecalhos.set("Content-Type", tipo);

  const resposta = await buscar(`${API}${caminho}${url.search}`, {
    method: request.method,
    headers: cabecalhos,
    body: corpo,
  });

  const saida = new Headers();
  for (const nome of ["Content-Type", "ETag", "Last-Modified", "Link"]) {
    const valor = resposta.headers.get(nome);
    if (valor) saida.set(nome, valor.replaceAll(`${API}/`, `${url.origin}${PREFIXO}/`));
  }
  saida.set("Cache-Control", "no-store");
  return new Response(resposta.body, { status: resposta.status, headers: saida });
}
