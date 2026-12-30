/**
 * Regras de roteamento do site (funções puras, testadas em tests/worker.test.js).
 *
 * Subdomínio por membro:
 *   https://<slug>.<dominio>/            -> conteúdo de /membros/<slug>/
 *   https://<slug>.<dominio>/assets/...  -> arquivos estáticos normais
 *   https://<slug>.<dominio>/<outro>     -> redireciona para https://<dominio>/<outro>
 */

/** Subdomínios que nunca são tratados como membros */
export const RESERVADOS = new Set(["www", "admin", "api", "painel", "mail", "email"]);

const SLUG_VALIDO = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Devolve o slug do membro a partir do host, ou null. */
export function slugDoSubdominio(host, dominio) {
  if (!host || !dominio) return null;
  const h = host.toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "");
  const d = dominio.toLowerCase();
  if (!h.endsWith(`.${d}`)) return null;
  const sub = h.slice(0, -(d.length + 1));
  if (sub.includes(".") || RESERVADOS.has(sub) || !SLUG_VALIDO.test(sub)) return null;
  return sub;
}

/** Endereços do próprio computador, onde não há https. */
function ehLocal(host) {
  return host === "localhost" || host.endsWith(".localhost") || host === "127.0.0.1" || host === "[::1]" || host === "::1";
}

/**
 * Decide o que fazer com uma requisição.
 * Retorna { tipo: "assets", caminho } | { tipo: "redirecionar", url, status } | { tipo: "auth" | "github" | "config" }
 *   | { tipo: "painel", caminho }
 */
export function resolverRota(urlTexto, dominio, opcoes = {}) {
  const url = new URL(urlTexto);
  const h = url.hostname.toLowerCase();

  // Endereço com http -> https, para o Google não achar duas versões de cada página.
  // Fica de fora o computador local (npm run dev / wrangler dev), que só roda em http.
  if (url.protocol === "http:" && !ehLocal(h)) {
    return { tipo: "redirecionar", url: `https://${url.host}${url.pathname}${url.search}`, status: 301 };
  }

  if (url.pathname === "/api/auth") return { tipo: "auth" };
  if (url.pathname === "/api/github" || url.pathname.startsWith("/api/github/")) return { tipo: "github" };

  // Endereço provisório (*.workers.dev) -> domínio próprio, para o Google
  // juntar tudo em um só endereço. Liga com REDIRECIONAR_WORKERS_DEV="sim".
  if (opcoes.redirecionarWorkersDev && dominio && h.endsWith(".workers.dev")) {
    return { tipo: "redirecionar", url: `https://${dominio}${url.pathname}${url.search}`, status: 301 };
  }

  // www -> domínio principal
  if (dominio && h === `www.${dominio}`) {
    return { tipo: "redirecionar", url: `https://${dominio}${url.pathname}${url.search}`, status: 301 };
  }

  const slug = slugDoSubdominio(h, dominio);
  if (!slug) {
    // A antiga Agenda virou Eventos (dez/2026): o endereço antigo continua funcionando.
    if (url.pathname === "/agenda" || url.pathname === "/agenda/") {
      return { tipo: "redirecionar", url: `${url.origin}/eventos/${url.search}`, status: 301 };
    }
    // O painel muda conforme o papel de quem entra (worker/papeis.js).
    if (url.pathname === "/admin/config.yml") return { tipo: "config" };
    if (["/admin", "/admin/", "/admin/index.html"].includes(url.pathname)) {
      return { tipo: "painel", caminho: url.pathname + url.search };
    }
    return { tipo: "assets", caminho: url.pathname + url.search };
  }

  if (url.pathname.startsWith("/assets/") || url.pathname === "/favicon.svg") {
    return { tipo: "assets", caminho: url.pathname + url.search };
  }
  if (url.pathname === "/" || url.pathname === "/index.html") {
    return { tipo: "assets", caminho: `/membros/${slug}/`, membro: slug };
  }
  return { tipo: "redirecionar", url: `https://${dominio}${url.pathname}${url.search}`, status: 302 };
}
