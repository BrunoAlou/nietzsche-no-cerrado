# Busca no Google e em IAs

O que o site já faz sozinho e o que precisa ser feito à mão para o grupo
aparecer bem no Google e nas respostas de assistentes de IA (ChatGPT, Gemini,
Claude, Perplexity).

## O que o código já faz

| Arquivo | O que gera |
| --- | --- |
| `src/_includes/componentes/seo/seo.njk` | Título, descrição, endereço canônico, Open Graph e dados estruturados (JSON-LD) de cada página |
| `src/descoberta/sitemap.njk` | `/sitemap.xml`, com todas as páginas públicas |
| `src/descoberta/robots.njk` | `/robots.txt`: libera buscadores e robôs de IA, fecha só o `/admin/` |
| `src/descoberta/llms.njk` | `/llms.txt`: resumo do grupo, páginas, colóquios e membros em texto simples |

Dados estruturados por página:

- todas: `Organization` (o grupo, ligado à FAFIL e à UFG) e `WebSite`
- edição do colóquio: `Event` (datas, local, cartaz)
- perfil de membro: `Person` (Lattes, ORCID, site pessoal, temas)
- novidade: `NewsArticle`
- agenda: `Event` para cada encontro futuro

Tudo vem de `src/_data/site.json` e do conteúdo das páginas. Campos de busca em
`site.json`:

- `titulo_home`: título da página inicial no Google
- `nomes_alternativos`, `temas`, `fundacao`: ajudam buscadores e IAs a entender o grupo
- `verificacao_google`: código do Search Console (opção "tag HTML")
- arquivos de verificação (como o `BingSiteAuth.xml` do Bing) vão em `src/assets/verificacao/` e são servidos na raiz do site
- `perfis`: links oficiais do grupo em outros lugares (Instagram, YouTube, Wikidata…)

Para esconder uma página do Google: `indexar: false` no front matter.

## Checklist manual

### Agora (no endereço workers.dev)

1. Google Search Console: adicionar a propriedade "Prefixo do URL" com o
   endereço do site, verificar pela tag HTML (colar o código em
   `verificacao_google`) e enviar `sitemap.xml`.
2. Bing Webmaster Tools: importar do Search Console. O Bing alimenta o
   ChatGPT, o Copilot e o DuckDuckGo.
3. Pedir à FAFIL que a página do grupo no site da UFG tenha um link para o
   site novo. É o link de maior peso que o grupo pode ter.
4. Membros: colocar o link do site no Lattes, ORCID e assinaturas de e-mail.

### Quando o domínio nietzschenocerrado.com.br estiver no ar

1. Em `site.json`, trocar `url` pelo domínio.
2. Em `wrangler.jsonc`, ativar as rotas do domínio e mudar
   `REDIRECIONAR_WORKERS_DEV` para `"sim"`: o endereço antigo passa a
   redirecionar (301) para o novo, sem perder o que o Google já indexou.
3. No Cloudflare, em **AI Crawl Control** (ou "Bots" / "Block AI bots") do
   domínio, conferir que os robôs de IA **não** estão bloqueados e que o
   "robots.txt gerenciado" está desligado. O Cloudflare costuma bloquear
   robôs de IA por padrão em domínios novos.
4. Search Console: adicionar o domínio novo e usar "Mudança de endereço".

### Depois

- Wikidata: criar um item para o grupo (e um para o colóquio) com site,
  página da UFG e coordenador; colocar o link em `perfis`.
- Publicar a programação, os anais e as gravações dos colóquios no próprio
  site (texto, não só imagem ou PDF). É o conteúdo que outros sites citam.
- Manter a agenda e as novidades atualizadas: conteúdo novo faz o Google
  voltar com mais frequência.
