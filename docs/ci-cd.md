# CI/CD e migrações de produção

A pipeline deste repositório separa verificação e deploy. O GitHub Actions testa cada push e pull request. O deploy continua sendo feito pela integração nativa da Railway ou do Render, que já observa o branch conectado e reconstrói o serviço a cada commit. Essa divisão evita guardar um token de plataforma no GitHub e mantém o histórico de deploys no painel de cada serviço.

## O que o workflow de CI verifica

O arquivo `.github/workflows/ci.yml` roda em pushes para `main` e branches `codex/**`, além de pull requests. Ele sobe um PostgreSQL 16 como serviço do job e executa, nesta ordem: instalação com lockfile congelado, `pnpm run typecheck`, build de produção, migração do banco e smoke test em `/api/healthz`.

O build usa `BASE_PATH=/ PORT=3000 pnpm run build:deploy`. Essas variáveis são necessárias porque o `vite.config.ts` encerra o processo quando elas faltam. O `--prod=false` mantém Vite, TypeScript e drizzle-kit disponíveis mesmo quando o ambiente define `NODE_ENV=production`.

A migração roda contra um banco descartável. Isso prova que os arquivos SQL aplicam do zero antes de qualquer deploy. O smoke test inicia o servidor compilado e espera a saúde responder. Se o servidor não subir, o job falha antes de a plataforma receber o commit.

## Como ativar o deploy automático

### Railway

1. Abra o projeto vazio, selecione o serviço web e conecte o repositório pelo GitHub.
2. Confirme o branch de deploy e o diretório raiz do repositório.
3. Ative a opção que aguarda o CI antes de deployar, quando disponível no plano, ou mantenha o autodeploy e use o status do GitHub como gate.
4. Cadastre as variáveis no serviço. O `DATABASE_URL` deve referenciar o serviço PostgreSQL pela sintaxe `${{Postgres.DATABASE_URL}}`.

A Railway reconstrói o serviço a cada push no branch conectado. O `railway.json` define build, start e health check, então não é preciso configurar comandos no painel.

### Render

1. Aplique o `render.yaml` pelo fluxo de Blueprint.
2. Confirme o branch e preencha os valores marcados como `sync: false`.
3. Mantenha o autodeploy ligado nas configurações do serviço.

O Render também reconstrói a cada push. O workflow `deploy-render.yml` é uma alternativa opcional para quando você quiser que o GitHub Actions dispare o deploy por um deploy hook. Ele só executa se a variável de repositório `DEPLOY_TARGET` for `render` e o secret `RENDER_DEPLOY_HOOK_URL` estiver configurado. Sem esses dois valores, o job é ignorado.

Para configurar o hook:

1. No Render, abra o serviço, vá em **Settings → Deploy Hook** e copie a URL. Ela é secreta.
2. No GitHub, abra **Settings → Secrets and variables → Actions → New repository secret**, crie `RENDER_DEPLOY_HOOK_URL` e cole a URL.
3. Na aba **Variables**, crie `DEPLOY_TARGET` com o valor `render`.
4. O workflow acompanha `main` e branches `codex/**`. Se o serviço do Render acompanha outro branch, ajuste `on.push.branches` e o branch configurado no serviço.
5. Faça um push ou execute o workflow manualmente. O hook aceita `GET` ou `POST`; `200` inicia o deploy, `202` enfileira e `401` indica chave inválida.

O hook só dispara o deploy; ele não executa uma migração separada. No Render Free, a migração continua no `start:deploy`.

## Ordem de um deploy seguro

1. O push dispara o CI.
2. O CI instala, tipa, compila, migra um banco vazio e testa a saúde.
3. A plataforma reconstrói o serviço com o mesmo código.
4. O comando `start:deploy` aplica as migrações pendentes e inicia o servidor.
5. O health check em `/api/healthz` libera o tráfego para a nova versão.
6. Se o build ou o start falhar, a plataforma mantém a versão anterior no ar.

Em um serviço com uma única instância, a migração no start é suficiente. Com várias réplicas, mova a migração para um passo separado, como o pre-deploy da Railway, para evitar duas instâncias aplicando a mesma migração ao mesmo tempo.

## Migrações Drizzle neste projeto

As migrações ficam em `lib/db/drizzle` e são geradas com `pnpm db:generate`. O arquivo SQL e o diretório `meta` precisam ser commitados. A aplicação usa `pnpm db:migrate`, que executa `drizzle-kit migrate`.

Não use `drizzle-kit push` em produção. O push compara o schema diretamente com o banco e pode remover colunas sem um arquivo revisável. Use push apenas no desenvolvimento local, quando ainda não há dados importantes.

Uma mudança segura costuma ocupar dois deploys. No primeiro, adicione a coluna como opcional e faça o backfill. No segundo, adicione a restrição e passe a usá-la. Assim o código antigo continua funcionando enquanto a nova versão sobe.

## Migrações Prisma

O projeto atual não usa Prisma, mas o fluxo equivalente é `prisma migrate deploy`. Migrações são criadas com `prisma migrate dev --name <mudanca>` no desenvolvimento e commitadas em `prisma/migrations`.

Nunca rode `prisma migrate dev`, `prisma db push` ou `prisma migrate reset` contra produção. O comando de produção é sempre `prisma migrate deploy`. Gere o client durante o build com `prisma generate` e garanta que ele esteja disponível no runtime.

No CI, valide a consistência entre schema e migrações com `prisma migrate diff --from-migrations ./prisma/migrations --to-schema-datamodel ./prisma/schema.prisma --exit-code`. Um código de saída diferente de zero indica que o schema mudou sem uma migração correspondente.

Para renomear colunas sem quebrar o código antigo, use o padrão expandir e contrair: crie a nova coluna, copie os dados, faça o código ler as duas, remova a antiga em um deploy posterior. `prisma migrate resolve --applied` serve apenas para marcar uma migração aplicada manualmente; não use para pular uma mudança real.

## Rollback e backup

Migrações destrutivas precisam de backup ou de recuperação point-in-time confirmada antes do deploy. O rollback de schema raramente é seguro depois que a nova versão gravou dados. Prefira uma migração compensatória, que corrige o problema para frente, em vez de restaurar o schema antigo.

No Render Free, o PostgreSQL expira em 30 dias e não tem backup. No Railway, configure um volume ou um banco gerenciado com backup conforme o plano. Antes de uma mudança grande, exporte um dump com `pg_dump` e teste a migração em uma cópia.

## Secrets e variáveis do GitHub

No GitHub, configure apenas o necessário para o workflow opcional:

- `RENDER_DEPLOY_HOOK_URL`, como secret do repositório.
- `DEPLOY_TARGET=render`, como variable do repositório, quando quiser ativar o workflow do Render.

Os segredos da aplicação ficam na Railway ou no Render, nunca no GitHub Actions. O CI usa valores descartáveis e não precisa das chaves reais de Fish, OpenAI ou do agente local.

## Quando o CI falhar

Uma falha de tipo interrompe o deploy antes da plataforma. Uma falha de migração normalmente indica SQL inválido ou uma migração aplicada fora de ordem. Uma falha no smoke test indica que o servidor não iniciou, quase sempre por variável obrigatória ausente ou caminho do frontend errado. Corrija no branch e faça um novo push; a plataforma só recebe o código depois que o job passar, quando o gate de CI está ativo.
