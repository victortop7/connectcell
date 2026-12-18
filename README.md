# Connect Mobile (exemplo)

Sistema de gestão e chat ao vivo, pensado para celular. HTML, CSS e JS puros, sem build.
Dados de exemplo ficam no navegador (localStorage). As conversas "ao vivo" são simuladas.

## Telas
- Painel: KPIs, leads por dia, funil, conversas que precisam de atenção
- Conversas: lista com busca e filtros, chat com modo Automático / Humano / Desligado
- Clientes: funil em 5 etapas, troca de etapa pelo celular
- Gestão: automação, horário, equipe, botão para simular cliente chamando

## Rodar local
    npx serve public

## Deploy
GitHub Pages: Settings > Pages > branch main, pasta raiz.
Cloudflare: Workers & Pages > Connect to Git, deploy command `npx wrangler deploy` (config em wrangler.jsonc, site em public/).

## Próximo passo (versão real)
Trocar o motor simulado por: Pages Functions em /functions/api, D1 para contatos e mensagens,
webhook do uazapi para receber mensagens e polling/WebSocket (Durable Object) para o ao vivo.
