// Carrossel de banners: só age quando há mais de um banner.
// Sem rotação automática (acessibilidade); navegação por setas e pontos.
document.querySelectorAll("[data-carrossel]").forEach((carrossel) => {
  const slides = [...carrossel.querySelectorAll("[data-banner]")];
  if (slides.length < 2) return;
  const pontos = [...carrossel.querySelectorAll("[data-ponto]")];
  let atual = 0;

  const mostrar = (i) => {
    atual = (i + slides.length) % slides.length;
    slides.forEach((s, n) => (s.hidden = n !== atual));
    pontos.forEach((p, n) => (n === atual ? p.setAttribute("aria-current", "true") : p.removeAttribute("aria-current")));
  };

  carrossel.querySelector("[data-anterior]")?.addEventListener("click", () => mostrar(atual - 1));
  carrossel.querySelector("[data-proximo]")?.addEventListener("click", () => mostrar(atual + 1));
  pontos.forEach((p) => p.addEventListener("click", () => mostrar(Number(p.dataset.ponto))));
});
