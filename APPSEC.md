# Pelotas 03 | Revisão defensiva local

Base local cd7c4e9 e arquivos correspondentes do GitHub cecda93. A cópia de revisão não comprova o estado do site publicado. O patch inclui o trabalho anterior ainda sem commit. Não aplicar novamente na árvore já modificada.

## Ordem de implantação

1. Em homologação, configurar o mesmo REMINDERS_TOKEN aleatório de 32 bytes em hexadecimal no Worker e no segredo do GitHub Actions. Nunca incluir o valor no repositório. Coordenar a troca do Worker e do agendador. Testar uma execução manual e conferir o status antes de reativar a agenda. Impacto médio de disponibilidade em worker.js linha 51, que esperava GET enquanto guard.js linha 46 e o fluxo exigiam POST.
2. Fazer backup do D1. Aplicar migrations/001_guard.sql em uma cópia com schema.sql já instalado. Os índices e a tabela de limites são aditivos. Validar a versão anterior do Worker e do agendador juntos em caso de reversão.
3. Rodar npm ci, npm run build e npm test em uma cópia isolada com Node 24. O build recria dist. Verificar Google, Apple, recuperação, push, anexos e CSP em homologação antes do deploy. Não usar dados reais em testes.
4. Para habilitar o hook com Python 3, conferir se já há hooks locais antes de usar git config --local core.hooksPath .githooks. Em CI usar python3 scripts/check-secrets.py --history com histórico completo. Revisar manualmente alertas sem registrar valores. Para atualização usar npm outdated, npm update --dry-run e depois npm update com o nome do pacote revisado. Conferir o diff do lockfile e repetir npm audit e testes. Evitar atualizações forçadas.

## Cobertura e pendências

- D1 usa SQLite. O Worker aplica autorização. A migração não cria RLS. As tabelas encontradas nas declarações estáticas incluem chapter, pending, council03, p03_admins, revisions, weekly_backups, attachments, rules, ai_settings, ai_usage, sessions, consumed, portal_passwords, mail_codes, login_limits, p03_devices, p03_notices, p03_push_keys, p03_sent, p03_tests e p03_trash. Falta comparar com o esquema implantado e validar todos os papéis por operação. test.mjs linhas 112–147 e 689 em diante cobrem visibilidade financeira, chamada, duas sessões e operações administrativas.
- Nenhuma rotação motivada pelos padrões encontrados. O scanner é heurístico e ignora binários, arquivos ignorados e históricos indisponíveis. Nenhum achado do npm audit. Conferir bibliotecas distribuídas manualmente em public separadamente. Não houve comprovação de procedência de todos os pacotes.
- guard.js linhas 18–90 cobre origem, tamanho, formato e cotas específicas. Não equivale a schemas completos para cada operação. auth.js linha 6 define atributos de cookie. worker.js linhas 27–36 trata headers. Conferir expiração, rotação e configurações externas em homologação.
- app/api/cloud.js separa instruções e conteúdo. As respostas continuam sendo dados não confiáveis. Manter revisão humana para publicação e operações destrutivas.
- app/api/route.ts linhas 273–311 usa revisão e lote D1. guard.js linhas 91 em diante valida valores e mensalidades. Impacto baixo de robustez corrigido na linha 95 para entradas nulas. Falta validar todas as regras contábeis e concorrência no D1. Nenhum webhook de pagamento identificado no código consultado.
- Nenhum manifesto MCP, skill ou agente identificado na árvore versionada. Escopos OAuth e permissões de serviços externos não foram inspecionados. Restringir acesso ao repositório e ao ambiente necessário e exigir aprovação humana para exclusões e deploys.

## Verificação complementar

- O teste de lote simula uma falha na segunda operação e verifica que a primeira foi desfeita. O adaptador de teste usa savepoints locais. O Worker continua usando DB.batch.
- guard.js valida formatos de mensagens push, perguntas, documentos, calendário, resumos e configuração do provedor. Os testes também verificam os atributos dos cookies.
- .github/workflows/verificacao.yml usa acesso de leitura, sem persistir credenciais do checkout. A instalação das dependências desativa scripts de instalação. O teste remoto depende da disponibilidade do GitHub Actions.
- As prioridades média e baixa acima referem-se à disponibilidade e robustez da cópia de trabalho. Nenhuma classificação de segurança de produção foi atribuída.
