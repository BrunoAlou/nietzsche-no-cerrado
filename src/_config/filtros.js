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
  artigo: "Artigo",
  livro: "Livro",
  capitulo: "Capítulo de livro",
  anais: "Anais",
  traducao: "Tradução",
  dissertacao: "Dissertação",
  tese: "Tese",
  outro: "Outro",
};
export const tipoPublicacao = (chave) => ROTULO_TIPO[chave] ?? "Outro";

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
