# Estrutura do projeto

Cada seção tem partes independentes: **conteúdo** (`src/<seção>/`), **página** (`src/paginas/`),
**componentes** (`src/_includes/componentes/<seção>/`) e **estilo** (`src/assets/css/componentes/<seção>.css`).
Assim um módulo pode ser criado, trocado ou removido sem mexer nos outros.

```
.
├── eleventy.config.js          configuração, coleções e filtros
├── wrangler.jsonc              publicação no Cloudflare (Worker + arquivos estáticos)
├── worker/
│   ├── index.js                Worker: serve o site, subdomínios e login do painel
│   ├── rotas.js                regras de subdomínio por membro
│   ├── auth.js                 login do painel (entrega ao Decap a chave de mentira)
│   ├── acesso.js               confere o login do Cloudflare Access (e-mail + código)
│   └── github.js               ponte entre o painel e a API do GitHub
├── tests/                      testes (npm test)
├── scripts/                    importar publicações da planilha, conferir links (npm run links)
├── docs/
│   ├── ESTRUTURA.md            este arquivo
│   ├── PAINEL.md               painel de edição e ativação do login
│   ├── SUBDOMINIOS.md          subdomínio por membro
│   ├── IDIOMAS.md              inglês e alemão (preparados, desligados)
│   ├── MANUTENCAO.md           rotina, medição de acesso, lista de e-mails, migração para a UFG
│   ├── DIVULGACAO.md           textos para divulgar o site
│   └── modelos/                modelos de arquivo para cada tipo de conteúdo
└── src/
    ├── index.njk               home: banner + cards + novidades
    ├── paginas/                o-grupo, membros, eventos, coloquio, publicacoes, novidades, privacidade, 404
    ├── traducoes/en/ e de/     páginas em inglês e alemão (só publicam com o idioma ativo)
    ├── _config/filtros.js      filtros dos templates (datas, ordenação, subdomínio…)
    ├── _data/
    │   ├── site.json           nome, contato, domínio, encontros
    │   ├── navegacao.json      menu
    │   ├── idiomas.json        idiomas do site e quais estão publicados
    │   ├── textos.json         textos fixos (menu, rodapé) em cada idioma
    │   └── banners.json        banners da home (fixo + extras)
    ├── _includes/
    │   ├── layouts/            base, pagina, membro (perfil), edicao (colóquio)
    │   └── componentes/
    │       ├── cabecalho/ rodape/ cabecalho-pagina/
    │       ├── banner/         banner + carrossel
    │       ├── cards-home/     4 cards da home
    │       ├── novidades/      lista de novidades
    │       ├── membros/        card de membro
    │       ├── eventos/        item da lista e próximos eventos da home
    │       ├── coloquio/       card de edição + programação
    │       ├── publicacoes/    item de publicação
    │       └── vazio/          estado vazio (seção sem conteúdo)
    ├── membros/                um .md por membro       -> /membros/<nome>/ e <nome>.dominio
    ├── eventos/                um .md por evento       -> página própria, lista em /eventos/, calendário, .ics e home
    ├── coloquio/edicoes/       um .md por edição       -> /coloquio/<edição>/
    ├── publicacoes/            um .md por publicação   -> /publicacoes/ e perfis
    ├── novidades/              um .md por novidade     -> /novidades/<novidade>/ e home
    ├── admin/                  painel Decap CMS (config.yml)
    └── assets/
        ├── css/                tokens, base e componentes; juntos em /assets/css/site.css
        ├── js/                 banner.js (carrossel), menu.js, eventos.js, publicacoes.js
        ├── img/                banners, membros, coloquios, identidade
        └── docs/anais/         PDFs dos anais
```

## Conteúdo inicial

- Membros: só o coordenador, com os dados já públicos. Os demais entram pelo painel ou pelo formulário de coleta.
- Colóquio: edições I a V. A V tem a programação completa; I e IV estão marcadas "a confirmar".
- Novidades: as duas do protótipo (conferir as datas).
- Eventos: vazia de encontros (as edições do Colóquio entram sozinhas), com estado vazio.
