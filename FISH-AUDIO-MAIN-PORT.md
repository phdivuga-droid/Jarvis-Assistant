# Port Fish Audio para o repositório main

Esta branch local acrescenta conversa ao vivo com Fish Audio ao HUD e protege as rotas privadas com login do proprietário. O TTS e o widget de conversa ElevenLabs existentes permanecem separados e inalterados.

## Configurar Secrets do servidor

Configure os valores abaixo no ambiente do servidor antes de ativar a aplicação:

- `SESSION_SECRET`: segredo aleatório de alta entropia usado para assinar cookies. Em produção, o servidor não inicia sem esse valor.
- `JARVIS_OWNER_PASSWORD`: senha de acesso com pelo menos 16 caracteres. O HUD mostra uma tela de login; a API privada fica bloqueada enquanto essa senha não estiver configurada.
- `JARVIS_AGENT_TOKEN`: token com pelo menos 32 caracteres para autenticar o agente Desktop nas rotas de comando e heartbeat.
- `FISH_AGENT_ID`: ID do agente J.A.R.V.I.S. publicado no Fish Audio.
- `FISH_API_KEY`: chave privada Fish Audio usada apenas pelo servidor para criar tokens temporários de sessão.

Gere os segredos em um ambiente confiável, por exemplo com `python -c "import secrets; print(secrets.token_urlsafe(48))"`. Use valores diferentes para cada secret. Não coloque credenciais em código, frontend, arquivos versionados ou mensagens.

`FISH_API_KEY` não substitui nem reutiliza `ELEVENLABS_API_KEY`. A chave ElevenLabs continua habilitando o TTS já existente em `/api/jarvis/tts`; `ELEVENLABS_VOICE_ID` permanece opcional conforme a configuração atual do projeto.

## Configurar o agente Fish

Crie ou selecione no Fish Audio um agente publicado chamado `J.A.R.V.I.S.`. Configure suas instruções para conversar em português brasileiro, manter o contexto de pedidos com várias etapas e perguntar quando faltar informação. Configure a voz pública `a5b93aeddcc948c19ea04f0afe9d178c`.

A rota envia o idioma `pt` e a fala inicial “Senhor, estou online. Como posso ajudá-lo?”. O Agent ID é diferente do ID da voz. A integração usa a rota autenticada `POST /api/jarvis/voice-session` e o Web SDK oficial do [Fish Audio](https://docs.fish.audio/agents/deploy/web-sdk), com tokens de curta duração criados no servidor.

## Usar o HUD

Entre com `JARVIS_OWNER_PASSWORD` e permita o microfone no navegador. O botão com telefone inicia a sessão Fish; o telefone riscado encerra. Durante a sessão, o reconhecimento normal e o wake word ficam suspensos. Mensagens digitadas são enviadas ao agente Fish enquanto a chamada está ativa.

A conversa Fish não executa comandos do Jarvis, ações n8n, e-mail ou controles locais. Esses recursos continuam no fluxo original do projeto. O seletor `EL` e o widget ElevenLabs não são trocados pela sessão Fish.

## Validar o port

Na raiz do monorepo, instale as dependências e valide os tipos com `pnpm install` e `pnpm run typecheck`. Para o build local, informe `PORT` e `BASE_PATH`, por exemplo `BASE_PATH=/ PORT=3000 pnpm run build`. No deploy, use os valores exigidos pelo ambiente de hospedagem.

O typecheck e o build do monorepo passaram nesta cópia local. A sessão ao vivo ainda depende de `FISH_AGENT_ID` e `FISH_API_KEY` válidos, que não foram fornecidos nesta tarefa.
