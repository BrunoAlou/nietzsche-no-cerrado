# Painel de edição (/admin)

O painel usa o [Decap CMS](https://decapcms.org/). Tudo o que é salvo nele vira um commit
no GitHub, e o Cloudflare publica o site de novo em cerca de um minuto.

## O que dá para editar

| Menu | O que é | Arquivos |
|---|---|---|
| Novidades | Anúncios da home | `src/novidades/` |
| Eventos | Encontros, palestras, minicursos, defesas e lançamentos | `src/eventos/` |
| Membros | Perfis (foto, bio, Lattes) | `src/membros/` |
| Publicações | Produção dos membros | `src/publicacoes/` |
| Colóquio | Edições, programação, anais, gravações | `src/coloquio/edicoes/` |
| Páginas e configurações | Banners, página "O grupo", dados do site | `src/_data/`, `src/paginas/` |

## Como funciona o login

Quem edita não precisa de conta no GitHub. Ao abrir `/admin`, a pessoa digita o e-mail,
recebe um código por e-mail e entra (Cloudflare Access, grátis até 50 pessoas).
Depois do código, o painel abre direto. Se aparecer o botão "Entrar com o GitHub" (por exemplo,
depois de sair do painel), ele só confirma o login do e-mail: não pede conta nem senha do GitHub.

Por trás, o Worker confere o login do Access (`worker/acesso.js`) e salva as edições no
GitHub com uma chave guardada como segredo (`worker/github.js`). A chave nunca vai para o
navegador. Os commits aparecem no GitHub em nome do dono da chave.

## Ativar o login (uma vez)

1. **Cloudflare Zero Trust** (painel da Cloudflare → Zero Trust). No primeiro acesso, escolha
   um nome de equipe (ex.: `nietzsche`) e o plano Free. O endereço da equipe fica
   `nietzsche.cloudflareaccess.com`.
2. **Access → Applications → Add an application → Self-hosted**
   - Nome: `Painel do site`
   - Destinos: `nietzschenocerrado.com/admin` e `nietzschenocerrado.com/api`
   - Política: *Allow*, regra *Emails* com o e-mail de cada pessoa que pode editar
   - Método de login: *One-time PIN* (o código por e-mail)
   - Depois de salvar, copie a **Application Audience (AUD) Tag**.
3. **Chave do GitHub**: Settings → Developer settings → Personal access tokens →
   *Fine-grained tokens* → Generate new token
   - Repository access: *Only select repositories* → `nietzsche-no-cerrado`
   - Permissions: *Contents: Read and write* (o *Metadata* entra sozinho)
   - Anote a data de validade: quando vencer, gere outra e troque o segredo.
4. **Segredos do Worker** (Workers & Pages → nietzsche-no-cerrado → Settings → Variables and Secrets),
   todos como *Secret*, para não sumirem a cada publicação:
   - `GITHUB_TOKEN`: a chave do passo 3
   - `ACCESS_EQUIPE`: o endereço da equipe, ex. `nietzsche.cloudflareaccess.com`
   - `ACCESS_AUD`: a AUD Tag do passo 2
5. Abra `https://nietzschenocerrado.com/admin`, entre com o e-mail e o código. O painel abre direto.

**Se aparecer "Login do painel ainda não configurado":** falta um dos três segredos no Worker.
Confira se estão em *Variables and Secrets* (e não em *Build → Variables*), com os nomes exatos,
e se a versão foi publicada (Deploy) depois de salvar.

**Para dar acesso a outra pessoa:** inclua o e-mail dela na política do passo 2. Para tirar, remova.

Os segredos antigos `GITHUB_CLIENT_ID` e `GITHUB_CLIENT_SECRET` não são mais usados.

`base_url` e `api_root` em `src/admin/config.yml` apontam para `https://nietzschenocerrado.com`.

## Níveis de permissão

Cada e-mail que entra pelo Cloudflare Access recebe um papel (`worker/papeis.js`):

| Papel | Quem é | O que edita |
|---|---|---|
| Administrador | e-mails no segredo `PAINEL_ADMINS` | Tudo |
| Editor | e-mails no segredo `PAINEL_EDITORES` | Novidades, Eventos, Membros, Publicações e Colóquio (sem Páginas e configurações) |
| Membro | o e-mail do campo "E-mail" de um perfil em `src/membros/` | Só o próprio perfil e a própria foto |

Quem entra pelo Access sem ter papel vê o aviso "Sem acesso ao painel".

**Configurar (uma vez):** em Workers & Pages → nietzsche-no-cerrado → Settings → Variables and Secrets,
crie como *Secret*:

- `PAINEL_ADMINS`: os e-mails de administrador, separados por vírgula. **Obrigatório**: sem ele,
  ninguém entra no painel, nem o administrador.
- `PAINEL_EDITORES`: os e-mails de editor, separados por vírgula (pode ficar sem).

**Para dar acesso a alguém:** inclua o e-mail na política do Access (passo 2 acima) e, se for
administrador ou editor, no segredo do papel. Um membro não precisa de segredo: basta o e-mail
dele estar no próprio perfil (campo "E-mail") e na política do Access.

**O que o membro vê:** um item "Meu perfil" com o formulário do perfil dele. E-mail, função,
ordem e "Exibir no site" ficam escondidos e não podem ser mudados por ele; isso continua com a coordenação.

**Como é garantido:** o menu de cada papel é recortado (o Worker monta o `config.yml` de cada um),
mas quem decide é o Worker na hora de gravar. Antes de mover o ramo `main` para um commit novo,
ele compara o `main` com o commit e confere cada arquivo alterado. Para editor e membro, também
recusa nos textos `.md`:

- `{{`, `{%` e `{#` (o Eleventy rodaria isso como código na publicação);
- HTML solto e links `javascript:` (poriam script nas páginas do site);
- campos como `permalink` e `layout` (mudariam o endereço ou o molde da página).

Imagens enviadas por editor e membro só podem ser `.jpg`, `.png`, `.webp`, `.gif`, `.avif` ou `.pdf`.

## Testar no computador

```bash
npm run admin:local   # em um terminal
npm run dev           # em outro; abra http://localhost:8080/admin
```

## Ajustes da tela do painel

`src/admin/painel.js` e `src/admin/painel.css` mudam o Decap em três pontos:

- O botão do editor se chama **Salvar** e salva com um clique (sem o menu "publicar e criar novo / duplicar"). O botão de excluir sai do editor.
- O botão "Ver no site" some (`show_preview_links: false` em `config.yml`).
- Cada item da lista ganha um ícone de editar e um de excluir. A exclusão pede confirmação e apaga o arquivo pela mesma ponte do painel (`/api/github`), com a mensagem "Painel: remove …".

Os nomes de classe usados no CSS e no script (`e1d2l9mo…`, `effeus4…`, `efqlgsg1`) são do Decap 3.19.0. Ao trocar a versão do Decap, confira se eles continuam iguais. As pastas das coleções em `painel.js` precisam acompanhar o `config.yml`; o teste `tests/painel.test.js` avisa se divergirem.

## Redes sociais, eventos e publicações (dez/2026)

- **Redes sociais**: em Configurações > Dados do site > Redes sociais do grupo há um campo para cada rede (Instagram, YouTube, Facebook, Academia.edu, WhatsApp, Telegram, e-mail). Só as preenchidas aparecem, com ícone, no rodapé e no menu O grupo.
- **Eventos**: cada evento ganha página própria, entra na lista com filtros, no calendário mensal, no feed `/eventos.ics` (assinável no Google Agenda, Apple e Outlook) e nos próximos eventos da home. As edições do Colóquio entram sozinhas, a partir da coleção Colóquio.
- **Publicações**: categoria, onde saiu, autores (com quem é de fora do grupo), DOI e acesso aberto. A página tem busca e filtros por ano, categoria e membro. Para importar da planilha, veja `scripts/importar-publicacoes.mjs`.

## Privacidade, idiomas, medição e lista de e-mails (dez/2026)

Só para administradores, em "Páginas e configurações":

- **Página "Privacidade"**: o texto de `/privacidade/`, ligado no rodapé de todas as páginas.
- **Idiomas do site** e as páginas **Em inglês** e **Em alemão**: ficam desligados até a revisão (ver `docs/IDIOMAS.md`).
- **Dados do site > Medição de acesso**: o token do Cloudflare Web Analytics (ver `docs/MANUTENCAO.md`).
- **Dados do site > Lista de e-mails para avisos**: o link de inscrição; vazio, o convite não aparece.
