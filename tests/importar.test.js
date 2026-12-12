import { test } from "node:test";
import assert from "node:assert/strict";
import { lerCsv, chaveTipo, publicacaoDaLinha } from "../scripts/importar-publicacoes.mjs";

test("lerCsv: cabeçalho, aspas, vírgulas e quebras dentro de aspas", () => {
  const csv = 'Título,Ano,Tipo,Referência,Link,Membros\r\n"Um, dois",2024,Artigo,"Linha 1\nLinha 2",https://ex.com,"ana, bia"\r\n,,,,,\r\n';
  const [l, ...resto] = lerCsv(csv);
  assert.equal(resto.length, 0);
  assert.equal(l.titulo, "Um, dois");
  assert.equal(l.referencia, "Linha 1\nLinha 2");
  assert.equal(l.membros, "ana, bia");
});

test("chaveTipo entende rótulos da planilha", () => {
  assert.equal(chaveTipo("Artigo"), "artigo");
  assert.equal(chaveTipo("capítulo de livro"), "capitulo");
  assert.equal(chaveTipo("Tradução"), "traducao");
  assert.equal(chaveTipo("qualquer coisa"), "outro");
  assert.equal(chaveTipo(""), "outro");
});

test("publicacaoDaLinha gera um arquivo aceito pelo painel", () => {
  const r = publicacaoDaLinha({ title: "Sobre a verdade", ano: "2024", tipo: "Livro", link: "https://ex.com", membros: "ana", acesso_aberto: "sim" }, new Set(["ana"]));
  assert.equal(r.arquivo, "2024-sobre-a-verdade.md");
  assert.match(r.texto, /^---\ntitle: "Sobre a verdade"\nano: 2024\ntipo: livro\n/);
  assert.match(r.texto, /acesso_aberto: true/);
  assert.match(r.texto, /membros: \["ana"\]/);
});

test("publicacaoDaLinha recusa linhas ruins", () => {
  assert.match(publicacaoDaLinha({ title: "X", ano: "abc" }).erro, /ano/);
  assert.match(publicacaoDaLinha({ ano: "2020" }).erro, /título/);
  assert.match(publicacaoDaLinha({ title: "X", ano: "2020", membros: "zé" }, new Set(["ana"])).erro, /membro/);
  assert.ok(publicacaoDaLinha({ title: "<script>", ano: "2020" }).erro);
  assert.equal(publicacaoDaLinha({ title: "X", ano: "2020", link: "javascript:alert(1)" }).texto.includes("javascript"), false);
});
