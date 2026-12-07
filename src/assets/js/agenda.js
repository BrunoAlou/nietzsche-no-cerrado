// O site é estático: a separação entre encontros futuros e passados é feita
// no momento da publicação. Este script corrige a lista entre uma publicação
// e outra, escondendo encontros que já aconteceram.
const lista = document.querySelector("[data-agenda-futuros]");
if (lista) {
  const agora = Date.now();
  lista.querySelectorAll("[data-quando]").forEach((item) => {
    if (new Date(item.dataset.quando).getTime() < agora) item.hidden = true;
  });
  if (!lista.querySelector("[data-quando]:not([hidden])")) {
    lista.hidden = true;
    document.querySelector("[data-agenda-vazia]")?.removeAttribute("hidden");
  }
}
