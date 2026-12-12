import { test } from "node:test";
import assert from "node:assert/strict";
import * as f from "../src/_config/filtros.js";

test("bannersOrdenados: fixo primeiro, inativos fora", () => {
  const lista = [
    { id: "extra1" },
    { id: "fixo", fixo: true },
    { id: "desligado", ativo: false },
    { id: "extra2", ativo: true },
  ];
  assert.deepEqual(f.bannersOrdenados(lista).map((b) => b.id), ["fixo", "extra1", "extra2"]);
  assert.deepEqual(f.bannersOrdenados(), []);
});

test("dataBR não volta um dia em datas sem horário", () => {
  assert.equal(f.dataBR(new Date("2026-10-20")), "20/10/2026");
  assert.equal(f.dataBR("2026-11-05T19:30:00-03:00"), "05/11/2026");
  assert.equal(f.dataBR("texto"), "texto");
});

test("dataCurta e hora", () => {
  assert.equal(f.dataCurta("2026-11-05T19:30:00-03:00"), "5 nov 2026");
  assert.equal(f.hora("2026-11-05T19:30:00-03:00"), "19h30");
  assert.equal(f.hora("2026-11-05T19:00:00-03:00"), "19h");
  assert.equal(f.hora(new Date("2026-11-05")), "", "sem horário não mostra hora");
});

test("proximos e passados separam pela data de referência", () => {
  const item = (quando) => ({ data: { quando } });
  const itens = [item("2026-01-10T19:00:00-03:00"), item("2026-03-10T19:00:00-03:00"), item("2026-02-10T19:00:00-03:00")];
  const agora = new Date("2026-02-01T00:00:00-03:00");
  assert.deepEqual(f.proximos(itens, agora).map((i) => i.data.quando.slice(0, 7)), ["2026-02", "2026-03"]);
  assert.deepEqual(f.passados(itens, agora).map((i) => i.data.quando.slice(0, 7)), ["2026-01"]);
});

test("agruparPor ordena grupos do mais recente ao mais antigo", () => {
  const pubs = [{ data: { ano: 2019 } }, { data: { ano: 2024 } }, { data: { ano: 2019 } }];
  const grupos = f.agruparPor(pubs, "data.ano");
  assert.deepEqual(grupos.map((g) => g.chave), [2024, 2019]);
  assert.equal(grupos[1].itens.length, 2);
});

test("doMembro filtra publicações pelo slug", () => {
  const pubs = [{ data: { membros: ["ana"] } }, { data: { membros: ["ana", "joao"] } }, { data: {} }];
  assert.equal(f.doMembro(pubs, "ana").length, 2);
  assert.equal(f.doMembro(pubs, "joao").length, 1);
});

test("ordenarMembros: coordenação primeiro, depois ordem e nome; inativos fora", () => {
  const m = (nome, funcao, extra = {}) => ({ data: { nome, funcao, ...extra } });
  const r = f.ordenarMembros([m("Zé", "graduacao"), m("Bia", "pos-graduacao"), m("Ana", "graduacao"), m("Rui", "coordenacao"), m("Oculto", "docente", { ativo: false })]);
  assert.deepEqual(r.map((x) => x.data.nome), ["Rui", "Bia", "Ana", "Zé"]);
});

test("iniciais ignora títulos e preposições", () => {
  assert.equal(f.iniciais("Ricardo Bazilio Dalla Vecchia"), "RV");
  assert.equal(f.iniciais("Prof. Dr. Maria da Silva"), "MS");
  assert.equal(f.iniciais("Platão"), "P");
  assert.equal(f.iniciais(""), "");
});

test("perfilUrl usa subdomínio só quando ativado", () => {
  assert.equal(f.perfilUrl("ana", { dominio: "x.com.br" }), "/membros/ana/");
  assert.equal(f.perfilUrl("ana", { dominio: "x.com.br", subdominios_membros: true }), "https://ana.x.com.br/");
});

test("romano", () => {
  assert.deepEqual([1, 2, 3, 4, 5, 9, 10, 14].map(f.romano), ["I", "II", "III", "IV", "V", "IX", "X", "XIV"]);
});

test("rótulos de função e tipo", () => {
  assert.equal(f.funcao("coordenacao"), "Coordenação");
  assert.equal(f.tipoPublicacao("capitulo"), "Capítulo de livro");
  assert.equal(f.tipoPublicacao("desconhecido"), "Outros");
});

test("filtros de busca: urlCanonica, isoData, jsonLd, resumo", () => {
  const site = { url: "https://ex.com", dominio: "ex.com", subdominios_membros: false };
  assert.equal(f.urlCanonica("/agenda/", site), "https://ex.com/agenda/");
  assert.equal(f.urlCanonica("/membros/ana/", { ...site, subdominios_membros: true }), "https://ana.ex.com/");
  assert.equal(f.isoData(new Date("2026-11-05")), "2026-11-05");
  assert.equal(f.isoData("2027-03-10T19:30:00-03:00"), "2027-03-10T22:30:00.000Z");
  assert.equal(f.jsonLd({ a: "", b: [], c: "x</script>" }), '{"c":"x\\u003c/script\\u003e"}');
  assert.equal(f.resumo("Um [link](/x) e **negrito**."), "Um link e negrito.");
  assert.ok(f.resumo("palavra ".repeat(60)).length <= 160);
});

test("listaRedes: só as preenchidas, na ordem fixa, e sem links perigosos", () => {
  const r = f.listaRedes({ youtube: "https://youtube.com/@x", instagram: "https://instagram.com/x", facebook: "javascript:alert(1)", email: "grupo@ex.com" });
  assert.deepEqual(r.map((x) => x.chave), ["instagram", "youtube", "email"]);
  assert.equal(r.find((x) => x.chave === "email").url, "mailto:grupo@ex.com");
  assert.deepEqual(f.urlsDasRedes({ instagram: "https://instagram.com/x", email: "grupo@ex.com" }), ["https://instagram.com/x"]);
  // formato antigo (lista) continua aceito
  assert.deepEqual(f.listaRedes([{ nome: "Facebook", url: "https://facebook.com/x" }]).map((x) => x.chave), ["facebook"]);
});

test("publicações: busca sem acento, autores e DOI", () => {
  assert.equal(f.textoBusca(["Júlio César", "NIETZSCHE"]), "julio cesar nietzsche");
  assert.equal(f.linkDoi("10.5216/phi.v1"), "https://doi.org/10.5216/phi.v1");
  assert.equal(f.linkDoi(""), "");
  const membros = [{ url: "/membros/ana/", page: { fileSlug: "ana" }, data: { nome: "Ana Lima" } }];
  const pub = { data: { autores: ["Bia Souza", "Ana Lima"], membros: ["ana"] } };
  assert.deepEqual(f.autoresDa(pub, membros), [{ nome: "Bia Souza", url: "" }, { nome: "Ana Lima", url: "/membros/ana/" }]);
  assert.deepEqual(f.autoresDa({ data: { membros: ["ana"] } }, membros), [{ nome: "Ana Lima", url: "/membros/ana/" }]);
});
