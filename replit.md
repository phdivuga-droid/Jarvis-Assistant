# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Hosts the Jarvis Assistant — a Jarvis-style personal AI system inspired by Tony Stark's J.A.R.V.I.S. Includes a HUD console (voice + visual control center), a chat interface, a personality training panel, a usage dashboard, and a companion Python agent for executing commands on the user's PC.

## Artifacts

- `artifacts/jarvis` (`@workspace/jarvis`) — React + Vite frontend, served at `/`. Pages: `/` (HUD), `/chat`, `/training`, `/insights`.
- `artifacts/api-server` (`@workspace/api-server`) — Express 5 API server, served at `/api`. Owns conversations, messages, settings, command queue, agent heartbeats, OpenAI calls.
- `artifacts/mockup-sandbox` — design canvas (unused in production).

## Companion Agent

- `agent/jarvis_agent.py` + `agent/README.md` — Python script the user runs on their PC. Polls `GET /api/command` for queued PC commands and executes them locally (open apps, type, media keys, screenshots, lock, defense protocol). Posts heartbeats to `POST /api/agent/heartbeat` so the HUD shows the connection state.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **TypeScript**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM. Tables: `conversations`, `messages`, `jarvis_settings`, `command_queue`, `learned_facts`, `agent_heartbeats`.
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **AI**: OpenAI (`gpt-5.4` for chat + HUD, `gpt-5-nano` for auto-titling) via `@workspace/integrations-openai-ai-server`
- **Frontend**: React, TanStack Query, wouter, Tailwind v4, Framer Motion, shadcn-style UI, Web Speech API (recognition + synthesis)

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)

## API Surface

All under `/api`:

**Conversations**
- `GET/POST /conversations`, `GET/PATCH/DELETE /conversations/{id}`
- `POST /conversations/{id}/messages` — sends user message, calls OpenAI, persists assistant reply, auto-titles new conversations

**Personality**
- `GET/PUT /settings` — Jarvis training profile (name, formality, traits, custom instructions, context notes)

**Suggestions / Stats**
- `GET /suggestions`, `GET /stats`

**Jarvis HUD**
- `POST /jarvis` — voice/text command in. Pattern-matches PC intents (chrome, calc, spotify, defense, etc.), falls back to LLM for chat replies, queues a `pcCommand` if applicable, returns `{reply, intent, pcCommand}`.
- `GET /jarvis/log` — recent commands + replies for the HUD log panel
- `GET /jarvis/hud` — live HUD state (status, agent online, simulated CPU/mem/network/temp, uptime, counters)
- `GET/POST /jarvis/facts`, `DELETE /jarvis/facts/{id}` — learned facts memory
- `GET /command` — polled by the local PC agent, returns next pending command (or null)
- `POST /agent/heartbeat` — agent reports it's alive

## Frontend pages

- `/` — **HUD Console**. ARC reactor centerpiece (idle / listening / processing / speaking states), live system modules (CPU, memory, network, vision, media, memory, channel), Web Speech API microphone with live transcription, SpeechSynthesis voice replies (pt-BR preferred, male-leaning), command log, status bar, quick action buttons.
- `/chat` — full conversational chat with persistent history.
- `/training` — Personality calibration UI (identity, formality, verbosity, traits, custom directives, context notes, output prefs).
- `/insights` — usage dashboard.

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
