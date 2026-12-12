// Feed de eventos em iCalendar (/eventos.ics): Google Agenda, Apple Calendário e Outlook
// assinam este endereço e recebem os eventos novos sozinhos. Gerado de src/_config/eventos.js.
import { gerarIcs } from "../_config/eventos.js";

export const data = { permalink: "/eventos.ics", eleventyExcludeFromCollections: true };

export function render(dados) {
  return gerarIcs(dados.collections.agendaEventos, dados.site, dados.agora);
}
