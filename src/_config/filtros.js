/**
 * Filtros puros usados nos templates. Ficam separados da configuração
 * do Eleventy para poderem ser testados (tests/filtros.test.js).
 */

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const FUSO = "America/Sao_Paulo";

/** Itens com ativo !== false */
export const ativos = (lista = []) => lista.filter((item) => item?.ativo !== false);

/** Banner fixo primeiro, depois os extras ativos na ordem do arquivo */
export function bannersOrdenados(lista = []) {
  const a = ativos(lista);
  return [...a.filter((b) => b.fixo), ...a.filter((b) => !b.fixo)];
}

const paraData = (valor) => (valor instanceof Date ? valor : new Date(valor));

/**
 * Datas sem horário (ex.: "2026-10-20") chegam como meia-noite UTC; exibi-las no
 * fuso de Brasília voltaria um dia. Nesses casos o dia é lido em UTC.
 */
const fusoPara = (d) =>
  d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0 ? "UTC" : FUSO;

/** 05/11/2026 */
export function dataBR(valor) {
  const d = paraData(valor);
  if (isNaN(d)) return valor ?? "";
  return d.toLocaleDateString("pt-BR", { timeZone: fusoPara(d) });
}

/** 5 nov 2026 */
export function dataCurta(valor) {
  const d = paraData(valor);
  if (isNaN(d)) return valor ?? "";
  const partes = new Intl.DateTimeFormat("pt-BR", { timeZone: fusoPara(d), day: "numeric", month: "numeric", year: "numeric" })
    .formatToParts(d)
    .reduce((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return `${Number(partes.day)} ${MESES[Number(partes.month) - 1]} ${partes.year}`;
}

/** terça-feira, 10 de março de 2027 */
export function dataPorExtenso(valor) {
  const d = paraData(valor);
  if (isNaN(d)) return valor ?? "";
  return d.toLocaleDateString("pt-BR", { timeZone: fusoPara(d), weekday: "long", day: "numeric", month: "long", year: "numeric" });
}

/** Dia no calendário de Brasília (ou o dia informado, se não há horário): 2027-03-10 */
export function diaLocal(valor) {
  const d = paraData(valor);
  if (isNaN(d)) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: fusoPara(d), year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** 19h30 */
export function hora(valor) {
  const d = paraData(valor);
  if (isNaN(d) || fusoPara(d) === "UTC") return "";
  const t = d.toLocaleTimeString("pt-BR", { timeZone: FUSO, hour: "2-digit", minute: "2-digit" });
  return t.replace(":", "h").replace(/h00$/, "h");
}

/** Data ISO (para <time datetime>) */
export const iso = (valor) => {
  const d = paraData(valor);
  return isNaN(d) ? "" : d.toISOString();
};

/** Itens da agenda a partir de `agora`, do mais próximo ao mais distante */
export function proximos(itens = [], agora = new Date()) {
  return itens
    .filter((i) => paraData(i.data?.quando ?? i.quando) >= agora)
    .sort((a, b) => paraData(a.data?.quando ?? a.quando) - paraData(b.data?.quando ?? b.quando));
}

/** Itens da agenda anteriores a `agora`, do mais recente ao mais antigo */
export function passados(itens = [], agora = new Date()) {
  return itens
    .filter((i) => paraData(i.data?.quando ?? i.quando) < agora)
    .sort((a, b) => paraData(b.data?.quando ?? b.quando) - paraData(a.data?.quando ?? a.quando));
}

/** Agrupa por uma chave: [{ chave, itens }], na ordem decrescente da chave */
export function agruparPor(itens = [], campo) {
  const grupos = new Map();
  for (const item of itens) {
    const valor = campo.split(".").reduce((o, k) => o?.[k], item) ?? "Sem data";
    if (!grupos.has(valor)) grupos.set(valor, []);
    grupos.get(valor).push(item);
  }
  return [...grupos.entries()]
    .sort(([a], [b]) => String(b).localeCompare(String(a), "pt-BR", { numeric: true }))
    .map(([chave, lista]) => ({ chave, itens: lista }));
}

/** Publicações de um membro (pelo slug no campo `membros`) */
export const doMembro = (publicacoes = [], slug) =>
  publicacoes.filter((p) => (p.data?.membros ?? []).includes(slug));

/** Ordena membros: coordenação primeiro, depois por `ordem` e nome */
const PESO_FUNCAO = { coordenacao: 0, docente: 1, pesquisador: 2, "pos-graduacao": 3, graduacao: 4, egresso: 5 };
export function ordenarMembros(membros = []) {
  return [...membros]
    .filter((m) => m.data?.ativo !== false)
    .sort(
      (a, b) =>
        (PESO_FUNCAO[a.data?.funcao] ?? 9) - (PESO_FUNCAO[b.data?.funcao] ?? 9) ||
        (a.data?.ordem ?? 99) - (b.data?.ordem ?? 99) ||
        String(a.data?.nome).localeCompare(String(b.data?.nome), "pt-BR")
    );
}

export const ROTULO_FUNCAO = {
  coordenacao: "Coordenação",
  docente: "Docente",
  pesquisador: "Pesquisador(a)",
  "pos-graduacao": "Pós-graduação",
  graduacao: "Graduação",
  egresso: "Egresso(a)",
};
export const funcao = (chave) => ROTULO_FUNCAO[chave] ?? "";

export const ROTULO_TIPO = {
  artigo: "Artigo em periódico",
  livro: "Livro",
  capitulo: "Capítulo de livro",
  organizacao: "Organização de livro ou dossiê",
  traducao: "Tradução",
  resenha: "Resenha",
  anais: "Anais",
  dissertacao: "Dissertação",
  tese: "Tese",
  outro: "Outros",
};
export const tipoPublicacao = (chave) => ROTULO_TIPO[chave] ?? ROTULO_TIPO.outro;

/** Iniciais para o avatar quando não há foto: primeira e última palavra */
export function iniciais(nome = "") {
  const palavras = String(nome)
    .replace(/^(prof\.?|dr\.?|dra\.?|profa\.?)\s+/gi, "")
    .split(/\s+/)
    .filter((p) => p && !/^(de|da|do|dos|das|e|prof\.?|dr\.?|dra\.?)$/i.test(p));
  if (!palavras.length) return "";
  const letras = palavras.length === 1 ? [palavras[0][0]] : [palavras[0][0], palavras.at(-1)[0]];
  return letras.join("").toUpperCase();
}

/**
 * Endereço público do perfil de um membro.
 * Com subdomínios ativos: https://slug.dominio/ ; senão: /membros/slug/
 */
export function perfilUrl(slug, site = {}) {
  if (site.subdominios_membros && site.dominio) return `https://${slug}.${site.dominio}/`;
  return `/membros/${slug}/`;
}

/** Algarismo romano (edições do colóquio) */
export function romano(n) {
  const tabela = [[10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]];
  let r = "";
  let x = Number(n) || 0;
  for (const [v, s] of tabela) while (x >= v) { r += s; x -= v; }
  return r;
}

/** Primeiros n itens (sem n: todos) */
export const limitar = (lista = [], n) => (n ? lista.slice(0, n) : lista);

/**
 * Nos perfis servidos por subdomínio, links internos precisam apontar
 * para o domínio principal. Sem subdomínios ativos, devolve o caminho.
 */
export function absolutoSite(caminho, site = {}) {
  if (site.subdominios_membros && site.dominio) return `https://${site.dominio}${caminho}`;
  return caminho;
}

/* ---------- Busca (Google) e IAs ---------- */

/**
 * Endereço canônico absoluto de uma página.
 * Perfis de membro usam o subdomínio quando ele estiver ativo.
 */
export function urlCanonica(caminho = "/", site = {}) {
  const membro = /^\/membros\/([^/]+)\/$/.exec(caminho);
  if (membro && site.subdominios_membros && site.dominio) return perfilUrl(membro[1], site);
  if (/^https?:\/\//.test(caminho)) return caminho;
  return `${String(site.url ?? "").replace(/\/$/, "")}${caminho}`;
}

/** Data para dados estruturados: "2026-11-05" quando não há horário, ISO completo quando há */
export function isoData(valor) {
  const d = paraData(valor);
  if (isNaN(d)) return "";
  return fusoPara(d) === "UTC" ? d.toISOString().slice(0, 10) : d.toISOString();
}

/** Remove chaves vazias ("", null, undefined, [] ) de um objeto, recursivamente */
function limpar(valor) {
  if (Array.isArray(valor)) {
    const lista = valor.map(limpar).filter((v) => v !== undefined);
    return lista.length ? lista : undefined;
  }
  if (valor && typeof valor === "object" && !(valor instanceof Date)) {
    const obj = {};
    for (const [k, v] of Object.entries(valor)) {
      const limpo = limpar(v);
      if (limpo !== undefined) obj[k] = limpo;
    }
    return Object.keys(obj).length ? obj : undefined;
  }
  if (valor === "" || valor === null || valor === undefined) return undefined;
  return valor;
}

/** JSON-LD seguro para <script type="application/ld+json"> (sem campos vazios, sem "</script>") */
export function jsonLd(obj) {
  return JSON.stringify(limpar(obj) ?? {})
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

/** Texto curto para meta description: sem HTML, espaços normalizados, até `max` caracteres */
export function resumo(texto = "", max = 160) {
  const limpo = String(texto)
    .replace(/<[^>]*>/g, " ")
    .replace(/\{[{%#][\s\S]*?[}%#]\}/g, " ") // Nunjucks
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1") // links e imagens em Markdown
    .replace(/^#+\s+.*$/gm, " ") // títulos
    .replace(/[*_`>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (limpo.length <= max) return limpo;
  const corte = limpo.slice(0, max - 1);
  return `${corte.slice(0, corte.lastIndexOf(" ") > 40 ? corte.lastIndexOf(" ") : corte.length)}…`;
}

/* ---------- Redes sociais ---------- */

/** Redes previstas no painel, na ordem em que aparecem no site */
export const REDES = [
  ["instagram", "Instagram"],
  ["youtube", "YouTube"],
  ["facebook", "Facebook"],
  ["academia", "Academia.edu"],
  ["whatsapp", "WhatsApp"],
  ["telegram", "Telegram"],
  ["email", "E-mail"],
];

/** Endereço seguro para um link: só http(s) e e-mail */
function enderecoDaRede(chave, valor) {
  const v = String(valor ?? "").trim();
  if (!v) return "";
  if (chave === "email" || /^mailto:/i.test(v)) {
    const email = v.replace(/^mailto:/i, "");
    return /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(email) ? `mailto:${email}` : "";
  }
  return /^https?:\/\/[^\s<>"]+$/i.test(v) ? v : "";
}

/**
 * Redes preenchidas em "Dados do site": [{ chave, nome, url }].
 * Aceita o formato novo (um campo por rede) e o antigo (lista de { nome, url }).
 */
export function listaRedes(redes = {}) {
  if (Array.isArray(redes)) {
    return redes
      .map((r) => {
        const achada = REDES.find(([, nome]) => nome.toLowerCase() === String(r?.nome ?? "").trim().toLowerCase());
        const chave = achada ? achada[0] : "outro";
        return { chave, nome: r?.nome ?? "", url: enderecoDaRede(chave, r?.url) };
      })
      .filter((r) => r.nome && r.url);
  }
  return REDES.map(([chave, nome]) => ({ chave, nome, url: enderecoDaRede(chave, redes?.[chave]) })).filter((r) => r.url);
}

/** Links das redes para os dados estruturados (sem e-mail) */
export const urlsDasRedes = (redes) => listaRedes(redes).filter((r) => r.chave !== "email").map((r) => r.url);

/* ---------- Publicações ---------- */

/** Texto sem acentos e em minúsculas, para a busca do navegador */
export function textoBusca(partes = []) {
  return (Array.isArray(partes) ? partes : [partes])
    .filter(Boolean)
    .join(" ")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Autores de uma publicação, na ordem do campo `autores` (por extenso).
 * Quem é membro ganha o link do perfil; membros ligados e ausentes da lista entram no fim.
 */
export function autoresDa(pub, membros = []) {
  const d = pub?.data ?? {};
  const porSlug = new Map(membros.map((m) => [m.page?.fileSlug ?? m.data?.slug, m]));
  const ligados = (d.membros ?? []).map((s) => porSlug.get(s)).filter(Boolean);
  const chave = (nome) => textoBusca(nome);
  const lista = (d.autores ?? []).filter(Boolean).map((nome) => {
    const membro = ligados.find((m) => chave(m.data?.nome) === chave(nome));
    return { nome, url: membro?.url ?? "" };
  });
  for (const m of ligados) {
    if (!lista.some((a) => chave(a.nome) === chave(m.data?.nome))) lista.push({ nome: m.data?.nome, url: m.url });
  }
  return lista;
}

/** Link do DOI (aceita "10.xxx/yyy" ou o endereço completo) */
export function linkDoi(doi = "") {
  const v = String(doi).trim();
  if (!v) return "";
  if (/^https?:\/\//i.test(v)) return v;
  return `https://doi.org/${v.replace(/^doi:\s*/i, "")}`;
}

/** Categorias presentes, na ordem do painel: [{ chave, rotulo }] */
export function tiposPresentes(pubs = []) {
  const usados = new Set(pubs.map((p) => p.data?.tipo || "outro"));
  return Object.keys(ROTULO_TIPO).filter((k) => usados.has(k)).map((k) => ({ chave: k, rotulo: ROTULO_TIPO[k] }));
}

/** Anos presentes, do mais recente ao mais antigo */
export const anosDe = (pubs = []) =>
  [...new Set(pubs.map((p) => p.data?.ano).filter(Boolean).map(String))].sort((a, b) => b.localeCompare(a));

/** Membros que têm ao menos uma publicação ligada */
export const membrosComPublicacoes = (membros = [], pubs = []) =>
  membros.filter((m) => pubs.some((p) => (p.data?.membros ?? []).includes(m.page?.fileSlug ?? m.data?.slug)));

/** Texto de busca de uma publicação: título, autores, onde saiu e referência */
export function buscaDaPublicacao(pub, membros = []) {
  const d = pub?.data ?? {};
  return textoBusca([d.title, ...autoresDa(pub, membros).map((a) => a.nome), d.veiculo, d.referencia, d.ano]);
}

/* ---------- Idiomas (docs/IDIOMAS.md) ---------- */

/**
 * Versões publicadas de uma página, uma por idioma ativo: [{ codigo, nome, url }].
 * As páginas se ligam pelo campo `chave`; o português vem primeiro.
 * Com um idioma só, devolve uma lista de um item (e nada de seletor aparece).
 */
export function versoesDe(paginas = [], chave, idiomas = {}) {
  if (!chave) return [];
  const padrao = idiomas.padrao ?? "pt-BR";
  const ativos = new Map((idiomas.lista ?? []).filter((i) => i.ativo).map((i) => [i.codigo, i]));
  const vistos = new Set();
  return paginas
    .filter((p) => p?.data?.chave === chave && p.url)
    .map((p) => {
      const codigo = p.data.lang ?? padrao;
      const idioma = ativos.get(codigo);
      if (!idioma || vistos.has(codigo)) return null;
      vistos.add(codigo);
      return { codigo, nome: idioma.nome, url: p.url };
    })
    .filter(Boolean)
    .sort((a, b) => (a.codigo === padrao ? -1 : b.codigo === padrao ? 1 : a.codigo.localeCompare(b.codigo)));
}

/** Código do Open Graph (pt_BR, en_US...) para um idioma. */
export function localeOg(codigo, idiomas = {}) {
  const i = (idiomas.lista ?? []).find((x) => x.codigo === codigo);
  return i?.og ?? String(codigo ?? "pt-BR").replace("-", "_");
}

/** Endereço da versão de uma página num idioma; se ela não estiver publicada, `reserva` (a página em português). */
export function urlNoIdioma(paginas = [], chave, codigo, idiomas = {}, reserva = "/") {
  return versoesDe(paginas, chave, idiomas).find((v) => v.codigo === codigo)?.url ?? reserva;
}

/**
 * Quem fala nas conferências de uma edição do Colóquio (sessões com `destaque: true`),
 * sem repetir nomes, no formato Person do schema.org. Vazio se não houver.
 */
export function conferencistas(programacao = []) {
  const nomes = [];
  for (const dia of programacao || []) {
    for (const s of dia?.sessoes || []) {
      const nome = String(s?.autor || "").trim();
      if (s?.destaque && nome && !nomes.includes(nome)) nomes.push(nome);
    }
  }
  return nomes.map((name) => ({ "@type": "Person", name }));
}
