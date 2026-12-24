# Demo

Versão estática do TelecomPlanner: as telas são as mesmas do sistema, e
`mock-api.js` responde a API no navegador com dados fictícios.

Para gerar de novo, com o app rodando e populado (`php artisan db:seed`):

    python3 scripts/build-demo.py

Para abrir localmente, basta abrir `demo/index.html` no navegador.
O script de geração usa o `esbuild` (via `npx`).
