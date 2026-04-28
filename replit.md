# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Hosts the Jarvis Assistant app — a Jarvis-style personal AI chat assistant powered by OpenAI via Replit AI Integrations.

## Artifacts

- `artifacts/jarvis` (`@workspace/jarvis`) — React + Vite frontend, served at `/`. Chat experience plus an `/insights` dashboard.
- `artifacts/api-server` (`@workspace/api-server`) — Express 5 API server, served at `/api`. Owns conversations, messages, suggestions, stats, and OpenAI calls.
- `artifacts/mockup-sandbox` — design canvas (unused in production).

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **TypeScript**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM (`conversations`, `messages` tables)
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **AI**: OpenAI (`gpt-5.4` for chat, `gpt-5-nano` for auto-titling) via `@workspace/integrations-openai-ai-server`
- **Frontend**: React, TanStack Query, wouter, Tailwind v4, shadcn-style UI

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run API server locally

## API Surface

All under `/api`:
- `GET /healthz`
- `GET/POST /conversations`
- `GET/PATCH/DELETE /conversations/{id}`
- `POST /conversations/{id}/messages` — sends user message, calls OpenAI, persists assistant reply, auto-titles new conversations
- `GET /suggestions` — curated starter prompts
- `GET /stats` — aggregate usage stats

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
