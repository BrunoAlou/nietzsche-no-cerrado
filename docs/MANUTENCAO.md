# Manutenção do site

Guia para quem cuida do site no dia a dia e para quem um dia precisar levá-lo para outro lugar.

## Contas e quem tem acesso

| Serviço | Para quê |
| --- | --- |
| GitHub (repositório `BrunoAlou/nietzsche-no-cerrado`) | Código e conteúdo. Cada edição do painel vira um commit aqui. |
| Cloudflare | Hospedagem (Worker), domínio `nietzschenocerrado.com`, login do painel (Access), medição de acesso |
| Registrador do domínio | Renovação anual do `.com` |

Vale ter uma segunda pessoa da coordenação com acesso de dono a essas três contas, para o site não depender de uma pessoa só.
A chave do GitHub usada pelo painel é um segredo do Worker (`GITHUB_TOKEN`); como trocá-la está em `docs/PAINEL.md`.

## Rotina

| Quando | O quê |
| --- | --- |
| A cada evento | Cadastrar em Eventos, com descrição do cartaz se houver cartaz |
| Todo mês | Publicar as novidades; conferir se os próximos eventos estão certos |
| A cada semestre | Atualizar membros (entradas, saídas, vínculos) e publicações; rodar a conferência de links externos |
| Uma vez por ano | Renovar o domínio; atualizar as dependências (`npm outdated`) |

## Comandos

```
npm run build                 # gera o site em _site/
npm test                      # testes (estrutura, acessibilidade básica, links internos, painel)
npm run links                 # links internos quebrados (rodar depois do build)
npm run links -- --externos   # também testa os links para outros sites
```

## Acessibilidade

O que já está no site (revisão de dez/2026): contraste das cores dentro do mínimo (WCAG AA), contorno de foco visível em todos os fundos,
navegação por teclado no menu, no submenu e no calendário (o foco não se perde ao trocar de mês), textos alternativos nas imagens,
campos dos filtros com rótulo e aviso de resultado para leitores de tela, link "Pular para o conteúdo" e respeito a quem prefere menos animação.

Ao publicar conteúdo novo:

- toda imagem com informação (cartaz, banner) precisa de descrição no campo próprio do painel;
- títulos dentro do texto seguem a ordem (Título 2, depois Título 3), sem pular nível;
- links com texto que diga para onde levam ("Programação do V Colóquio", e não "clique aqui").

Pendente: testes automáticos no celular (`tests/mobile.test.js`) precisam do Playwright, que não está instalado.

## Medição de acesso (Cloudflare Web Analytics)

Sem cookies e sem identificar visitantes, por isso não precisa de aviso de cookies. Para ligar:

1. No painel da Cloudflare, abrir Web Analytics e adicionar o site `nietzschenocerrado.com`.
2. Escolher a instalação pelo trecho de JavaScript e copiar só o valor do `token`.
3. No painel do site, em Dados do site > Medição de acesso, colar o token e salvar.

Com o token preenchido, o site passa a carregar o script da Cloudflare e a página de privacidade mostra a seção sobre a medição.
Para desligar, basta apagar o token.

## Lista de e-mails para avisos

Sugestão: um grupo do Google Groups só para avisos (só a coordenação publica, qualquer pessoa pode pedir para entrar).
Depois de criado, colar o link da página do grupo em Dados do site > Lista de e-mails para avisos.
O convite aparece em Eventos (junto da assinatura do calendário) e em O grupo. Sem link, o convite não aparece.

## Pendências conhecidas

- Os cartazes do I e do II Colóquio ainda são carregados do site da UFG. Vale baixar os dois e subir pelo painel, na edição de cada colóquio.
- E-mail de contato próprio (`contato@nietzschenocerrado.com`) está em melhorias futuras; hoje o contato é o e-mail da coordenação.
- Os selos de acesso aberto das publicações foram marcados pelo tipo de link; vale conferir um por um.

## Levar o site para a UFG

O site é estático: o que o Eleventy gera em `_site/` funciona em qualquer servidor.

- `npm run build:ufg` gera o site para um subcaminho (ex.: `filosofia.ufg.br/nietzsche/`); mudar o subcaminho em `package.json` se for outro.
- Trocar `url` e `dominio` em `src/_data/site.json` para o novo endereço.

O que depende da Cloudflare e para de funcionar fora dela:

| Recurso | Fora da Cloudflare |
| --- | --- |
| Painel /admin (login por e-mail e ponte com o GitHub) | Não funciona. Edição passa a ser pelo GitHub, ou é preciso outro servidor para a ponte. |
| Níveis de permissão (administrador, editor, membro) | Não funciona (é parte do painel). |
| Subdomínio por membro | Não funciona; os perfis continuam em `/membros/<nome>/`. |
| Redirecionamento de `/agenda/` para `/eventos/`, de `www` e de `http` para `https` | Precisa ser refeito no servidor novo. |
| Cabeçalhos de segurança | Precisam ser refeitos no servidor novo. |
| Medição de acesso | Continua funcionando (é um script na página). |
| Calendário `.ics`, mapa do site, busca e filtros | Continuam funcionando. |
