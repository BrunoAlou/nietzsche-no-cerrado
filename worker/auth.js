/**
 * Login do painel /admin (Decap CMS) sem conta no GitHub.
 *
 * Quem entra no painel passa antes pelo Cloudflare Access (e-mail + código).
 * O Worker confere esse login (acesso.js) e entrega ao Decap uma "chave" que
 * só funciona aqui dentro: o Decap fala com /api/github, e o Worker repassa
 * para o GitHub com a chave do repositório guardada como segredo (github.js).
 * A chave real nunca chega ao navegador.
 *
 * Configuração em docs/PAINEL.md.
 */
import { acessoDoPedido, semPapel } from "./papeis.js";

/** Chave de mentira entregue ao Decap; a de verdade fica no Worker. */
export const CHAVE_DO_PAINEL = "painel-nietzsche";

export async function entrarNoPainel(request, env, opcoes = {}) {
  if (!env.GITHUB_TOKEN || !env.ACCESS_EQUIPE || !env.ACCESS_AUD) {
    return paginaResposta("error", { message: "Login do painel ainda não configurado." });
  }
  const { pessoa, acesso } = await acessoDoPedido(request, env, opcoes);
  if (!pessoa) {
    return paginaResposta("error", { message: "Entre com o seu e-mail na tela de acesso e tente de novo." });
  }
  if (!acesso) return paginaResposta("error", { message: semPapel(env) });
  return paginaResposta("success", { token: CHAVE_DO_PAINEL, provider: "github" });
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
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}
