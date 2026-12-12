#!/usr/bin/env node
// Importa publicações da aba "Publicações" da planilha dos membros.
//
// Uso:
//   1. Na planilha, abra a aba Publicações e baixe como CSV
//      (Arquivo > Fazer download > Valores separados por vírgula).
//   2. node scripts/importar-publicacoes.mjs caminho/do/arquivo.csv          (só mostra o que faria)
//      node scripts/importar-publicacoes.mjs caminho/do/arquivo.csv --gravar (cria os arquivos)
//
// Colunas lidas (a primeira linha é o cabeçalho; a ordem não importa):
//   title (ou titulo), ano, tipo, referencia, link, membros
//   e, se existirem: veiculo, autores, doi, acesso_aberto
// `membros` e `autores`: separados por vírgula ou ponto e vírgula.
// Cria um arquivo src/publicacoes/<ano>-<titulo>.md por linha e nunca sobrescreve um que já existe.
import { readFileSync, writeFileSync, existsSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { ROTULO_TIPO, textoBusca } from "../src/_config/filtros.js";
import { motivoTextoInseguro } from "../worker/papeis.js";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");

/** CSV simples (RFC 4180): aspas duplas, vírgulas e quebras de linha dentro de aspas */
export function lerCsv(texto) {
  const linhas = [];
  let linha = [];
  let campo = "";
  let aspas = false;
  const t = String(texto).replace(/^﻿/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ",") { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = "";
    } else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); linhas.push(linha); }
  const [cabecalho = [], ...resto] = linhas.filter((l) => l.some((v) => v.trim()));
  const chaves = cabecalho.map((c) => textoBusca(c).replace(/\s+/g, "_"));
  return resto.map((l) => Object.fromEntries(chaves.map((k, n) => [k, (l[n] ?? "").trim()])));
}

/** "Artigo", "artigo em periódico", "Capítulo de livro"... → chave do painel */
export function chaveTipo(valor = "") {
  const v = textoBusca(valor);
  if (!v) return "outro";
  if (ROTULO_TIPO[v]) return v;
  for (const [chave, rotulo] of Object.entries(ROTULO_TIPO)) {
    const r = textoBusca(rotulo);
    if (r === v || r.startsWith(v) || v.startsWith(r.split(" ")[0])) return chave;
  }
  return "outro";
}

const slug = (t) => textoBusca(t).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").split("-").slice(0, 8).join("-");
const lista = (v = "") => v.split(/[;,]/).map((s) => s.trim()).filter(Boolean);
const sim = (v = "") => /^(sim|s|x|true|1|yes)$/i.test(v.trim());
const aspas = (v) => JSON.stringify(v);

/** Uma linha da planilha → { arquivo, texto } ou { erro } */
export function publicacaoDaLinha(l, membrosValidos = null) {
  const titulo = l.title || l.titulo;
  const ano = Number.parseInt(l.ano, 10);
  if (!titulo) return { erro: "sem título" };
  if (!Number.isInteger(ano) || ano < 1900 || ano > 2100) return { erro: `ano inválido (${l.ano || "vazio"})` };
  const membros = lista(l.membros);
  const desconhecidos = membrosValidos ? membros.filter((m) => !membrosValidos.has(m)) : [];
  if (desconhecidos.length) return { erro: `membro sem perfil: ${desconhecidos.join(", ")}` };
  const link = l.link && /^https?:\/\//i.test(l.link) ? l.link : "";
  const campos = [
    "---",
    `title: ${aspas(titulo)}`,
    `ano: ${ano}`,
    `tipo: ${chaveTipo(l.tipo)}`,
    ...(l.veiculo ? [`veiculo: ${aspas(l.veiculo)}`] : []),
    ...(lista(l.autores).length ? [`autores: ${aspas(lista(l.autores))}`] : []),
    `referencia: ${aspas(l.referencia || "")}`,
    `link: ${aspas(link)}`,
    ...(l.doi ? [`doi: ${aspas(l.doi)}`] : []),
    `acesso_aberto: ${sim(l.acesso_aberto)}`,
    `membros: ${aspas(membros)}`,
    "---",
    "",
  ];
  const texto = campos.join("\n");
  const motivo = motivoTextoInseguro(texto);
  if (motivo) return { erro: motivo };
  return { arquivo: `${ano}-${slug(titulo)}.md`, texto };
}

function principal(argv) {
  const [csv] = argv.filter((a) => !a.startsWith("--"));
  const gravar = argv.includes("--gravar");
  if (!csv) {
    console.error("Uso: node scripts/importar-publicacoes.mjs arquivo.csv [--gravar]");
    process.exit(1);
  }
  const pasta = join(raiz, "src/publicacoes");
  const membros = new Set(readdirSync(join(raiz, "src/membros")).filter((f) => f.endsWith(".md")).map((f) => f.replace(/\.md$/, "")));
  const titulosExistentes = new Set(
    readdirSync(pasta).filter((f) => f.endsWith(".md")).map((f) => textoBusca(readFileSync(join(pasta, f), "utf8").match(/^title:\s*"?(.*?)"?\s*$/m)?.[1] ?? ""))
  );
  const linhas = lerCsv(readFileSync(csv, "utf8"));
  let novas = 0;
  linhas.forEach((l, n) => {
    const numero = n + 2; // linha 1 é o cabeçalho
    const r = publicacaoDaLinha(l, membros);
    if (r.erro) return console.log(`linha ${numero}: pulada, ${r.erro}`);
    if (existsSync(join(pasta, r.arquivo)) || titulosExistentes.has(textoBusca(l.title || l.titulo))) {
      return console.log(`linha ${numero}: já existe (${r.arquivo})`);
    }
    novas++;
    if (gravar) writeFileSync(join(pasta, r.arquivo), r.texto);
    console.log(`linha ${numero}: ${gravar ? "criada" : "seria criada"} src/publicacoes/${r.arquivo}`);
  });
  console.log(`\n${novas} publicação(ões) nova(s).${gravar ? "" : " Nada foi gravado: rode de novo com --gravar."}`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) principal(process.argv.slice(2));
