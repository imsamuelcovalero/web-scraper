# Evidências de manutenção

O relatório principal fica em [SECURITY_MAINTENANCE.md](../SECURITY_MAINTENANCE.md).

`audit-after.json` registra o resultado completo de `npm audit` em 2026-12-09: zero vulnerabilidades conhecidas. Logs, inventário inicial e materiais temporários ficam locais, ignorados pelo Git.

Reproduzir sem credenciais reais:

```sh
PUPPETEER_SKIP_DOWNLOAD=true npm ci --ignore-scripts --no-audit
npm test
npm run lint
npm audit
```

`npm test` bloqueia conexões de rede e testa a CLI com fixtures e um executável SQL sintético. Nenhum browser ou banco real é necessário para os testes.
