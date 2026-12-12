/*
 * Ajustes do painel (Decap CMS 3.19.0). Carregado depois do Decap, em index.html.
 *
 * - O botão do editor passa a se chamar "Salvar" e salva com um clique
 *   (o Decap abre um menu com "Publicar agora / e criar novo / e duplicar").
 * - "Ver no site" some (show_preview_links: false em config.yml).
 * - A lista de cada coleção ganha ícones de editar e excluir em cada item.
 *
 * A exclusão usa a mesma ponte do painel (/api/github, ver worker/github.js):
 * só funciona para quem entrou pelo Cloudflare Access.
 */
(function () {
  "use strict";

  var REPO = "BrunoAlou/nietzsche-no-cerrado";
  var RAMO = "main";

  // Coleções em pasta (iguais a src/admin/config.yml). Arquivo = <pasta>/<slug>.md
  var PASTAS = {
    novidades: "src/novidades",
    eventos: "src/eventos",
    membros: "src/membros",
    publicacoes: "src/publicacoes",
    coloquio: "src/coloquio/edicoes",
  };

  // Classes do Decap 3.19.0 (opção "target" dos componentes).
  var C = {
    botaoSalvar: "e1d2l9mo5", // PublishButton do editor
    menuDoBotao: "e1d2l9mo16", // ToolbarDropdown que envolve o botão
    linhaLista: "effeus410", // ListCard
    linkLista: "effeus49", // ListCardLink
    cartaoGrade: "effeus48", // GridCard
    linkGrade: "effeus47", // GridCardLink
  };

  // ---------------------------------------------------------------- Textos
  var pt = window.CMS && window.CMS.getLocale && window.CMS.getLocale("pt");
  if (pt && pt.editor && pt.editor.editorToolbar) {
    var t = pt.editor.editorToolbar;
    t.publish = "Salvar";
    t.publishing = "Salvando...";
    t.published = "Salvo";
    t.publishNow = "Salvar";
  }
  if (window.CMS && window.CMS.init) window.CMS.init();

  // ---------------------------------------- Salvar com um clique no editor
  document.addEventListener(
    "click",
    function (evento) {
      var botao = evento.target.closest && evento.target.closest("." + C.botaoSalvar);
      if (!botao) return;
      var caixa = botao.closest("." + C.menuDoBotao);
      if (!caixa) return;
      // Depois que o Decap abre o menu (escondido pelo CSS), escolhe o primeiro item: salvar.
      var tentativas = 0;
      (function escolher() {
        var item = caixa.querySelector('[role="menuitem"]');
        if (item) return item.click();
        if (++tentativas < 20) setTimeout(escolher, 15);
      })();
    },
    true,
  );

  // ---------------------------------------------------- Ícones na lista
  var ICONE_EDITAR =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  var ICONE_EXCLUIR =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>';

  /** "#/collections/novidades/entries/2026-10-07-x" -> { colecao, slug } */
  function lerEndereco(href) {
    var m = /#\/collections\/([^/]+)\/entries\/([^/?#]+)/.exec(href || "");
    if (!m) return null;
    var colecao = decodeURIComponent(m[1]);
    var slug = decodeURIComponent(m[2]);
    if (!Object.prototype.hasOwnProperty.call(PASTAS, colecao)) return null;
    if (!/^[a-z0-9][a-z0-9._-]*$/i.test(slug) || slug.indexOf("..") !== -1) return null;
    return { colecao: colecao, slug: slug };
  }

  function enderecoDoArquivo(caminho) {
    var partes = caminho.split("/").map(encodeURIComponent).join("/");
    return "/api/github/repos/" + REPO + "/contents/" + partes;
  }

  function excluir(item, titulo, botao) {
    var caminho = PASTAS[item.colecao] + "/" + item.slug + ".md";
    var pergunta = "Excluir “" + titulo + "”?\n\nO item sai do site na próxima publicação, em um ou dois minutos.";
    if (!window.confirm(pergunta)) return;
    botao.disabled = true;
    var url = enderecoDoArquivo(caminho);
    fetch(url + "?ref=" + RAMO, { headers: { Accept: "application/vnd.github+json" } })
      .then(function (r) {
        if (!r.ok) throw new Error("Não achei o arquivo (" + r.status + ").");
        return r.json();
      })
      .then(function (arquivo) {
        return fetch(url, {
          method: "DELETE",
          headers: { Accept: "application/vnd.github+json", "Content-Type": "application/json" },
          body: JSON.stringify({
            message: "Painel: remove " + item.colecao + " “" + item.slug + "”",
            sha: arquivo.sha,
            branch: RAMO,
          }),
        });
      })
      .then(function (r) {
        if (!r.ok) throw new Error("O GitHub recusou a exclusão (" + r.status + ").");
        window.location.reload();
      })
      .catch(function (erro) {
        botao.disabled = false;
        window.alert("Não foi possível excluir. " + erro.message);
      });
  }

  function enfeitar(link) {
    var caixa = link.parentElement;
    if (!caixa || caixa.querySelector(".painel-acoes")) return;
    var item = lerEndereco(link.getAttribute("href"));
    if (!item) return;
    var titulo = (link.textContent || item.slug).trim().slice(0, 80);

    var acoes = document.createElement("div");
    acoes.className = "painel-acoes";

    var editar = document.createElement("a");
    editar.href = link.getAttribute("href");
    editar.title = "Editar";
    editar.setAttribute("aria-label", "Editar " + titulo);
    editar.innerHTML = ICONE_EDITAR;

    var apagar = document.createElement("button");
    apagar.type = "button";
    apagar.title = "Excluir";
    apagar.setAttribute("aria-label", "Excluir " + titulo);
    apagar.innerHTML = ICONE_EXCLUIR;
    apagar.addEventListener("click", function (evento) {
      evento.preventDefault();
      evento.stopPropagation();
      excluir(item, titulo, apagar);
    });

    acoes.appendChild(editar);
    acoes.appendChild(apagar);
    caixa.appendChild(acoes);
  }

  function percorrer() {
    var links = document.querySelectorAll("." + C.linkLista + ", ." + C.linkGrade);
    for (var i = 0; i < links.length; i++) enfeitar(links[i]);
  }

  new MutationObserver(percorrer).observe(document.body, { childList: true, subtree: true });
  percorrer();
})();
