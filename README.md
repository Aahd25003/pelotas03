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

## Operação do portal

- A página inicial usa a ilustração local do Paço Municipal. O cache do aplicativo inclui os símbolos do Capítulo e os arquivos de interface. A consulta aos dados dos membros continua exigindo conexão.
- O primeiro acesso autenticado do mês gera as mensalidades. Os acessos seguintes incluem novos membros ativos elegíveis. A lista interna feeProcessed é renovada a cada mês para respeitar exclusões feitas pela tesouraria após o processamento. Na migração de uma base que já fechou o mês sem essa lista, confira as isenções manuais antes de ativar a cobrança. O valor inicial é R$ 10,00 a partir de fevereiro de 2027.
- O Worker executa o backup semanal e a verificação de lembretes em cada execução agendada. Em Workers com Cron Triggers, configure um disparo a cada dez minutos, por exemplo `*/10 * * * *`. O envio ocorre entre 9h e 19h de Brasília, em lotes de até dez aparelhos. Em Pages sem Cron Trigger, mantenha um agendador externo para GET /reminders. O repositório sozinho não ativa o serviço.
- Para testar, use Node 24, compile antes de executar npm test e configure apenas dados fictícios. As verificações locais incluem admissões tardias, pagamentos manuais, exclusões, pausa, recursos offline, agenda, notificações simuladas e documentos.
