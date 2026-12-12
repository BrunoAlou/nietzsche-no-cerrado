---
layout: layouts/pagina.njk
title: Privacidade
intro: O que este site registra sobre quem o visita, o que não registra e como pedir mudanças nos dados de um perfil.
permalink: /privacidade/
---
## O que o site não faz

O site não usa cookies de rastreamento, não exibe anúncios e não pede cadastro para ser lido. As fontes são servidas pelo próprio site, sem nada carregado do Google, e nenhuma página carrega conteúdo de redes sociais. Os cartazes do I e do II Colóquio são exibidos a partir do site da UFG.

## Hospedagem

O site fica na Cloudflare, que, como qualquer serviço de hospedagem, recebe dados técnicos de cada acesso (como o endereço IP e o navegador usado) para entregar as páginas e proteger o site contra ataques. Esses dados ficam com a Cloudflare, sob a política de privacidade dela, e o grupo não os usa para identificar ninguém.

{% if site.medicao.cloudflare_token %}
## Medição de acesso

Para saber quais páginas são mais lidas, o site usa o Cloudflare Web Analytics, que conta as visitas de forma agregada (páginas vistas, país, tipo de aparelho), sem cookies e sem identificar quem visita.
{% endif %}

## Links para outros sites

Os links para o Google Meet, o Facebook, o Currículo Lattes, periódicos e outras páginas levam a sites com regras próprias de privacidade.

## Painel de edição

A área de edição (/admin) é usada só pela coordenação e pelos membros com acesso. Para entrar, a pessoa recebe um código por e-mail, e o login grava um cookie de sessão necessário para o painel funcionar.

## Dados dos membros

Os perfis da página [Membros](/membros/) mostram o que cada membro enviou ao grupo pelo formulário de cadastro: nome, foto, vínculo, e-mail, Currículo Lattes, interesses de pesquisa e apresentação. Qualquer membro pode pedir, a qualquer momento, para corrigir, atualizar ou retirar o próprio perfil, conforme a Lei Geral de Proteção de Dados (Lei nº 13.709/2018).

## Contato

Pedidos e dúvidas sobre privacidade vão para a coordenação do grupo, pelo e-mail [{{ site.contato.email }}](mailto:{{ site.contato.email }}).

*Atualizada em dezembro de 2026.*
