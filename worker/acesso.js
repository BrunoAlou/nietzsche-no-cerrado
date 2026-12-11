/**
 * Verifica quem está entrando no painel pelo Cloudflare Access.
 *
 * O Cloudflare Access fica na frente de /admin e /api: a pessoa digita o e-mail,
 * recebe um código e entra. Depois disso, cada pedido chega ao Worker com um
 * token assinado pela Cloudflare (JWT). Aqui conferimos a assinatura, o "aud"
 * da aplicação e a validade, para que só quem passou pelo Access use o painel,
 * mesmo que o pedido chegue por outro endereço (workers.dev, prévias).
 *
 * Configuração (Cloudflare → Workers → nietzsche-no-cerrado → Variables and Secrets):
 *   ACCESS_EQUIPE  domínio da equipe no Zero Trust, ex.: "nietzsche.cloudflareaccess.com"
 *   ACCESS_AUD     "Application Audience (AUD) Tag" da aplicação do Access
 */

const decodificador = new TextDecoder();

function base64url(texto) {
  const b64 = texto.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(texto.length / 4) * 4, "=");
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
}

function lerJson(parte) {
  return JSON.parse(decodificador.decode(base64url(parte)));
}

/** Lê o token do Access do cabeçalho ou do cookie. */
export function tokenDoPedido(request) {
  const cabecalho = request.headers.get("Cf-Access-Jwt-Assertion");
  if (cabecalho) return cabecalho;
  const cookie = request.headers.get("Cookie") ?? "";
  return /(?:^|;\s*)CF_Authorization=([^;]+)/.exec(cookie)?.[1] ?? null;
}

const cacheChaves = new Map();

async function chavesDaEquipe(equipe, buscar) {
  const guardado = cacheChaves.get(equipe);
  if (guardado && guardado.validoAte > Date.now()) return guardado.chaves;
  const resposta = await buscar(`https://${equipe}/cdn-cgi/access/certs`);
  if (!resposta.ok) throw new Error("Não foi possível ler as chaves do Access.");
  const { keys = [] } = await resposta.json();
  cacheChaves.set(equipe, { chaves: keys, validoAte: Date.now() + 10 * 60 * 1000 });
  return keys;
}

/**
 * Confere um token do Access. Devolve { email } se ele for válido, ou null.
 * `opcoes.chaves` permite passar as chaves direto (testes); sem isso, elas são
 * buscadas no endereço da equipe.
 */
export async function verificarToken(token, { equipe, aud, chaves, buscar = fetch, agora = Date.now() } = {}) {
  if (!token || !equipe || !aud) return null;
  const partes = token.split(".");
  if (partes.length !== 3) return null;

  let cabecalho, dados;
  try {
    cabecalho = lerJson(partes[0]);
    dados = lerJson(partes[1]);
  } catch {
    return null;
  }
  if (cabecalho.alg !== "RS256") return null;

  const lista = chaves ?? (await chavesDaEquipe(equipe, buscar).catch(() => []));
  const jwk = lista.find((k) => k.kid === cabecalho.kid);
  if (!jwk) return null;

  const chave = await crypto.subtle.importKey(
    "jwk",
    { kty: jwk.kty, n: jwk.n, e: jwk.e, alg: "RS256", ext: true },
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const assinaturaOk = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    chave,
    base64url(partes[2]),
    new TextEncoder().encode(`${partes[0]}.${partes[1]}`),
  );
  if (!assinaturaOk) return null;

  const auds = Array.isArray(dados.aud) ? dados.aud : [dados.aud];
  if (!auds.includes(aud)) return null;
  if (dados.iss !== `https://${equipe}`) return null;
  const segundos = Math.floor(agora / 1000);
  if (typeof dados.exp !== "number" || dados.exp < segundos) return null;
  if (typeof dados.nbf === "number" && dados.nbf > segundos + 60) return null;
  if (!dados.email) return null;
  return { email: String(dados.email).toLowerCase() };
}

/** Confere o pedido inteiro com a configuração do Worker. */
export function quemEsta(request, env, opcoes = {}) {
  return verificarToken(tokenDoPedido(request), { equipe: env.ACCESS_EQUIPE, aud: env.ACCESS_AUD, ...opcoes });
}
