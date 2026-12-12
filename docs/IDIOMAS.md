# Inglês e alemão

O site está pronto para ter páginas em inglês e em alemão, mas nenhuma está publicada.
As versões são das páginas principais (O grupo e Colóquio); o resto do site (membros,
eventos, publicações, novidades) continua só em português, e as páginas traduzidas avisam isso.

## Onde fica cada coisa

| O quê | Onde |
| --- | --- |
| Idiomas e se cada um está publicado | `src/_data/idiomas.json` (painel: Páginas e configurações > Idiomas do site) |
| Textos fixos do site (menu, rodapé, "Pular para o conteúdo") | `src/_data/textos.json` |
| Páginas traduzidas | `src/traducoes/en/` e `src/traducoes/de/` (painel: "Em inglês: ..." e "Em alemão: ...") |

Rascunhos já preparados (dez/2026), a revisar antes de publicar:

| Página em português | Inglês | Alemão |
| --- | --- | --- |
| /o-grupo/ | /en/about/ | /de/ueber-uns/ |
| /coloquio/ | /en/colloquium/ | /de/kolloquium/ |

## Como uma página traduzida é publicada

Ela só vai ao ar quando as duas coisas valem:

1. o idioma está marcado como **Publicar este idioma** em Idiomas do site;
2. a própria página está com **Rascunho** desmarcado.

Até lá a página não gera nada: não aparece no site, no mapa do site nem nos buscadores.

Quando uma página tem versão publicada em outro idioma, o site faz o resto sozinho:

- o seletor de idioma aparece no cabeçalho da página e das suas versões;
- o `<html lang>`, o `og:locale` e os links `hreflang` (para o Google mostrar a versão certa) mudam conforme o idioma;
- o menu em inglês ou alemão leva à versão traduzida de cada página, ou à página em português quando a tradução ainda não saiu.

## Para publicar o inglês (o mesmo vale para o alemão)

1. Revisar os textos das duas páginas em inglês no painel e desmarcar **Rascunho** nas que estiverem prontas.
2. Em Idiomas do site, marcar **Publicar este idioma** em English.
3. Conferir os links: `npm run build && npm run links`. Os rascunhos de "O grupo" apontam para a página do Colóquio em português; ao publicar a tradução do Colóquio, dá para trocar o link para `/en/colloquium/`.

## Traduzir outra página

1. Na página em português, pôr um campo `chave:` com um nome curto (ex.: `chave: privacidade`).
2. Criar `src/traducoes/en/<nome>.md` com `chave` igual, `endereco: /en/<endereco>/`, `rascunho: true`, `title`, `intro` e o texto.
3. Para editar pelo painel, acrescentar a página em `src/admin/config.yml`, junto das outras traduções.
4. Para pôr no menu daquele idioma, acrescentar o item em `textos.json` com a mesma `chave` e a `url` da página em português.

Páginas montadas por código (Membros, Eventos, Publicações) precisariam de um modelo próprio por idioma; ficou de fora de propósito.

## Outro idioma

Acrescentar o idioma em `idiomas.json` (código, nome, `og` como `fr_FR`), os textos fixos em `textos.json` e a pasta `src/traducoes/<codigo>/`.
