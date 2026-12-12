// Menu do celular: faixa horizontal que desliza.
// - Centraliza o item da página atual na faixa.
// - Mostra um degradê nas bordas só quando há mais itens daquele lado.
const menu = document.querySelector("[data-menu] .cabecalho__menu");
if (menu) {
  const nav = menu.parentElement;
  const atualizar = () => {
    const max = menu.scrollWidth - menu.clientWidth;
    nav.classList.toggle("mais-esquerda", menu.scrollLeft > 4);
    nav.classList.toggle("mais-direita", menu.scrollLeft < max - 4);
  };
  const atual = menu.querySelector('[aria-current="page"]');
  if (atual && menu.scrollWidth > menu.clientWidth) {
    menu.scrollLeft = atual.offsetLeft - (menu.clientWidth - atual.offsetWidth) / 2;
  }
  menu.addEventListener("scroll", atualizar, { passive: true });
  window.addEventListener("resize", atualizar);
  atualizar();
}

// Submenu de "O grupo": abre por clique, toque ou teclado (Enter/Espaço no botão).
// Fecha com Esc, com clique fora ou quando o foco sai dele.
document.querySelectorAll("[data-submenu-botao]").forEach((botao) => {
  const painel = document.getElementById(botao.getAttribute("aria-controls"));
  const nav = botao.closest("[data-menu]");
  if (!painel || !nav) return;
  const item = botao.closest("li");
  const celular = window.matchMedia("(max-width: 719px)");
  botao.hidden = false;

  const posicionar = () => {
    painel.style.left = celular.matches ? "" : `${item.offsetLeft}px`;
  };
  const abrir = (sim) => {
    botao.setAttribute("aria-expanded", String(sim));
    painel.hidden = !sim;
    nav.classList.toggle("submenu-aberto", sim);
    if (sim) posicionar();
  };
  const dentro = (el) => el && (painel.contains(el) || botao.contains(el));

  botao.addEventListener("click", () => abrir(painel.hidden));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !painel.hidden) {
      abrir(false);
      botao.focus();
    }
  });
  document.addEventListener("click", (e) => {
    if (!painel.hidden && !dentro(e.target)) abrir(false);
  });
  nav.addEventListener("focusout", (e) => {
    if (!painel.hidden && e.relatedTarget && !dentro(e.relatedTarget)) abrir(false);
  });
  window.addEventListener("resize", () => {
    if (!painel.hidden) posicionar();
  });
});
