#!/usr/bin/env node
/**
 * Confere os links internos do site gerado (_site/): todo href e src que aponta para
 * o próprio site precisa levar a um arquivo que existe, e toda âncora (#id), a um id
 * que existe na página. Rode depois do build:
 *
 *   npm run build && npm run links
 *   npm run links -- --externos   (também testa os links para outros sites; mais lento)
 *
 * Sai com código 1 se achar link quebrado (útil antes de publicar).
 */
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

export function paginasHtml(pasta, lista = []) {
  for (const nome of readdirSync(pasta)) {
    const p = join(pasta, nome);
    if (statSync(p).isDirectory()) {
      if (nome !== "admin") paginasHtml(p, lista);
    } else if (nome.endsWith(".html")) lista.push(p);
  }
  return lista;
}

/** Links de uma página: [{ alvo, tipo }] (href e src, sem mailto:, tel:, webcal: e javascript:). */
export function linksDe(html) {
  const links = [];
  for (const m of html.matchAll(/\s(href|src)="([^"]*)"/g)) {
    const alvo = m[2].replace(/&amp;/g, "&").trim();
    if (!alvo || /^(mailto|tel|webcal|javascript|data):/i.test(alvo)) continue;
    links.push({ atributo: m[1], alvo });
  }
  return links;
}

export const idsDe = (html) => new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));

/** Arquivo do _site para um caminho interno ("/eventos/" -> eventos/index.html). */
export function arquivoDe(raiz, caminho) {
  let c = decodeURI(caminho.split(/[?#]/)[0]);
  if (c.endsWith("/")) c += "index.html";
  const candidatos = [join(raiz, c), join(raiz, c, "index.html")];
  return candidatos.find((p) => existsSync(p) && statSync(p).isFile()) ?? null;
}

/** Links internos quebrados do site em `raiz`: [{ pagina, alvo, motivo }]. */
export function conferirInternos(raiz, dominio = "") {
  const problemas = [];
  const cacheIds = new Map();
  const ids = (arquivo) => {
    if (!cacheIds.has(arquivo)) cacheIds.set(arquivo, idsDe(readFileSync(arquivo, "utf8")));
    return cacheIds.get(arquivo);
  };
  for (const pagina of paginasHtml(raiz)) {
    const html = readFileSync(pagina, "utf8");
    const urlPagina = "/" + relative(raiz, pagina).replace(/index\.html$/, "");
    for (const { alvo } of linksDe(html)) {
      let caminho = alvo;
      const absoluto = /^https?:\/\//i.test(alvo);
      if (absoluto) {
        const u = new URL(alvo);
        if (!dominio || u.hostname !== dominio) continue;
        caminho = u.pathname + u.hash;
      }
      if (caminho.startsWith("//")) continue;
      if (caminho.startsWith("#")) caminho = urlPagina + caminho;
      else if (!caminho.startsWith("/")) caminho = new URL(caminho, `https://x${urlPagina}`).pathname;
      const arquivo = arquivoDe(raiz, caminho);
      const nomePagina = relative(raiz, pagina);
      if (!arquivo) {
        problemas.push({ pagina: nomePagina, alvo, motivo: "página ou arquivo não existe" });
        continue;
      }
      const ancora = caminho.split("#")[1];
      if (ancora && arquivo.endsWith(".html") && !ids(arquivo).has(decodeURIComponent(ancora))) {
        problemas.push({ pagina: nomePagina, alvo, motivo: `âncora #${ancora} não existe` });
      }
    }
  }
  return problemas;
}

async function conferirExternos(raiz, dominio) {
  const alvos = new Map();
  for (const pagina of paginasHtml(raiz)) {
    for (const { alvo } of linksDe(readFileSync(pagina, "utf8"))) {
      if (!/^https?:\/\//i.test(alvo) || new URL(alvo).hostname === dominio) continue;
      if (!alvos.has(alvo)) alvos.set(alvo, relative(raiz, pagina));
    }
  }
  const problemas = [];
  for (const [alvo, pagina] of alvos) {
    try {
      let r = await fetch(alvo, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(15000) });
      if (r.status === 405 || r.status === 403) r = await fetch(alvo, { redirect: "follow", signal: AbortSignal.timeout(15000) });
      if (r.status >= 400) problemas.push({ pagina, alvo, motivo: `responde ${r.status}` });
    } catch (e) {
      problemas.push({ pagina, alvo, motivo: `não respondeu (${e.name})` });
    }
  }
  return problemas;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const raiz = "_site";
  if (!existsSync(raiz)) {
    console.error("Rode o build antes: npm run build");
    process.exit(2);
  }
  const { dominio } = JSON.parse(readFileSync("src/_data/site.json", "utf8"));
  const problemas = conferirInternos(raiz, dominio);
  if (process.argv.includes("--externos")) problemas.push(...(await conferirExternos(raiz, dominio)));
  for (const p of problemas) console.log(`${p.pagina}: ${p.alvo} (${p.motivo})`);
  console.log(problemas.length ? `\n${problemas.length} link(s) com problema.` : "Nenhum link quebrado.");
  process.exit(problemas.length ? 1 : 0);
}
