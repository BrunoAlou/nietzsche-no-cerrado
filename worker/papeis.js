/**
 * Níveis de permissão do painel /admin.
 *
 * Quem passa pelo Cloudflare Access recebe um papel pelo e-mail:
 *   - administrador: e-mail em PAINEL_ADMINS. Edita tudo.
 *   - editor: e-mail em PAINEL_EDITORES. Edita tudo, menos "Páginas e configurações".
 *   - membro: e-mail que aparece no campo "E-mail" de um perfil em src/membros/.
 *     Edita só o próprio perfil (e envia a própria foto).
 * Quem não tem papel não usa o painel, mesmo que o Access deixe entrar.
 *
 * PAINEL_ADMINS e PAINEL_EDITORES são segredos do Worker, com os e-mails separados por vírgula.
 * Sem PAINEL_ADMINS, ninguém tem papel: o painel avisa que falta configurar.
 *
 * O config.yml de cada papel é montado aqui (configDoPapel) e cada gravação é conferida
 * antes de ir ao GitHub (conferirGravacao, em github.js). O que vale é a conferência:
 * o config só esconde do menu o que a pessoa não pode mexer.
 */
import { quemEsta } from "./acesso.js";

export const PASTAS_EDITOR = ["src/novidades", "src/eventos", "src/membros", "src/publicacoes", "src/coloquio/edicoes"];
export const MIDIAS_EDITOR = ["src/assets/img/uploads", "src/assets/img/membros", "src/assets/img/coloquios"];
export const PASTA_MEMBROS = "src/membros";
export const MIDIA_MEMBRO = "src/assets/img/membros";

const NOME_MD = /^[a-z0-9][a-z0-9._-]*\.md$/i;
const NOME_MIDIA = /^[a-z0-9][a-z0-9._-]*\.(jpe?g|png|webp|gif|avif|pdf)$/i;

function lista(texto) {
  return String(texto ?? "")
    .split(/[\s,;]+/)
    .map((x) => x.trim().toLowerCase())
    .filter(Boolean);
}

/** Papel que vem só dos segredos: "admin", "editor" ou null. */
export function papelPeloEmail(email, env) {
  const e = String(email ?? "").toLowerCase();
  if (!e || !env.PAINEL_ADMINS) return null;
  if (lista(env.PAINEL_ADMINS).includes(e)) return "admin";
  if (lista(env.PAINEL_EDITORES).includes(e)) return "editor";
  return null;
}

/** Valor simples de um campo do início (front matter) de um .md, sem aspas; null se não houver. */
export function campoDoPerfil(texto, nome) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(texto ?? ""));
  if (!m) return null;
  const linha = new RegExp(`^${nome}:[ \\t]*(.*)$`, "m").exec(m[1]);
  if (!linha) return null;
  return linha[1].trim().replace(/^["']|["']$/g, "").trim();
}

/** E-mail do campo "email" de um perfil. */
export function emailDoPerfil(texto) {
  const valor = (campoDoPerfil(texto, "email") ?? "").toLowerCase();
  return valor.includes("@") ? valor : null;
}

/** Campos do perfil que só a coordenação muda: o membro vê, mas não altera. */
export const CAMPOS_DA_COORDENACAO = ["email", "funcao", "ordem", "ativo"];

/** O membro mudou algum campo da coordenação? Devolve o nome do campo, ou null. */
export function campoDaCoordenacaoMudou(antes, depois) {
  return CAMPOS_DA_COORDENACAO.find((c) => (campoDoPerfil(antes, c) ?? "") !== (campoDoPerfil(depois, c) ?? "")) ?? null;
}

/**
 * Papel completo: { papel: "admin" | "editor" } ou { papel: "membro", slugs: [...] } ou null.
 * `perfis()` devolve [{ slug, texto }] dos arquivos de src/membros (ver perfisDoGithub).
 */
export async function papelDe(email, env, perfis) {
  const papel = papelPeloEmail(email, env);
  if (papel) return { papel };
  if (!env.PAINEL_ADMINS || !email) return null;
  const e = String(email).toLowerCase();
  const slugs = (await perfis())
    .filter((p) => emailDoPerfil(p.texto) === e)
    .map((p) => p.slug)
    .filter((s) => NOME_MD.test(`${s}.md`));
  return slugs.length ? { papel: "membro", slugs } : null;
}

// --------------------------------------------------- Perfis vindos do GitHub
const cacheBlobs = new Map();
let cacheLista = null;

/**
 * Lê os perfis de src/membros direto do GitHub (ramo main), com a chave do Worker.
 * A lista fica guardada por 60 s; o texto de cada arquivo, pelo sha (não muda).
 */
export async function perfisDoGithub(env, buscar = fetch, agora = Date.now()) {
  if (cacheLista && cacheLista.validoAte > agora) return cacheLista.perfis;
  const repo = env.PAINEL_REPO ?? "BrunoAlou/nietzsche-no-cerrado";
  const cab = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "nietzsche-no-cerrado-painel",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  const arvore = await buscar(`https://api.github.com/repos/${repo}/git/trees/main:${encodeURIComponent(PASTA_MEMBROS)}`, { headers: cab });
  if (!arvore.ok) throw new Error("Não foi possível ler os perfis.");
  const { tree = [] } = await arvore.json();
  const perfis = [];
  for (const item of tree) {
    if (item.type !== "blob" || !NOME_MD.test(item.path)) continue;
    let texto = cacheBlobs.get(item.sha);
    if (texto === undefined) {
      const r = await buscar(`https://api.github.com/repos/${repo}/git/blobs/${item.sha}`, {
        headers: { ...cab, Accept: "application/vnd.github.raw" },
      });
      if (!r.ok) throw new Error("Não foi possível ler um perfil.");
      texto = await r.text();
      cacheBlobs.set(item.sha, texto);
    }
    perfis.push({ slug: item.path.slice(0, -3), texto });
  }
  cacheLista = { perfis, validoAte: agora + 60 * 1000 };
  return perfis;
}

/** Para os testes: esquece o que foi guardado. */
export function limparCache() {
  cacheBlobs.clear();
  cacheLista = null;
}

// ------------------------------------------------------ O que cada um grava
function separar(caminho) {
  const c = String(caminho ?? "");
  if (!c || c.includes("..") || c.includes("//") || c.includes("\\") || c.startsWith("/")) return null;
  const i = c.lastIndexOf("/");
  return i === -1 ? null : { pasta: c.slice(0, i), nome: c.slice(i + 1) };
}

/**
 * Um arquivo alterado (como vem da comparação do GitHub: filename, status, previous_filename)
 * pode ser gravado por este papel?
 */
export function arquivoPermitido(acesso, arquivo) {
  if (!acesso) return false;
  if (acesso.papel === "admin") return true;
  const caminhos = [arquivo.filename, arquivo.previous_filename].filter(Boolean);
  if (!caminhos.length) return false;

  if (acesso.papel === "editor") {
    if (!["added", "modified", "removed", "renamed"].includes(arquivo.status)) return false;
    return caminhos.every((c) => {
      const p = separar(c);
      if (!p) return false;
      if (PASTAS_EDITOR.includes(p.pasta)) return NOME_MD.test(p.nome);
      if (MIDIAS_EDITOR.includes(p.pasta)) return NOME_MIDIA.test(p.nome);
      return false;
    });
  }

  if (acesso.papel === "membro") {
    if (caminhos.length !== 1) return false;
    const p = separar(arquivo.filename);
    if (!p) return false;
    // O próprio perfil: só alterar, nunca criar, apagar ou renomear.
    if (p.pasta === PASTA_MEMBROS) {
      return arquivo.status === "modified" && acesso.slugs.some((s) => p.nome === `${s}.md`);
    }
    // A própria foto: só enviar arquivo novo, sem trocar o de outra pessoa.
    if (p.pasta === MIDIA_MEMBRO) return arquivo.status === "added" && NOME_MIDIA.test(p.nome);
    return false;
  }
  return false;
}

/** Arquivo .md que vai ser gravado por quem não é administrador. */
export function precisaConferirTexto(arquivo) {
  return arquivo.status !== "removed" && /\.md$/i.test(arquivo.filename);
}

const CHAVES_PROIBIDAS = /^["']?(permalink|layout|templateengineoverride|pagination|dynamicpermalink|eleventy[\w-]*)["']?\s*:/i;

/**
 * O texto de um .md gravado por editor ou membro é seguro para o site?
 * O Eleventy processa os .md com Nunjucks, então "{{", "{%" e "{#" rodariam código na
 * publicação; HTML solto e links "javascript:" poderiam pôr script nas páginas do site.
 * Devolve o motivo da recusa, ou null se estiver tudo certo.
 */
export function motivoTextoInseguro(texto) {
  const t = String(texto ?? "");
  if (!/^---\r?\n/.test(t)) return "o arquivo precisa começar com os dados do formulário";
  if (/\{[{%#]/.test(t)) return "chaves duplas ou {% %} não são aceitas no texto";
  if (/<[a-z!/?]/i.test(t)) return "o texto não aceita HTML (use a formatação do editor)";
  if (/\\[xuUN0-9]/.test(t)) return "códigos com barra invertida (\\x, \\u) não são aceitos";
  // O navegador ignora espaços e tabs dentro de um link, então "java\tscript:" também vale.
  const semEspacos = t.replace(/[\s\u0000-\u001f\\]/g, "");
  if (/(javascript|vbscript):/i.test(semEspacos) || /data:[a-z]+\/[\w.+-]+[;,]/i.test(semEspacos)) {
    return "links javascript:, vbscript: e data: não são aceitos";
  }
  const fim = t.slice(3).search(/\r?\n---(\r?\n|$)/);
  const frente = fim === -1 ? t : t.slice(0, fim + 3);
  for (const linha of frente.split(/\r?\n/).slice(1)) {
    if (CHAVES_PROIBIDAS.test(linha) || /^\s*<</.test(linha) || /^\s*!/.test(linha)) {
      return `o campo "${linha.split(":")[0].trim()}" não pode ser alterado pelo painel`;
    }
  }
  return null;
}

// ------------------------------------------------------- config.yml por papel
/** Divide o config.yml em: antes de "collections:", cada coleção e o que vem depois. */
export function blocosDoConfig(texto) {
  const linhas = String(texto).split("\n");
  const inicio = linhas.findIndex((l) => l === "collections:");
  if (inicio === -1) throw new Error("config.yml sem collections");
  let fim = linhas.length;
  for (let i = inicio + 1; i < linhas.length; i++) {
    if (linhas[i] && !linhas[i].startsWith(" ") && !linhas[i].startsWith("#")) {
      fim = i;
      break;
    }
  }
  const blocos = [];
  let atual = null;
  let comentarios = [];
  for (const linha of linhas.slice(inicio + 1, fim)) {
    const m = /^  - name: (\S+)\s*$/.exec(linha);
    if (m) {
      atual = { nome: m[1], linhas: [...comentarios, linha] };
      comentarios = [];
      blocos.push(atual);
    } else if (/^  #/.test(linha) || (!linha.trim() && !atual)) {
      comentarios.push(linha);
    } else if (atual) {
      atual.linhas.push(...comentarios, linha);
      comentarios = [];
    }
  }
  return { antes: linhas.slice(0, inicio + 1), blocos, depois: linhas.slice(fim) };
}

/** Os campos de uma coleção (as linhas abaixo de "    fields:"). */
function camposDe(bloco) {
  const i = bloco.linhas.findIndex((l) => l === "    fields:");
  if (i === -1) throw new Error(`coleção ${bloco.nome} sem fields`);
  const campos = [];
  for (const linha of bloco.linhas.slice(i + 1)) {
    if (linha.trim() && !linha.startsWith("      ")) break;
    campos.push(linha);
  }
  return campos;
}

/** config.yml que o painel recebe, conforme o papel. */
export function configDoPapel(texto, acesso) {
  if (!acesso) throw new Error("sem papel");
  if (acesso.papel === "admin") return texto;
  const { antes, blocos, depois } = blocosDoConfig(texto);

  if (acesso.papel === "editor") {
    const ficam = blocos.filter((b) => b.nome !== "configuracoes").flatMap((b) => b.linhas);
    return [...antes, ...ficam, ...depois].join("\n");
  }

  if (acesso.papel === "membro") {
    const membros = blocos.find((b) => b.nome === "membros");
    if (!membros) throw new Error("config.yml sem a coleção membros");
    // O e-mail liga a pessoa ao perfil; função, ordem e exibição são da coordenação.
    // Esses campos ficam escondidos (o valor é mantido) e o Worker recusa mudança neles.
    const campos = [];
    let pulando = false;
    for (const l of camposDe(membros)) {
      const item = /^      - (?:\{ )?name: (\w+)/.exec(l);
      if (item) {
        pulando = CAMPOS_DA_COORDENACAO.includes(item[1]);
        if (pulando) campos.push(`          - { name: ${item[1]}, widget: hidden }`);
      }
      if (!pulando) campos.push(l ? `    ${l}` : l);
    }
    const arquivos = acesso.slugs.flatMap((slug, i) => [
      `      - name: ${i === 0 ? "perfil" : `perfil-${i + 1}`}`,
      `        label: ${acesso.slugs.length === 1 ? "Meu perfil" : `Perfil ${slug}`}`,
      `        file: ${PASTA_MEMBROS}/${slug}.md`,
      `        media_folder: /${MIDIA_MEMBRO}`,
      `        public_folder: /assets/img/membros`,
      `        fields:`,
      ...campos,
    ]);
    return [
      ...antes,
      "  # Quem entra como membro vê só o próprio perfil (worker/papeis.js).",
      "  - name: meu-perfil",
      "    label: Meu perfil",
      "    files:",
      ...arquivos,
      ...depois,
    ].join("\n");
  }
  throw new Error("papel desconhecido");
}

// ------------------------------------------------------------ Pedido inteiro

/**
 * Quem fez o pedido e qual o papel: { pessoa, acesso }.
 * `opcoes.perfis` troca a leitura dos perfis no GitHub (testes).
 */
export async function acessoDoPedido(request, env, opcoes = {}) {
  const pessoa = await quemEsta(request, env, opcoes);
  if (!pessoa) return { pessoa: null, acesso: null };
  const perfis = opcoes.perfis ?? (() => perfisDoGithub(env, opcoes.buscar ?? fetch));
  const acesso = await papelDe(pessoa.email, env, perfis).catch(() => null);
  return { pessoa, acesso };
}

/** Mensagem para quem entrou pelo Access mas não tem papel no painel. */
export function semPapel(env) {
  return env.PAINEL_ADMINS
    ? "Seu e-mail ainda não tem permissão no painel. Peça ao administrador do site."
    : "Os níveis de permissão do painel ainda não foram configurados (falta o segredo PAINEL_ADMINS).";
}
