# Capítulo Pelotas nº 03

Portal de gestão com React, Cloudflare Pages, D1 e login Google. Cópia para revisão reconstruída a partir do pacote anterior à publicação, com o ajuste visual do botão Google. O e-mail administrativo e o ID do Google ficam em variáveis de ambiente. Nenhum dado de produção é necessário para os testes.

## Revisão local

Use Node.js 24 e execute na raiz do projeto

```sh
npm ci
npm run build
npm test
```

Os testes usam SQLite local e credenciais simuladas. A compilação gera o frontend e o Worker em dist/. Para integração, crie um banco D1 isolado com schema.sql e vincule-o como DB. Configure GOOGLE_CLIENT_ID com um cliente de teste e ADMIN_EMAIL com o e-mail do responsável pelo ambiente. A IA usa AI_CONFIG_KEY. Nunca use o banco de produção em testes.

## Por onde começar

- google.jsx e auth.js implementam login e sessão.
- worker.js e app/api/route.ts processam requisições e permissões.
- app/permissions.js e app/api/portal.js controlam acesso e operações.
- app/api/weekly.js gerencia as cópias semanais.
- app/page.jsx contém a interface principal.

Revise especialmente a aprovação de membros, as permissões financeiras e os vínculos de contas migradas. A publicação em produção é separada deste repositório.
