// Menu recolhível no celular. Sem JavaScript o menu continua visível (CSS).
document.documentElement.classList.add("js");
const botao = document.querySelector("[data-menu-botao]");
const menu = document.querySelector("[data-menu]");
if (botao && menu) {
  const alternar = (abrir) => {
    botao.setAttribute("aria-expanded", String(abrir));
    menu.classList.toggle("aberto", abrir);
  };
  botao.addEventListener("click", () => alternar(botao.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("keydown", (e) => e.key === "Escape" && alternar(false));
}
