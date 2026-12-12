/**
 * A página do painel (/admin) e o config.yml mudam conforme o papel de quem entra
 * (worker/papeis.js). Sem a configuração do login, tudo sai como está nos arquivos.
 */
import { acessoDoPedido, configDoPapel, semPapel } from "./papeis.js";

const configurado = (env) => Boolean(env.GITHUB_TOKEN && env.ACCESS_EQUIPE && env.ACCESS_AUD);

function arquivo(request, env, caminho) {
  return env.ASSETS.fetch(new Request(new URL(caminho, request.url), request));
}

const escapar = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** config.yml do Decap: o do administrador é o arquivo; o dos outros papéis é recortado. */
export async function servirConfig(request, env, opcoes = {}) {
  const original = await arquivo(request, env, "/admin/config.yml");
  if (!configurado(env) || !original.ok) return original;
  const { pessoa, acesso } = await acessoDoPedido(request, env, opcoes);
  const cab = { "Content-Type": "text/yaml; charset=utf-8", "Cache-Control": "no-store" };
  if (!pessoa || !acesso) return new Response(`# ${pessoa ? semPapel(env) : "Entre pelo login do painel."}\n`, { status: 403, headers: cab });
  try {
    return new Response(configDoPapel(await original.text(), acesso), { status: 200, headers: cab });
  } catch {
    return new Response("# Não foi possível montar o painel.\n", { status: 500, headers: cab });
  }
}

/** Página do painel: quem entrou pelo Access sem ter papel vê um aviso em vez do Decap. */
export async function servirPainel(request, env, caminho, opcoes = {}) {
  if (configurado(env)) {
    const { pessoa, acesso } = await acessoDoPedido(request, env, opcoes);
    if (pessoa && !acesso) {
      const html = `<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>Painel · Nietzsche no Cerrado</title>
<body style="font-family:system-ui,sans-serif;max-width:32rem;margin:4rem auto;padding:0 1rem;line-height:1.5">
<h1 style="font-size:1.4rem">Sem acesso ao painel</h1>
<p>${escapar(semPapel(env))}</p>
<p>Você entrou como <strong>${escapar(pessoa.email)}</strong>.</p>
</body></html>`;
      return new Response(html, {
        status: 403,
        headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
      });
    }
  }
  return arquivo(request, env, caminho);
}
