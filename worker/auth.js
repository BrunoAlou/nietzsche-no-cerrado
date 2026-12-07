/**
 * Login do painel /admin (Decap CMS) com GitHub, sem serviço externo.
 *
 * Requer um "OAuth App" no GitHub (Settings > Developer settings > OAuth Apps):
 *   Authorization callback URL: https://<seu-site>/api/callback
 * e os segredos no Cloudflare:
 *   npx wrangler secret put GITHUB_CLIENT_ID
 *   npx wrangler secret put GITHUB_CLIENT_SECRET
 */

const GITHUB = "https://github.com/login/oauth";

export function iniciarLogin(request, env) {
  if (!env.GITHUB_CLIENT_ID) return new Response("Login do painel ainda não configurado.", { status: 501 });
  const url = new URL(request.url);
  const estado = crypto.randomUUID();
  const destino = new URL(`${GITHUB}/authorize`);
  destino.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
  destino.searchParams.set("redirect_uri", `${url.origin}/api/callback`);
  destino.searchParams.set("scope", "repo,user");
  destino.searchParams.set("state", estado);
  return new Response(null, {
    status: 302,
    headers: {
      Location: destino.toString(),
      "Set-Cookie": `decap_estado=${estado}; Path=/api; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    },
  });
}

export async function concluirLogin(request, env) {
  const url = new URL(request.url);
  const codigo = url.searchParams.get("code");
  const estado = url.searchParams.get("state");
  const cookie = request.headers.get("Cookie") ?? "";
  const esperado = /(?:^|;\s*)decap_estado=([^;]+)/.exec(cookie)?.[1];

  if (!codigo || !estado || estado !== esperado) {
    return paginaResposta("error", { message: "Falha na verificação do login. Tente de novo." });
  }

  const resposta = await fetch(`${GITHUB}/access_token`, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/json", "User-Agent": "nietzsche-no-cerrado" },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code: codigo,
      redirect_uri: `${url.origin}/api/callback`,
    }),
  });
  const dados = await resposta.json().catch(() => ({}));
  if (!dados.access_token) {
    return paginaResposta("error", { message: dados.error_description ?? "Não foi possível obter o acesso." });
  }
  return paginaResposta("success", { token: dados.access_token, provider: "github" });
}

/** Página que devolve o resultado para a janela do Decap (protocolo postMessage do Decap CMS). */
export function paginaResposta(status, conteudo) {
  const mensagem = `authorization:github:${status}:${JSON.stringify(conteudo)}`;
  const html = `<!doctype html><meta charset="utf-8"><title>Login</title>
<p>Concluindo login…</p>
<script>
  (function () {
    var mensagem = ${JSON.stringify(mensagem)};
    function receber(e) {
      if (e.origin !== window.location.origin) return;
      window.opener.postMessage(mensagem, e.origin);
      window.removeEventListener("message", receber);
    }
    window.addEventListener("message", receber);
    window.opener && window.opener.postMessage("authorizing:github", window.location.origin);
  })();
</script>`;
  return new Response(html, {
    status: 200,
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "Set-Cookie": "decap_estado=; Path=/api; Max-Age=0",
    },
  });
}
