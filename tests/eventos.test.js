import { test } from "node:test";
import assert from "node:assert/strict";
import * as ev from "../src/_config/eventos.js";

const site = { nome: "Nietzsche no Cerrado", url: "https://ex.com", dominio: "ex.com" };

const evento = (arquivo, data) => ({ url: `/eventos/${arquivo}/`, page: { inputPath: `./src/eventos/${arquivo}.md` }, data });
const edicao = (slug, data) => ({ url: `/coloquio/${slug}/`, page: { fileSlug: slug }, data });

test("chaveCategoria aceita os valores da antiga Agenda", () => {
  assert.equal(ev.chaveCategoria("Palestra"), "palestra");
  assert.equal(ev.chaveCategoria("Evento"), "outro");
  assert.equal(ev.chaveCategoria(undefined), "encontro");
  assert.equal(ev.rotuloCategoria("lancamento"), "Lançamento");
});

test("juntarEventos: eventos e edições do Colóquio numa lista só, em ordem", () => {
  const lista = ev.juntarEventos(
    [
      evento("2027-03-10-encontro", { title: "Encontro de março", quando: new Date("2027-03-10T22:00:00Z") }),
      evento("sem-data", { title: "Sem data" }),
    ],
    [edicao("v-2026", { title: "V Colóquio", data_inicio: new Date("2026-11-25"), data_fim: new Date("2026-11-27"), tema: "Zaratustra" })]
  );
  assert.deepEqual(lista.map((i) => i.id), ["coloquio-v-2026", "2027-03-10-encontro"]);
  const [col, enc] = lista;
  assert.equal(col.categoria, "coloquio");
  assert.equal(col.serie, "coloquio");
  assert.equal(col.diaInteiro, true);
  assert.equal(col.resumo, "Tema: Zaratustra.");
  assert.equal(enc.serie, "encontros-mensais");
  assert.equal(enc.local, "On-line");
  assert.equal(enc.ano, "2027");
});

test("fimDoEvento: sem fim, duas horas depois do início", () => {
  const i = { quando: new Date("2027-03-10T22:00:00Z"), diaInteiro: false };
  assert.equal(ev.fimDoEvento(i).toISOString(), "2027-03-11T00:00:00.000Z");
});

test("linkGoogleAgenda preenche título, datas e local", () => {
  const [i] = ev.juntarEventos([evento("x", { title: "Palestra", quando: new Date("2027-03-10T22:00:00Z"), local: "Sala 5" })]);
  const u = new URL(ev.linkGoogleAgenda(i, site));
  assert.equal(u.hostname, "calendar.google.com");
  assert.equal(u.searchParams.get("dates"), "20270310T220000Z/20270311T000000Z");
  assert.equal(u.searchParams.get("location"), "Sala 5");
  assert.match(u.searchParams.get("details"), /https:\/\/ex\.com\/eventos\/x\//);
});

test("escaparIcs e dobrarLinha seguem o formato iCalendar", () => {
  assert.equal(ev.escaparIcs("a; b, c\\d\ne"), "a\\; b\\, c\\\\d\\ne");
  const longa = "DESCRIPTION:" + "é".repeat(60);
  const partes = ev.dobrarLinha(longa).split("\r\n");
  assert.ok(partes.length > 1);
  for (const p of partes) assert.ok(Buffer.byteLength(p, "utf8") <= 75);
  assert.equal(partes.map((p, n) => (n ? p.slice(1) : p)).join(""), longa);
});

test("gerarIcs: calendário válido com evento e dia inteiro", () => {
  const itens = ev.juntarEventos(
    [evento("2027-03-10-encontro", { title: "Encontro, março", quando: new Date("2027-03-10T22:00:00Z") })],
    [edicao("v-2026", { title: "V Colóquio", data_inicio: new Date("2026-11-25"), data_fim: new Date("2026-11-27") })]
  );
  const ics = ev.gerarIcs(itens, site, new Date("2026-12-01T12:00:00Z"));
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\nVERSION:2.0\r\n"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
  assert.ok(!/[^\r]\n/.test(ics), "toda quebra de linha é CRLF");
  assert.match(ics, /UID:2027-03-10-encontro@ex\.com/);
  assert.match(ics, /DTSTART:20270310T220000Z/);
  assert.match(ics, /SUMMARY:Encontro\\, março/);
  assert.match(ics, /DTSTART;VALUE=DATE:20261125\r\nDTEND;VALUE=DATE:20261128/);
  assert.equal(ics.match(/BEGIN:VEVENT/g).length, 2);
});

test("opcoesDe: anos do mais recente ao mais antigo, sem repetir", () => {
  assert.deepEqual(ev.opcoesDe([{ ano: "2019" }, { ano: "2027" }, { ano: "2019" }], "ano"), ["2027", "2019"]);
});
