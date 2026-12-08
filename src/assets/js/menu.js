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
