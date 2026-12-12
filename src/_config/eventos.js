/**
 * Eventos: junta os eventos cadastrados (src/eventos) e as edições do Colóquio
 * numa lista só, e gera o link do Google Agenda e o feed .ics (iCalendar).
 * Funções puras, testadas em tests/eventos.test.js.
 */

export const CATEGORIAS = {
  encontro: "Encontro do grupo",
  palestra: "Palestra",
  minicurso: "Minicurso",
  coloquio: "Colóquio",
  defesa: "Defesa",
  lancamento: "Lançamento",
  outro: "Outro",
};

export const SERIES = {
  "encontros-mensais": "Encontros mensais",
  coloquio: "Colóquio Nietzsche no Cerrado",
};

/** Duração usada quando o evento não informa o fim (em horas) */
const DURACAO_PADRAO = 2;

const paraData = (v) => (v instanceof Date ? v : v ? new Date(v) : null);
const valida = (d) => d instanceof Date && !isNaN(d);

/** Datas sem horário chegam como meia-noite UTC e valem como dia inteiro */
export const diaInteiro = (d) =>
  valida(d) && d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;

/** Chave de categoria a partir do valor salvo (aceita os valores antigos da Agenda) */
export function chaveCategoria(valor) {
  const v = String(valor ?? "").trim().toLowerCase();
  if (!v || v === "encontro" || v === "encontro do grupo") return "encontro";
  if (v === "evento") return "outro";
  const achada = Object.entries(CATEGORIAS).find(([k, rotulo]) => k === v || rotulo.toLowerCase() === v);
  return achada ? achada[0] : "outro";
}

export const rotuloCategoria = (chave) => CATEGORIAS[chaveCategoria(chave)];
export const rotuloSerie = (chave) => SERIES[chave] ?? "";

/**
 * Lista única de eventos, em ordem cronológica.
 * Cada item: { id, titulo, quando, fim, diaInteiro, url, categoria, serie, local, link,
 *              inscricao, palestrante, leitura, resumo, ano, edicao }
 */
export function juntarEventos(eventos = [], edicoes = []) {
  const itens = [];
  for (const e of eventos) {
    const d = e.data ?? {};
    const quando = paraData(d.quando);
    if (!valida(quando)) continue;
    const categoria = chaveCategoria(d.categoria ?? d.tipo);
    itens.push({
      id: (e.page?.inputPath ?? e.inputPath ?? "").split("/").pop().replace(/\.md$/, "") || e.page?.fileSlug || e.fileSlug,
      titulo: d.title,
      quando,
      fim: valida(paraData(d.fim)) ? paraData(d.fim) : null,
      diaInteiro: diaInteiro(quando),
      url: e.url,
      categoria,
      serie: d.serie ?? (categoria === "encontro" ? "encontros-mensais" : ""),
      local: d.local || "On-line",
      link: d.link || "",
      inscricao: d.inscricao || "",
      palestrante: d.palestrante || "",
      leitura: d.leitura || "",
      // O corpo do .md ainda não foi gerado quando a coleção é montada: usa o campo `resumo`.
      resumo: d.resumo || "",
      edicao: false,
    });
  }
  for (const e of edicoes) {
    const d = e.data ?? {};
    const quando = paraData(d.data_inicio);
    if (!valida(quando)) continue;
    itens.push({
      id: `coloquio-${e.page?.fileSlug ?? e.fileSlug}`,
      titulo: d.title,
      quando,
      fim: valida(paraData(d.data_fim)) ? paraData(d.data_fim) : null,
      diaInteiro: diaInteiro(quando),
      url: e.url,
      categoria: "coloquio",
      serie: "coloquio",
      local: d.local || "",
      link: "",
      inscricao: "",
      palestrante: "",
      leitura: "",
      resumo: d.tema ? `Tema: ${d.tema}.` : "",
      edicao: true,
    });
  }
  for (const i of itens) i.ano = String(Number(new Intl.DateTimeFormat("en", { timeZone: i.diaInteiro ? "UTC" : "America/Sao_Paulo", year: "numeric" }).format(i.quando)));
  return itens.sort((a, b) => a.quando - b.quando);
}

/** Fim do evento: o informado, o mesmo dia (dia inteiro) ou início + 2 h */
export function fimDoEvento(item) {
  if (item.fim && item.fim >= item.quando) return item.fim;
  if (item.diaInteiro) return item.quando;
  return new Date(item.quando.getTime() + DURACAO_PADRAO * 3600 * 1000);
}

const doisDigitos = (n) => String(n).padStart(2, "0");
const dataIcs = (d) => `${d.getUTCFullYear()}${doisDigitos(d.getUTCMonth() + 1)}${doisDigitos(d.getUTCDate())}`;
const instanteIcs = (d) => `${dataIcs(d)}T${doisDigitos(d.getUTCHours())}${doisDigitos(d.getUTCMinutes())}${doisDigitos(d.getUTCSeconds())}Z`;
const diaSeguinte = (d) => new Date(d.getTime() + 24 * 3600 * 1000);

const absoluto = (caminho, site = {}) =>
  /^https?:\/\//.test(caminho ?? "") ? caminho : `${String(site.url ?? "").replace(/\/$/, "")}${caminho ?? "/"}`;

const descricaoDo = (item, site) =>
  [item.palestrante && `Com ${item.palestrante}.`, item.leitura && `Leitura: ${item.leitura}.`, item.resumo, absoluto(item.url, site)]
    .filter(Boolean)
    .join("\n\n");

const localDo = (item) => (item.link && /^on-?line$/i.test(item.local) ? item.link : [item.local, item.link].filter(Boolean).join(" · "));

/** Link que abre o Google Agenda com o evento preenchido */
export function linkGoogleAgenda(item, site = {}) {
  const fim = fimDoEvento(item);
  const datas = item.diaInteiro
    ? `${dataIcs(item.quando)}/${dataIcs(diaSeguinte(fim))}`
    : `${instanteIcs(item.quando)}/${instanteIcs(fim)}`;
  const p = new URLSearchParams({
    action: "TEMPLATE",
    text: item.titulo ?? "",
    dates: datas,
    details: descricaoDo(item, site),
    location: localDo(item),
  });
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/* ---------- iCalendar (RFC 5545) ---------- */

export const escaparIcs = (texto = "") =>
  String(texto).replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Quebra linhas com mais de 75 bytes, sem partir caracteres acentuados */
export function dobrarLinha(linha) {
  const partes = [];
  let atual = "";
  let bytes = 0;
  for (const ch of linha) {
    const tam = Buffer.byteLength(ch, "utf8");
    const limite = partes.length ? 74 : 75; // as continuações começam com um espaço
    if (bytes + tam > limite) {
      partes.push(atual);
      atual = "";
      bytes = 0;
    }
    atual += ch;
    bytes += tam;
  }
  partes.push(atual);
  return partes.join("\r\n ");
}

/** Feed .ics com todos os eventos (assinável no Google Agenda, Apple Calendário e Outlook) */
export function gerarIcs(itens = [], site = {}, agora = new Date()) {
  const dominio = site.dominio || "nietzschenocerrado.com";
  const linhas = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    `PRODID:-//${escaparIcs(site.nome || "Nietzsche no Cerrado")}//Eventos//PT-BR`,
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escaparIcs(site.nome || "Nietzsche no Cerrado")}`,
    `X-WR-CALDESC:${escaparIcs(`Eventos do grupo de estudos ${site.nome || ""}`.trim())}`,
    "X-WR-TIMEZONE:America/Sao_Paulo",
    "REFRESH-INTERVAL;VALUE=DURATION:PT12H",
    "X-PUBLISHED-TTL:PT12H",
  ];
  for (const item of itens) {
    const fim = fimDoEvento(item);
    linhas.push(
      "BEGIN:VEVENT",
      `UID:${item.id}@${dominio}`,
      `DTSTAMP:${instanteIcs(agora)}`,
      item.diaInteiro ? `DTSTART;VALUE=DATE:${dataIcs(item.quando)}` : `DTSTART:${instanteIcs(item.quando)}`,
      item.diaInteiro ? `DTEND;VALUE=DATE:${dataIcs(diaSeguinte(fim))}` : `DTEND:${instanteIcs(fim)}`,
      `SUMMARY:${escaparIcs(item.titulo)}`,
      `DESCRIPTION:${escaparIcs(descricaoDo(item, site))}`,
      ...(localDo(item) ? [`LOCATION:${escaparIcs(localDo(item))}`] : []),
      `URL:${absoluto(item.url, site)}`,
      `CATEGORIES:${escaparIcs(rotuloCategoria(item.categoria))}`,
      "END:VEVENT"
    );
  }
  linhas.push("END:VCALENDAR");
  return linhas.map(dobrarLinha).join("\r\n") + "\r\n";
}

/** Item da lista única que corresponde a uma página de evento */
export const eventoPorUrl = (itens = [], url) => itens.find((i) => i.url === url);

/** Valores distintos de um campo, para montar os filtros (ordem decrescente para ano) */
export function opcoesDe(itens = [], campo) {
  const vistos = [...new Set(itens.map((i) => i[campo]).filter(Boolean))];
  return campo === "ano" ? vistos.sort((a, b) => b.localeCompare(a)) : vistos;
}
