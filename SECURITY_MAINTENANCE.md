# Manutenção defensiva de dependências — 9 de dezembro de 2026

## Origem e isolamento

- Remoto oficial: https://github.com/imsamuelcovalero/web-scraper.git. `git ls-remote --symref` confirmou `main` em `02e09a45fcc3ca37a54c1b4465c7ad56d1ca01b4`.
- Checkout original: `/mnt/dados-linux/outros/testes-tecnicos/web-scraper`, remoto origin SSH correspondente; estava limpo em `5cea597882c43aae4b77614e46a42689fe657f24`, ancestral da main oficial (merge-base igual ao HEAD original). Foi preservado sem alterações.
- Trabalho isolado: `/mnt/dados-linux/outros/Freelances/web-scraper-security`, clone oficial na branch `security/dependency-maintenance-2026-12-09`.
- Project-Private-Media e portfólio não foram alterados. Nada foi enviado ao GitHub: sem push, PR, merge ou deploy. Um commit local reúne as alterações para revisão.

## Inventário conferido e correções

| Dependência | Lockfile inicial | Lockfile final |
|---|---:|---:|
| axios | 1.6.2 | 1.22.0 |
| mysql2 direto | 3.6.5 | 3.26.4 |
| mysql2 via mysqldump | 2.3.3 | removido |
| mysqldump npm | 3.2.0 | removido |
| sequelize | 6.35.1 | 6.37.8 |
| puppeteer | 21.5.2 | 26.1.0 |
| inquirer | 9.2.12 | 9.3.8 |

As transitivas foram atualizadas dentro das faixas compatíveis. Node >=22.12.0 agora é requisito (validado em 22.17.1/npm 10.9.2). Puppeteer 26 usa `headless: true`; os instaladores foram executados com --ignore-scripts/PUPPETEER_SKIP_DOWNLOAD, portanto não baixaram nem executaram Chrome.

O Sequelize permanece na série estável 6. A versão 6.37.8 corrige o advisory de JSON cast; seu pin de uuid 8 mantinha um advisory moderado. Um override **restrito ao Sequelize** para uuid ^11.1.1 resolve uuid 11.1.1. Conferidas as chamadas v1/v4 do ORM e testada a geração/validação real de defaults UUIDV1 e UUIDV4 sem banco. Não foi usado o downgrade para Sequelize 3 sugerido automaticamente por npm audit.

Jest 29 e a antiga cadeia ESLint/Airbnb foram substituídos pelo runner nativo do Node e ESLint 10 com configuração flat. Os testes originais conectavam a MySQL e acessavam o site externo; foram reescritos para fixtures, mocks e bloqueio de rede.

## Exportação SQL e compatibilidade

O pacote npm mysqldump 3.2.0 era a origem da segunda cópia mysql2 2.3.3. O registro consultado não oferecia versão posterior desse pacote. Atualizar somente o mysql2 direto deixaria essa cadeia vulnerável.

A exportação agora usa o **executável mysqldump do cliente MySQL oficial** via spawn, sem shell. É um requisito externo para as opções 2 e 4. Usa MYSQL_HOST, MYSQL_PORT, MYSQL_USER, MYSQL_PASSWORD e MYSQL_DB, em vez de fixar localhost/root/web-scraper-db. Configuração privada em diretório temporário, arquivo com modo 0600, senha fora dos argumentos; configurações de login herdadas não são propagadas. O stdout vai para arquivo temporário no diretório de destino e só substitui a saída final após sucesso. Falhas removem os temporários e preservam o dump anterior. Erros não registram credenciais nem stderr do servidor.

O dump usa --databases e inclui criação/seleção do banco. Exige permissões adequadas do usuário MySQL e cliente compatível com o servidor. Não equivale a uma implementação própria de serialização SQL e não depende do mysql2 do npm para exportar.

## Entrada e execução

- `npm start` continua abrindo o menu Inquirer, mas não cria/conecta a banco antes de saber a ação. Cancelar e gerar JSON sem banco não precisam de MySQL.
- `npm start -- --action 1` a `6` permite execução não interativa; argumentos inválidos falham antes de carregar scraper/banco.
- Apenas a opção 1 cria o banco; `npm run db:create` está disponível separadamente. Nome e porta configurados são respeitados e a conexão é fechada em sucesso/erro.
- A sincronização é aguardada e usa sync() sem force:true: não apaga tabelas existentes. Dados existentes são preservados; reexecutar raspagem pode acrescentar registros.
- As operações de raspagem são aguardadas; navegador é fechado em finally. Erros de exportação propagam para a CLI, que sai com código não zero, em vez de informar sucesso silencioso.
- Saídas JSON/SQL mantêm os nomes anteriores. O contrato JSON e a relação de opções HDD foram verificados com dados normais sintéticos.
- A base declarada do Dockerfile passou de Node 20 para Node 22/bookworm. O Dockerfile histórico continua sem validação de build/execução; as dependências de sistema antigas podem exigir manutenção se esse caminho for retomado.

## Resultado de validação

- Auditoria completa inicial: **59 pacotes vulneráveis** (5 críticos, 20 altos, 31 moderados, 3 baixos).
- Auditoria completa final: **0 vulnerabilidades conhecidas**, incluindo desenvolvimento; evidência versionada em `maintenance/audit-after.json`.
- `npm ci --ignore-scripts --no-audit` com PUPPETEER_SKIP_DOWNLOAD=true: passou; dependências foram reinstaladas pelo lockfile.
- `npm test`: **14 testes passaram**. Inclui criação de banco com driver simulado, defaults UUID do Sequelize real, coleta com browser simulado, formatos JSON, erro/fechamento do browser, dump com binário simulado, permissões/limpeza dos arquivos, preservação de saída anterior e falha com cliente ausente.
- As **seis opções foram testadas pela entrada real npm start** em diretório descartável, com preload de modelos/driver/navegador sintéticos e executável mysqldump fixture. Os processos de teste bloqueiam conexões reais de rede. Arquivos produzidos são removidos ao final.
- `npm start` interativo real também foi aberto, navegando até **6) Cancelar**, que encerrou com código 0 sem conexão ao banco ou ao site.
- `npm run lint`: passou, zero erros; dois avisos preexistentes de diretivas desnecessárias nos scripts históricos src/index0.js e src/index1.js.
- `git diff --check`: passou.

Não há etapa de build para esta CLI. A verificação de sintaxe/execução é coberta pelo runner Node, lint e testes de entrada. Logs de execução e inventário histórico ficam locais, ignorados pelo Git; comandos reproduzíveis estão em maintenance/README.md.

## Limites e risco residual

Não executei o scraper contra Lenovo/webscraper.io, não reproduzi vulnerabilidades, não usei credenciais/dados/banco reais e não fiz operações de rede nos testes. Não foram confirmados seletores atuais do site externo, lançamento de Chrome real com Puppeteer 26, conexão/inserção em MySQL real, binário oficial mysqldump com servidor real ou restauração do SQL. Os testes do exportador usam stdout e códigos de saída sintéticos, não provam compatibilidade com todos os servidores/versões.

O audit não cobre vulnerabilidades de Chrome, MySQL, mysqldump ou imagem Docker instalados fora do npm, nem constitui auditoria de segurança de toda a aplicação. Há deprecações de transitivas (por exemplo, dottie), sem advisory atual reportado. O override UUID deve ser reavaliado quando o Sequelize atualizar sua dependência.

## Referências consultadas

- https://github.com/advisories/GHSA-fpw7-j2hg-69v5 (mysql2 <3.9.4; outras correções posteriores consideradas pelo audit).
- https://github.com/advisories/GHSA-6457-6jrx-69cr (Sequelize corrigido em 6.37.8).
- https://github.com/advisories/GHSA-w5hq-g745-h8pq (uuid corrigido na série 11 em 11.1.1).
- https://dev.mysql.com/doc/refman/8.4/en/mysqldump.html (cliente oficial e requisitos de dump).
- Metadados públicos npm de axios, mysql2, Sequelize, Puppeteer, Inquirer e mysqldump foram consultados antes da escolha das versões.
