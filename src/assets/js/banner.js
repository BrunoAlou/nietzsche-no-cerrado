// Carrossel de banners: só age quando há mais de um banner.
// Sem rotação automática (acessibilidade). Navegação por setas, pontos,
// teclado (← →) e gesto de arrastar no celular.
document.querySelectorAll("[data-carrossel]").forEach((carrossel) => {
  const slides = [...carrossel.querySelectorAll("[data-banner]")];
  if (slides.length < 2) return;
  const pontos = [...carrossel.querySelectorAll("[data-ponto]")];
  let atual = 0;

  const mostrar = (i) => {
    atual = (i + slides.length) % slides.length;
    slides.forEach((s, n) => {
      s.hidden = n !== atual;
      s.toggleAttribute("inert", n !== atual);
    });
    pontos.forEach((p, n) => (n === atual ? p.setAttribute("aria-current", "true") : p.removeAttribute("aria-current")));
  };

  carrossel.querySelector("[data-anterior]")?.addEventListener("click", () => mostrar(atual - 1));
  carrossel.querySelector("[data-proximo]")?.addEventListener("click", () => mostrar(atual + 1));
  pontos.forEach((p) => p.addEventListener("click", () => mostrar(Number(p.dataset.ponto))));

  carrossel.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") mostrar(atual - 1);
    if (e.key === "ArrowRight") mostrar(atual + 1);
  });

  let inicioX = null;
  carrossel.addEventListener("touchstart", (e) => (inicioX = e.touches[0].clientX), { passive: true });
  carrossel.addEventListener("touchend", (e) => {
    if (inicioX === null) return;
    const dx = e.changedTouches[0].clientX - inicioX;
    if (Math.abs(dx) > 50) mostrar(atual + (dx < 0 ? 1 : -1));
    inicioX = null;
  });

  mostrar(0);
});
