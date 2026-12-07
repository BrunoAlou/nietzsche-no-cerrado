# Estrutura do projeto

Cada seção do site tem três partes independentes: **conteúdo** (pasta em `src/<seção>/`),
**componente** (em `src/_includes/componentes/<seção>/`) e, quando necessário, **estilo**
(`src/assets/css/componentes/<seção>.css`). Assim cada módulo pode ser criado, trocado ou
removido sem mexer nos outros.

```
.
├── eleventy.config.js          configuração, filtros e prefixo de caminho
├── package.json
├── docs/                       documentação do projeto
└── src/
    ├── index.njk               home: monta os módulos na ordem do protótipo
    ├── _data/
    │   ├── site.json           nome, descrição, contato, URL
    │   ├── navegacao.json      itens do menu
    │   └── banners.json        banners da home (fixo + extras)
    ├── _includes/
    │   ├── layouts/
    │   │   ├── base.njk        HTML comum a todas as páginas
    │   │   └── pagina.njk      página de texto simples
    │   └── componentes/
    │       ├── cabecalho/      ✔ menu principal
    │       ├── rodape/         ✔ endereço e contato
    │       ├── banner/         ✔ banner individual + carrossel
    │       ├── cards-home/     ○ cards Agenda / Colóquio / Membros / Publicações
    │       ├── novidades/      ○ lista de novidades da home
    │       ├── membros/        ○ card e perfil de membro
    │       ├── agenda/         ○ item de encontro / evento
    │       ├── coloquio/       ○ edição do colóquio, programação
    │       └── publicacoes/    ○ referência de publicação
    ├── o-grupo/                ○ história, proposta, coordenação, como participar
    ├── membros/                ○ um arquivo .md por membro (foto, bio, Lattes, publicações)
    ├── agenda/                 ○ um arquivo .md por encontro ou evento
    ├── coloquio/
    │   └── edicoes/            ○ um arquivo .md por edição (I a V…), com anais e gravações
    ├── publicacoes/            ○ produção dos membros, por ano
    ├── novidades/              ○ um arquivo .md por novidade (aparece na home)
    ├── admin/                  ✔ painel Decap CMS (banners configurados; demais a fazer)
    └── assets/
        ├── css/                tokens.css (cores, fontes), base.css, componentes/
        ├── js/                 banner.js
        ├── img/
        │   ├── banners/        ✔ banner-atual.jpg
        │   ├── coloquios/      cartaz e programação do V Colóquio (2026)
        │   ├── membros/        fotos dos membros
        │   └── identidade/     logotipo, favicon
        └── docs/
            ├── anais/          PDFs dos anais dos colóquios
            └── programacoes/   PDFs das programações
```

✔ pronto · ○ pasta criada, sem código ainda

## Próximos módulos sugeridos

1. Cards da home e Novidades (completam a home do protótipo).
2. Membros, alimentado pelo formulário de coleta (foto, currículo, publicações).
3. Agenda e Colóquio, com as edições I a V.
4. Coleções correspondentes no painel `/admin`.
