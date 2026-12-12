// Publicações: busca por título ou autor e filtros por ano, categoria e membro.
// Tudo no navegador: a página já traz todas as publicações; o script só esconde as que não servem.
// Sem JavaScript, a lista completa continua visível.
(() => {
  const pagina = document.querySelector("[data-publicacoes]");
  const painel = pagina?.querySelector("[data-pub-filtros]");
  if (!pagina || !painel) return;
  painel.hidden = false;

  const busca = painel.querySelector("[data-pub-busca]");
  const selects = [...painel.querySelectorAll("[data-pub-filtro]")];
  const itens = [...pagina.querySelectorAll("[data-pub]")];
  const grupos = [...pagina.querySelectorAll("[data-pub-grupo]")];
  const vazio = pagina.querySelector("[data-pub-vazio]");
  const resultado = pagina.querySelector("[data-pub-resultado]");

  const normalizar = (t) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

  // Valores iniciais pelo endereço (ex.: /publicacoes/?membro=ricardo-dalla-vecchia)
  const params = new URLSearchParams(location.search);
  if (params.get("q")) busca.value = params.get("q");
  selects.forEach((s) => {
    const v = params.get(s.dataset.pubFiltro);
    if (v && [...s.options].some((o) => o.value === v)) s.value = v;
  });

  const aplicar = () => {
    const termos = normalizar(busca.value).split(/\s+/).filter(Boolean);
    const f = Object.fromEntries(selects.map((s) => [s.dataset.pubFiltro, s.value]));
    let visiveis = 0;
    for (const i of itens) {
      const ok =
        (!f.ano || i.dataset.ano === f.ano) &&
        (!f.categoria || i.dataset.categoria === f.categoria) &&
        (!f.membro || i.dataset.membros.includes(` ${f.membro} `)) &&
        termos.every((t) => i.dataset.busca.includes(t));
      i.hidden = !ok;
      if (ok) visiveis++;
    }
    grupos.forEach((g) => (g.hidden = !g.querySelector("[data-pub]:not([hidden])")));
    vazio.hidden = visiveis > 0;

    const filtrando = termos.length || Object.values(f).some(Boolean);
    resultado.textContent = filtrando
      ? visiveis === 1 ? "1 publicação encontrada." : `${visiveis} publicações encontradas.`
      : "";

    const novo = new URLSearchParams();
    if (busca.value.trim()) novo.set("q", busca.value.trim());
    for (const [k, v] of Object.entries(f)) if (v) novo.set(k, v);
    const qs = novo.toString();
    history.replaceState(null, "", qs ? `?${qs}` : location.pathname);
  };

  let espera;
  busca.addEventListener("input", () => {
    clearTimeout(espera);
    espera = setTimeout(aplicar, 150);
  });
  selects.forEach((s) => s.addEventListener("change", aplicar));
  if (busca.value || selects.some((s) => s.value)) aplicar();
})();
