# Deploy do J.A.R.V.I.S. no Railway e no Render

O projeto agora está preparado para rodar como **um único serviço**: o Express publica a API em `/api` e serve o painel compilado pelo Vite na mesma origem. Essa escolha resolve o requisito que faltava para sair do Replit. As chamadas do painel continuam em caminhos relativos (`/api/...`), e os cookies de sessão e a proteção CSRF funcionam sem CORS e sem domínios separados.

O código está no branch `codex/fish-audio-agent-port`. O branch `main` não foi alterado. A configuração foi validada localmente com PostgreSQL real, build de produção, login e proxy do Vite. Ainda falta apenas conectar uma conta Railway ou Render para executar o deploy de fato.

## O que foi preparado no código

O `artifacts/api-server/src/app.ts` passou a servir `artifacts/jarvis/dist/public`, com fallback para as rotas do painel (`/chat`, `/training`, `/insights`). Rotas desconhecidas de `/api` continuam respondendo JSON, nunca o `index.html`. O Express também confia no primeiro proxy (`trust proxy`), porque Railway e Render terminam o HTTPS antes de encaminhar a requisição.

A verificação de CSRF agora aceita a origem do próprio host da requisição. Antes, em produção, um POST do navegador só passava se `APP_ORIGIN` estivesse configurado com o domínio exato. Isso permitia bloquear o login depois de um deploy com domínio novo. O domínio gerado pela plataforma passa a funcionar sem configuração extra, e uma origem externa continua recebendo 403.

O cliente OpenAI deixou de derrubar o servidor quando a integração do Replit não existe. Ele aceita `OPENAI_API_KEY` com a API oficial e, sem nenhuma chave, inicia normalmente. Nesse caso o chat de texto fica indisponível, mas o painel, a autenticação e a conversa por voz Fish continuam funcionando. A voz Fish já era independente do modelo de texto.

O Vite ganhou proxy de `/api` para a API local. Em desenvolvimento, o painel roda em `http://localhost:5173` e encaminha as chamadas para `http://127.0.0.1:3000`, mantendo cookies na mesma origem.

O banco ganhou migrações versionadas em `lib/db/drizzle`. A migração inicial cria as oito tabelas do projeto. O comando de produção aplica a migração antes de iniciar o servidor, o que resolve o primeiro deploy em uma base vazia sem depender de acesso ao shell da plataforma.

Os arquivos novos de operação são `railway.json`, `render.yaml`, `docker-compose.yml`, `.env.example`, `.nvmrc` e `scripts/local-db.sh`. O `.gitignore` agora ignora `.env` e `.env.*`, mantendo apenas o modelo `.env.example` versionado.

## Teste local com PostgreSQL

Pré-requisitos: Node.js 22.12 ou superior (24 é o alvo do deploy), pnpm e Docker Desktop. O PostgreSQL local usa a imagem `postgres:16-alpine` definida no `docker-compose.yml`.

1. Suba o banco com `./scripts/local-db.sh up` ou `docker compose up -d db`. O script espera o banco responder antes de terminar.
2. Crie o arquivo local com `cp .env.example .env`. No Windows, copie o arquivo pelo Explorer ou use `Copy-Item .env.example .env`.
3. Gere o segredo de sessão com `openssl rand -hex 32` e cole em `SESSION_SECRET`. No PowerShell, use `[Convert]::ToHexString((1..32 | ForEach-Object { Get-Random -Maximum 256 }))`.
4. Defina `JARVIS_OWNER_PASSWORD` com pelo menos 16 caracteres. Senhas menores mantêm o painel bloqueado, porque o servidor exige esse mínimo.
5. Instale as dependências com `pnpm install` e aplique o esquema com `pnpm db:migrate`.
6. Compile e inicie no modo de produção local com `BASE_PATH=/ PORT=3000 pnpm run build:deploy` e depois `pnpm start`. O `start` lê o `.env` automaticamente e o painel fica em `http://localhost:3000`.
7. Entre com a senha proprietária. O painel abre o HUD, e o botão de conversa Fish aparece conforme a integração já existente.

Para desenvolver com recarga automática, mantenha a API em um terminal com `pnpm --filter @workspace/api-server run dev` e o Vite em outro com `PORT=5173 BASE_PATH=/ pnpm --filter @workspace/jarvis run dev`. O endereço é `http://localhost:5173`, e o proxy encaminha `/api` para a porta 3000.

A conversa por voz só pode ser testada com `FISH_API_KEY` e `FISH_AGENT_ID` no `.env` local. A chave deve ser a nova, gerada no Fish Audio, nunca a que foi enviada no chat. Sem a chave, o endpoint responde 503 com uma mensagem clara, e o restante do painel continua utilizável.

O Docker não estava disponível no ambiente de validação, então o teste foi feito com PostgreSQL 16 instalado nativamente, usando o mesmo banco, usuário e senha do `docker-compose.yml`. O script e o compose seguem o mesmo formato, mas devem ser executados na sua máquina para confirmar o Docker Desktop.

## Deploy no Railway

A Railway aceita monorepos pnpm e permite definir um comando de build e outro de start por serviço [1]. O `railway.json` na raiz já define os dois. O projeto deve ser criado como **Empty Project**, e não pelo importador automático de monorepo, porque o importador cria um serviço por pacote e o J.A.R.V.I.S. precisa de um único serviço para manter frontend e API na mesma origem.

1. No painel da Railway, crie um projeto vazio e adicione um serviço com a opção de repositório GitHub.
2. Conecte o repositório do J.A.R.V.I.S. e selecione o branch `codex/fish-audio-agent-port`.
3. Confirme que o diretório raiz do serviço é a raiz do repositório (`/`). O `railway.json` é lido a partir dela.
4. Adicione um banco PostgreSQL pelo botão de novo serviço. A Railway oferece PostgreSQL como banco gerenciado, e o plano Free permite um projeto com até três serviços [3].
5. No serviço web, abra a aba Variables e cadastre as variáveis da lista abaixo. A variável `DATABASE_URL` deve referenciar o banco pela sintaxe da Railway, por exemplo `${{Postgres.DATABASE_URL}}` [2].
6. Em Settings, confirme o comando de build e o comando de start definidos pelo `railway.json`. Gere o domínio público em Settings, Networking, Generate Domain.
7. Faça o deploy e acompanhe os logs. O primeiro boot aplica a migração e depois inicia o servidor.

Variáveis necessárias no serviço web:

- `DATABASE_URL`: conexão do PostgreSQL, referenciando o serviço de banco.
- `SESSION_SECRET`: string aleatória longa, usada para assinar os cookies.
- `JARVIS_OWNER_PASSWORD`: senha do painel, com 16 caracteres ou mais.
- `NODE_ENV`: `production`.
- `FISH_AGENT_ID`: `1a7d7c10635d42d19d8cc8a911f12621`.
- `FISH_API_KEY`: chave nova do Fish Audio, cadastrada apenas na plataforma.
- `OPENAI_API_KEY`: opcional, habilita o chat de texto com a API oficial.
- `APP_ORIGIN`: opcional. O mesmo-host já é aceito, mas pode receber `https://${{RAILWAY_PUBLIC_DOMAIN}}` para restringir explicitamente.

A plataforma injeta `PORT`, e o servidor exige essa variável. Não fixe outra porta no painel. O `railway.json` já passa `PORT=3000` apenas para o build do Vite, que também exige a variável.

O plano Free custa US$ 0, inclui US$ 5 de uso por mês e suspende o serviço após 5 a 10 minutos sem tráfego de saída, acordando na requisição seguinte [3]. A primeira visita depois da pausa pode demorar. O plano Hobby custa US$ 5 de mínimo e mantém o serviço ligado, com os mesmos US$ 5 de uso incluídos [4]. Para um assistente que precisa responder a comandos de voz sem espera, o Hobby é a opção mais coerente.

## Deploy no Render

O Render também aceita monorepos, com diretório raiz e filtros de build por serviço [5]. Serviços Node e Express usam um comando de build e outro de start, do mesmo modo que o projeto já executa localmente [6]. O `render.yaml` na raiz descreve o serviço web e o PostgreSQL no formato de Blueprint. O serviço usa o runtime Node e o comando de start aplica a migração antes de subir a API.

1. No Dashboard do Render, escolha New e depois Blueprint.
2. Conecte o repositório e selecione o branch `codex/fish-audio-agent-port`.
3. Confirme o arquivo `render.yaml`. O Render cria o serviço `jarvis` e o banco `jarvis-db` na região `oregon`.
4. Preencha os valores pedidos para `JARVIS_OWNER_PASSWORD`, `FISH_API_KEY` e `OPENAI_API_KEY`. O `SESSION_SECRET` é gerado automaticamente, e o `DATABASE_URL` vem do banco criado pelo Blueprint. Valores marcados como secretos ficam no painel de ambiente do serviço, não no repositório [7].
5. Aplique o Blueprint. O primeiro deploy baixa as dependências, compila o painel e a API, aplica a migração e inicia o serviço.
6. Abra a URL `onrender.com` gerada. O login deve funcionar com a senha proprietária.

Variáveis configuradas pelo Blueprint:

- `NODE_VERSION`: `24`, para alinhar o build com o Node do projeto; o Render resolve a versão por essa variável, pelo `.nvmrc` ou pelo campo `engines` [11].
- `NODE_ENV`: `production`.
- `BASE_PATH`: `/`.
- `SESSION_SECRET`: gerado pelo Render.
- `JARVIS_OWNER_PASSWORD`: solicitado no momento da criação, com 16 caracteres ou mais.
- `DATABASE_URL`: conexão do banco `jarvis-db`.
- `FISH_AGENT_ID`: `1a7d7c10635d42d19d8cc8a911f12621`.
- `FISH_API_KEY`: solicitado no momento da criação.
- `OPENAI_API_KEY`: opcional, solicitado no momento da criação.

O Render injeta `PORT`; não defina outro valor. O comando de pré-deploy do Render só está disponível em serviços pagos [10], por isso a migração roda no start. Isso funciona no plano Free, mas exige que o `drizzle-kit` esteja instalado no build. O `render.yaml` instala as dependências com `--prod=false` justamente para manter as ferramentas de build e migração disponíveis.

O serviço Free tem 512 MB de RAM e é suspenso após 15 minutos sem tráfego, com cerca de um minuto para acordar [8]. O banco PostgreSQL Free expira 30 dias após a criação, com 14 dias de carência para migrar para um plano pago [8]. O serviço pago de 512 MB começa em US$ 7 por mês [9]. O Render Free não oferece shell nem jobs avulsos [8], então qualquer ajuste manual no banco precisa ser feito por um script ou por uma máquina local conectada ao banco.

## Qual plataforma escolher

Para testar sem custo imediato, o Render Free entrega o caminho mais curto, com Blueprint versionado e banco criado junto. A desvantagem é o banco expirar em 30 dias e o serviço dormir. Para manter o J.A.R.V.I.S. disponível como assistente, a Railway Hobby é a escolha mais equilibrada: US$ 5 de mínimo, serviço sempre ligado e banco PostgreSQL sem prazo de expiração no plano.

O código não precisa mudar entre as duas opções. A diferença fica nos arquivos de configuração, que já estão prontos, e nas variáveis cadastradas em cada painel.

## Segurança e pendências

A chave Fish enviada anteriormente no chat deve ser revogada no Fish Audio e substituída por uma nova. Ela nunca deve voltar ao chat, ao código ou ao GitHub. Cadastre o novo valor diretamente na aba de variáveis da Railway ou no campo do Blueprint do Render. O `.env` local também não pode ser versionado; o `.gitignore` agora cobre esse arquivo [12].

A senha proprietária precisa ter 16 caracteres ou mais. O `SESSION_SECRET` deve ser aleatório e diferente entre ambientes. O `FISH_AGENT_ID` é um identificador público e pode ficar no `render.yaml`; a chave não pode.

O deploy real depende de autorizar uma conta Railway ou Render. Assim que o acesso estiver disponível, os passos acima podem ser executados e validados no domínio público. O branch `main` permanece sem essas mudanças até você decidir fazer o merge.

## O que foi validado

O build de produção compilou a API e o painel com `BASE_PATH=/ PORT=3000 pnpm run build:deploy`. O `pnpm run typecheck` passou em todos os pacotes. A migração criou as oito tabelas no PostgreSQL 16 local. O servidor compilado respondeu 200 em `/api/healthz`, em `/` e em `/chat`, com o título do painel. O login com `Origin` do mesmo host retornou 200 e criou o cookie de sessão, e o HUD autenticado retornou 200. Um login com origem externa retornou 403. Uma rota de API inexistente, autenticada, retornou 404 em JSON. O proxy do Vite encaminhou saúde, sessão, login e HUD corretamente. A rota Fish sem chave retornou 503 com a mensagem esperada. O comando `pnpm run start:deploy` aplicou a migração e iniciou o servidor na porta configurada. Os arquivos `railway.json` e `render.yaml` passaram na validação de sintaxe e de campos obrigatórios.

## Referências

[1]: https://docs.railway.com/deployments/monorepo "Railway Docs: Deploying a Monorepo"
[2]: https://docs.railway.com/variables/reference "Railway Docs: Variables Reference"
[3]: https://docs.railway.com/pricing/free-plan "Railway Docs: Free Plan"
[4]: https://railway.com/pricing "Railway Pricing"
[5]: https://render.com/docs/monorepo-support "Render Docs: Monorepo Support"
[6]: https://render.com/docs/deploy-node-express-app "Render Docs: Deploy a Node Express App"
[7]: https://render.com/docs/configure-environment-variables "Render Docs: Environment Variables and Secrets"
[8]: https://render.com/docs/free "Render Docs: Deploy for Free"
[9]: https://render.com/pricing "Render Pricing"
[10]: https://render.com/docs/deploys "Render Docs: Deploys and Pre-Deploy Commands"
[11]: https://render.com/docs/node-version "Render Docs: Setting Your Node.js Version"
[12]: https://docs.github.com/en/get-started/git-basics/ignoring-files "GitHub Docs: Ignoring Files"
