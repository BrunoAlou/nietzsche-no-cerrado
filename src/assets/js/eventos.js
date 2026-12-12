// Eventos (página /eventos/ e home).
// 1. O site é estático: a separação entre próximos e anteriores é feita na publicação.
//    Entre uma publicação e outra, este script esconde dos "próximos" o que já passou.
// 2. Na página de Eventos: filtros por ano, categoria e série, e o calendário mensal.
(() => {
  const agora = Date.now();

  // ---------------------------------------------- Esconde o que já passou
  document.querySelectorAll("[data-eventos-futuros] [data-quando]").forEach((item) => {
    if (new Date(item.dataset.quando).getTime() < agora) item.dataset.passou = "";
  });

  const atualizarSecoes = () => {
    document.querySelectorAll("[data-eventos-secao]").forEach((secao) => {
      const itens = [...secao.querySelectorAll("[data-quando]")];
      itens.forEach((i) => (i.hidden = "passou" in i.dataset || "filtrado" in i.dataset));
      const algum = itens.some((i) => !i.hidden);
      secao.querySelectorAll("[data-eventos-futuros], [data-eventos-passados]").forEach((l) => (l.hidden = !algum));
      const vazio = secao.querySelector("[data-eventos-vazio]");
      if (vazio) vazio.hidden = algum;
    });
  };
  atualizarSecoes();

  const pagina = document.querySelector("[data-eventos]");
  const painel = pagina?.querySelector("[data-filtros]");
  if (!pagina || !painel) return;
  painel.hidden = false;

  // ---------------------------------------------- Filtros
  const campos = [...painel.querySelectorAll("[data-filtro]")];
  const resultado = pagina.querySelector("[data-filtros-resultado]");
  const todos = [...pagina.querySelectorAll("[data-vista-lista] [data-quando]")];

  const params = new URLSearchParams(location.search);
  campos.forEach((c) => {
    const v = params.get(c.dataset.filtro);
    if (v && [...c.options].some((o) => o.value === v)) c.value = v;
  });

  const filtrar = () => {
    const ativos = campos.filter((c) => c.value);
    todos.forEach((item) => {
      const ok = ativos.every((c) => item.dataset[c.dataset.filtro] === c.value);
      if (ok) delete item.dataset.filtrado;
      else item.dataset.filtrado = "";
    });
    atualizarSecoes();
    const visiveis = todos.filter((i) => !i.hidden).length;
    resultado.textContent = ativos.length ? `${visiveis} ${visiveis === 1 ? "evento" : "eventos"} com esses filtros.` : "";
    const q = new URLSearchParams();
    ativos.forEach((c) => q.set(c.dataset.filtro, c.value));
    history.replaceState(null, "", q.toString() ? `?${q}` : location.pathname);
    if (!calendario.hidden) {
      irParaEventos();
      desenhar();
    }
  };
  campos.forEach((c) => c.addEventListener("change", filtrar));

  // ---------------------------------------------- Calendário mensal
  const lista = pagina.querySelector("[data-vista-lista]");
  const calendario = pagina.querySelector("[data-vista-calendario]");
  const botoes = [...painel.querySelectorAll("[data-vista]")];
  const nomeMes = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });
  const DIAS = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
  const hoje = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  let ano = Number(hoje.slice(0, 4));
  let mes = Number(hoje.slice(5, 7)) - 1;
  const chaveMes = () => `${ano}-${String(mes + 1).padStart(2, "0")}`;
  const visiveisNoCalendario = () => todos.filter((i) => !("filtrado" in i.dataset) && i.dataset.dia);

  // Com filtros, se o mês aberto não tem nada, vai para o mês do próximo evento que sobrou
  // (ou do mais recente, se todos já passaram). Assim o filtro nunca parece "não funcionar".
  function irParaEventos() {
    const sobra = visiveisNoCalendario().map((i) => i.dataset.dia).sort();
    if (!sobra.length || sobra.some((d) => d.startsWith(chaveMes()))) return;
    const alvo = sobra.find((d) => d >= hoje) ?? sobra[sobra.length - 1];
    ano = Number(alvo.slice(0, 4));
    mes = Number(alvo.slice(5, 7)) - 1;
  }

  function voltarParaHoje() {
    ano = Number(hoje.slice(0, 4));
    mes = Number(hoje.slice(5, 7)) - 1;
    // O botão Hoje fica desativado depois do clique: o foco vai para a seta de próximo mês.
    desenhar(".calendario__seta--proxima");
  }

  const el = (tag, props = {}, filhos = []) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...filhos);
    return e;
  };

  // focar: seletor do botão que recebe o foco depois de redesenhar (quem usa teclado não perde o lugar)
  function desenhar(focar) {
    calendario.querySelectorAll(":scope > :not(h2)").forEach((n) => n.remove());
    const chave = chaveMes();
    const doMes = visiveisNoCalendario()
      .filter((i) => i.dataset.dia.startsWith(chave))
      .sort((a, b) => a.dataset.quando.localeCompare(b.dataset.quando));
    const porDia = new Map();
    doMes.forEach((i) => porDia.set(i.dataset.dia, [...(porDia.get(i.dataset.dia) ?? []), i]));

    const seta = (texto, rotulo, passo) => {
      const b = el("button", {
        type: "button",
        className: `calendario__seta calendario__seta--${passo < 0 ? "anterior" : "proxima"}`,
        textContent: texto,
        onclick: () => mudar(passo),
      });
      b.setAttribute("aria-label", rotulo);
      return b;
    };
    const titulo = el("p", { className: "calendario__mes", textContent: nomeMes.format(new Date(Date.UTC(ano, mes, 1))) });
    titulo.setAttribute("aria-live", "polite");
    const botaoHoje = el("button", { type: "button", className: "calendario__hoje-botao", textContent: "Hoje", onclick: voltarParaHoje });
    botaoHoje.disabled = chave === hoje.slice(0, 7);
    calendario.append(
      el("div", { className: "calendario__topo" }, [seta("‹", "Mês anterior", -1), titulo, seta("›", "Próximo mês", 1), botaoHoje])
    );

    const tabela = el("table", { className: "calendario__grade" });
    tabela.append(el("caption", { className: "visualmente-oculto", textContent: `Eventos de ${titulo.textContent}` }));
    tabela.append(el("thead", {}, [el("tr", {}, DIAS.map((d) => el("th", { scope: "col", textContent: d })))]));
    const corpo = el("tbody");
    const primeiro = new Date(Date.UTC(ano, mes, 1)).getUTCDay();
    const totalDias = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
    let linha = el("tr");
    for (let i = 0; i < primeiro; i++) linha.append(el("td", { className: "calendario__fora" }));
    for (let d = 1; d <= totalDias; d++) {
      const dia = `${chave}-${String(d).padStart(2, "0")}`;
      const eventos = porDia.get(dia) ?? [];
      const celula = el("td", {}, [el("span", { className: "calendario__dia", textContent: d })]);
      if (dia === hoje) {
        celula.classList.add("calendario__hoje");
        celula.setAttribute("aria-current", "date");
      }
      if (eventos.length) {
        celula.append(el("span", { className: "calendario__marca" }));
        celula.append(el("span", { className: "visualmente-oculto", textContent: `${eventos.length} ${eventos.length === 1 ? "evento" : "eventos"}` }));
      }
      linha.append(celula);
      if ((primeiro + d) % 7 === 0) {
        corpo.append(linha);
        linha = el("tr");
      }
    }
    if (linha.children.length) {
      while (linha.children.length < 7) linha.append(el("td", { className: "calendario__fora" }));
      corpo.append(linha);
    }
    tabela.append(corpo);
    calendario.append(tabela);

    if (doMes.length) {
      calendario.append(
        el(
          "ul",
          { className: "calendario__lista" },
          doMes.map((i) => {
            const link = i.querySelector("[data-evento-titulo]");
            const quando = i.querySelector(".item-agenda__data")?.textContent.replace(/\s+/g, " ").trim();
            return el("li", {}, [el("time", { dateTime: i.dataset.quando, textContent: quando }), el("a", { href: link.href, textContent: link.textContent })]);
          })
        )
      );
    } else {
      const filtrando = campos.some((c) => c.value);
      const total = visiveisNoCalendario().length;
      const texto = filtrando && !total ? "Nenhum evento com esses filtros." : "Nenhum evento neste mês.";
      calendario.append(el("p", { className: "calendario__vazio", textContent: texto }));
    }
    if (focar) calendario.querySelector(focar)?.focus();
  }

  function mudar(passo) {
    mes += passo;
    if (mes < 0) { mes = 11; ano -= 1; }
    if (mes > 11) { mes = 0; ano += 1; }
    desenhar(passo < 0 ? ".calendario__seta--anterior" : ".calendario__seta--proxima");
  }

  botoes.forEach((b) =>
    b.addEventListener("click", () => {
      const cal = b.dataset.vista === "calendario";
      botoes.forEach((x) => x.setAttribute("aria-pressed", String(x === b)));
      lista.hidden = cal;
      calendario.hidden = !cal;
      if (cal) {
        irParaEventos();
        desenhar();
      }
    })
  );

  filtrar();
})();
