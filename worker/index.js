/**
 * Worker do site (Cloudflare). Serve os arquivos gerados pelo Eleventy (_site/)
 * e acrescenta duas coisas que um site estático não faz sozinho:
 *  1. subdomínio por membro (rotas.js)
 *  2. login do painel /admin com GitHub (auth.js)
 */
import { resolverRota } from "./rotas.js";
import { iniciarLogin, concluirLogin } from "./auth.js";

export default {
  async fetch(request, env) {
    const rota = resolverRota(request.url, env.DOMINIO_BASE, {
      redirecionarWorkersDev: env.REDIRECIONAR_WORKERS_DEV === "sim",
    });

    if (rota.tipo === "auth") return iniciarLogin(request, env);
    if (rota.tipo === "callback") return concluirLogin(request, env);
    if (rota.tipo === "redirecionar") return Response.redirect(rota.url, rota.status);

    const url = new URL(request.url);
    const destino = new URL(rota.caminho, url.origin);
    const resposta = await env.ASSETS.fetch(new Request(destino, request));

    // Subdomínio de um membro que não existe: manda para a lista de membros
    if (rota.membro && resposta.status === 404) {
      return Response.redirect(`https://${env.DOMINIO_BASE}/membros/`, 302);
    }
    return resposta;
  },
};
