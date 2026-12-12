# Nietzsche no Cerrado

Site do grupo de estudos **Nietzsche no Cerrado** (Faculdade de Filosofia, UFG).
Página atual na UFG: https://filosofia.ufg.br/p/39934-grupo-nietzsche-no-cerrado

Site estático feito com [Eleventy](https://www.11ty.dev/) e painel de edição com [Decap CMS](https://decapcms.org/).
Layout de referência: protótipo C "Cerrado Pop".

## Como rodar

```bash
npm install
npm run dev      # servidor local em http://localhost:8080
npm test         # testes (filtros, Worker, site gerado; layout no celular se o Playwright estiver instalado)
npm run build    # gera o site em _site/
npm run links    # confere os links internos do site gerado
```

Para publicar em um subcaminho (ex.: futura hospedagem na UFG): `npm run build:ufg`.

## Publicação

Cloudflare Workers, com build `npm run build` e deploy `npx wrangler deploy` (ver `wrangler.jsonc`).
Para só publicar se os testes passarem, use `npm test && npm run build` como build command.

## Páginas

| Página | Endereço | Conteúdo em |
|---|---|---|
| Início | `/` | banners, cards, novidades |
| O grupo | `/o-grupo/` | `src/paginas/o-grupo.md` |
| Membros | `/membros/` e `/membros/<nome>/` | `src/membros/` |
| Eventos | `/eventos/` (o antigo `/agenda/` redireciona) e o feed `/eventos.ics` | `src/eventos/` |
| Colóquio | `/coloquio/` e `/coloquio/<edição>/` | `src/coloquio/edicoes/` |
| Publicações | `/publicacoes/` | `src/publicacoes/` |
| Novidades | `/novidades/` | `src/novidades/` |
| Privacidade | `/privacidade/` | `src/paginas/privacidade.md` |
| Inglês e alemão | `/en/...` e `/de/...` (desligados, ver docs/IDIOMAS.md) | `src/traducoes/` |
| Painel | `/admin/` | `src/admin/config.yml` |

Seções sem conteúdo mostram um aviso ("estado vazio") em vez de ficarem em branco.

- Organização das pastas: [docs/ESTRUTURA.md](docs/ESTRUTURA.md)
- Painel de edição e login: [docs/PAINEL.md](docs/PAINEL.md)
- Subdomínio por membro: [docs/SUBDOMINIOS.md](docs/SUBDOMINIOS.md)
- Inglês e alemão: [docs/IDIOMAS.md](docs/IDIOMAS.md)
- Manutenção, medição de acesso, lista de e-mails e migração para a UFG: [docs/MANUTENCAO.md](docs/MANUTENCAO.md)
- Textos de divulgação: [docs/DIVULGACAO.md](docs/DIVULGACAO.md)
- Modelos de conteúdo: [docs/modelos/](docs/modelos/)

## Banners

Os banners ficam em `src/_data/banners.json` (ou pelo painel `/admin`).
O banner com `"fixo": true` aparece sempre primeiro; os demais ativos entram em seguida.
Com um único banner, os controles do carrossel não aparecem.

## Identidade visual

Cores dos cartazes dos colóquios (em `src/assets/css/tokens.css`):
vermelho `#A3110E`, terracota `#923521`, verde-oliva `#4B5D3F`, amarelo-ipê `#E8B521`, creme `#F3F0E6`.
Arte do banner: silhueta de Nietzsche com galhos do cerrado (III Colóquio, 2019). Crédito de autoria a confirmar.
