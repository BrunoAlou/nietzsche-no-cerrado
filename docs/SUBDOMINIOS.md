# Subdomínio próprio para cada membro

Cada perfil existe em `/membros/<nome>/`. Com o domínio próprio, o mesmo perfil abre em
`https://<nome>.nietzschenocerrado.com.br/`, sem duplicar páginas: o Worker (`worker/rotas.js`)
reconhece o subdomínio e serve a página do membro.

- `<nome>` é o nome do arquivo do membro em `src/membros/` (ex.: `ricardo-dalla-vecchia`).
- No subdomínio, CSS e imagens são servidos normalmente; qualquer outro link volta para o domínio principal.
- Subdomínio de membro inexistente redireciona para `/membros/`.
- `www`, `admin`, `api`, `painel`, `mail` e `email` são reservados.

## Ativar quando o domínio existir

1. Registrar `nietzschenocerrado.com.br` e adicionar o domínio ao Cloudflare (DNS no Cloudflare).
2. Em `wrangler.jsonc`, descomentar o bloco `routes` (domínio principal + `*.nietzschenocerrado.com.br/*`).
3. No DNS do Cloudflare, criar o registro curinga `*` (proxied) apontando para o Worker.
4. Em **Dados do site** no painel, marcar "Usar subdomínios nos perfis". Os links da lista de membros passam a apontar para os subdomínios.

Enquanto isso, tudo funciona por caminho (`/membros/<nome>/`).
