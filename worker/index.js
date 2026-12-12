/**
 * Worker do site (Cloudflare). Serve os arquivos gerados pelo Eleventy (_site/)
 * e acrescenta duas coisas que um site estático não faz sozinho:
 *  1. subdomínio por membro (rotas.js)
 *  2. login do painel /admin por e-mail, via Cloudflare Access (auth.js, acesso.js, github.js)
 *  3. níveis de permissão no painel: administrador, editor e membro (papeis.js, painel.js)
 */
import { resolverRota } from "./rotas.js";
import { entrarNoPainel } from "./auth.js";
import { repassarAoGithub } from "./github.js";
import { servirConfig, servirPainel } from "./painel.js";

/** Cabeçalhos de segurança em toda resposta do site. */
export function comCabecalhos(resposta, caminho) {
  const r = new Response(resposta.body, resposta);
  r.headers.set("X-Content-Type-Options", "nosniff");
  r.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (caminho.startsWith("/admin") || caminho.startsWith("/api/")) {
    // O painel e o login nunca podem abrir dentro de outro site.
    r.headers.set("X-Frame-Options", "DENY");
    r.headers.set("Content-Security-Policy", "frame-ancestors 'none'");
  } else if (!r.headers.has("X-Frame-Options")) {
    r.headers.set("X-Frame-Options", "SAMEORIGIN");
  }
  return r;
}

export default {
  async fetch(request, env) {
    const resposta = await atender(request, env);
    return comCabecalhos(resposta, new URL(request.url).pathname);
  },
};

async function atender(request, env) {
  const rota = resolverRota(request.url, env.DOMINIO_BASE, {
    redirecionarWorkersDev: env.REDIRECIONAR_WORKERS_DEV === "sim",
  });

  if (rota.tipo === "auth") return entrarNoPainel(request, env);
  if (rota.tipo === "github") return repassarAoGithub(request, env);
  if (rota.tipo === "config") return servirConfig(request, env);
  if (rota.tipo === "painel") return servirPainel(request, env, rota.caminho);
  if (rota.tipo === "redirecionar") return Response.redirect(rota.url, rota.status);

  const url = new URL(request.url);
  const destino = new URL(rota.caminho, url.origin);
  const resposta = await env.ASSETS.fetch(new Request(destino, request));

  // Subdomínio de um membro que não existe: manda para a lista de membros
  if (rota.membro && resposta.status === 404) {
    return Response.redirect(`https://${env.DOMINIO_BASE}/membros/`, 302);
  }
  return resposta;
}
