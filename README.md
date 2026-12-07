# Nietzsche no Cerrado

Site do grupo de estudos **Nietzsche no Cerrado** (Faculdade de Filosofia, UFG).
Página atual na UFG: https://filosofia.ufg.br/p/39934-grupo-nietzsche-no-cerrado

Site estático feito com [Eleventy](https://www.11ty.dev/) e painel de edição com [Decap CMS](https://decapcms.org/).
Layout de referência: protótipo C "Cerrado Pop".

## Como rodar

```bash
npm install
npm run dev      # servidor local em http://localhost:8080
npm run build    # gera o site em _site/
```

Para publicar em um subcaminho (ex.: futura hospedagem na UFG):

```bash
npm run build:ufg   # gera com prefixo /nietzsche/ (ajuste em package.json)
```

## Estado atual

| Módulo | Situação |
|---|---|
| Cabeçalho, rodapé, layout base | pronto |
| Carrossel de banners (banner atual fixo + extras) | pronto, editável em `/admin` |
| Cards da home | estrutura criada |
| Novidades | estrutura criada |
| O grupo, Membros, Agenda, Colóquio, Publicações | estrutura criada |

A organização das pastas está explicada em [docs/ESTRUTURA.md](docs/ESTRUTURA.md).

## Banners

Os banners ficam em `src/_data/banners.json` (ou pelo painel `/admin`).
O banner com `"fixo": true` aparece sempre primeiro; os demais ativos entram em seguida.
Com um único banner, os controles do carrossel não aparecem.

## Identidade visual

Cores dos cartazes dos colóquios (em `src/assets/css/tokens.css`):
vermelho `#A3110E`, terracota `#923521`, verde-oliva `#4B5D3F`, amarelo-ipê `#E8B521`, creme `#F3F0E6`.
Arte do banner: silhueta de Nietzsche com galhos do cerrado (III Colóquio, 2019). Crédito de autoria a confirmar.
