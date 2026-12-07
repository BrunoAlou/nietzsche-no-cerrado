# Painel de edição (/admin)

O painel usa o [Decap CMS](https://decapcms.org/). Tudo o que é salvo nele vira um commit
no GitHub, e o Cloudflare publica o site de novo em cerca de um minuto.

## O que dá para editar

| Menu | O que é | Arquivos |
|---|---|---|
| Novidades | Anúncios da home | `src/novidades/` |
| Agenda | Encontros e eventos | `src/agenda/` |
| Membros | Perfis (foto, bio, Lattes) | `src/membros/` |
| Publicações | Produção dos membros | `src/publicacoes/` |
| Colóquio | Edições, programação, anais, gravações | `src/coloquio/edicoes/` |
| Páginas e configurações | Banners, página "O grupo", dados do site | `src/_data/`, `src/paginas/` |

## Ativar o login (uma vez)

O login é feito com a conta do GitHub, pelo próprio Worker do site (`worker/auth.js`).

1. No GitHub: **Settings → Developer settings → OAuth Apps → New OAuth App**
   - Homepage URL: `https://nietzsche-no-cerrado.bruunieng.workers.dev`
   - Authorization callback URL: `https://nietzsche-no-cerrado.bruunieng.workers.dev/api/callback`
2. Copie o **Client ID** e gere um **Client secret**.
3. No Cloudflare: **Workers & Pages → nietzsche-no-cerrado → Settings → Variables and Secrets**,
   adicione como *Secret*: `GITHUB_CLIENT_ID` e `GITHUB_CLIENT_SECRET`.
4. Acesse `/admin` e entre com o GitHub. Só quem tem acesso de escrita ao repositório consegue salvar.

Para dar acesso a outra pessoa: adicione-a como colaboradora no repositório do GitHub.

Quando o domínio próprio estiver ativo, troque `base_url` e `site_url` em `src/admin/config.yml`
e as URLs do OAuth App.

## Testar no computador

```bash
npm run admin:local   # em um terminal
npm run dev           # em outro; abra http://localhost:8080/admin
```
