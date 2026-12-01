# AI Meal Planner

[![CI](https://github.com/lukasrdevv/ai-meal-planner/actions/workflows/ci.yml/badge.svg?branch=development)](https://github.com/lukasrdevv/ai-meal-planner/actions/workflows/ci.yml)

Plan meals from the ingredients you already have. Sign in, list what’s in your kitchen, get three AI-generated meal ideas, and save the ones you like.

**Live demo:** not deployed yet — follow [Deploy](#deploy) below, then replace this line with the Vercel URL.

## What works today

- Magic-link sign-in via Supabase Auth
- Ingredient list + diet / cook-time / servings filters
- `POST /suggest` → three AI meal suggestions (OpenAI-compatible)
- Save accepted suggestions to Postgres (`POST /meals`, `GET /meals`) and browse them in **Saved meals**
- Health check with real DB ping (`GET /health`)
- CI on `development` / `main` and all pull requests (lint, typecheck, test + Postgres service)

## What doesn’t yet

- Weekly meal plans (`plan_entries` table exists, no API/UI)
- Shopping lists (`shopping_items` table exists, no API/UI)
- Editing or deleting saved meals
- A production demo URL (until you deploy)

## Stack

| Package | Role |
| --- | --- |
| `apps/web` | Next.js App Router, Tailwind, shadcn/ui, Supabase Auth → deploy on **Vercel** |
| `apps/api` | Hono REST API (Docker) → deploy on **Railway** |
| `packages/shared` | Shared Zod schemas and TypeScript types |
| Supabase | Postgres + magic-link auth |
| OpenAI | Meal suggestions (`OPENAI_BASE_URL` supported for compatible APIs) |

## Prerequisites

- Node.js 22+ (see `.nvmrc`)
- [pnpm](https://pnpm.io) 10+
- A [Supabase](https://supabase.com) project
- An [OpenAI](https://platform.openai.com) API key (or compatible endpoint)

## Quick start

```bash
pnpm install
cp .env.example .env
```

Fill in `.env` (names only are documented in `.env.example`):

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Supabase Postgres connection string |
| `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` | API auth |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Web auth (same values as above) |
| `API_URL` | Hono API base URL for the Next.js proxy |
| `PORT` / `CORS_ORIGIN` | API listen port and allowed web origin |
| `LOG_LEVEL` | Pino log level (`info` by default) |
| `OPENAI_API_KEY` | Meal suggestions |
| `OPENAI_MODEL` | Model id (default `gpt-4o-mini`) |
| `OPENAI_BASE_URL` | Optional OpenAI-compatible base URL |

```bash
pnpm --filter @ai-meal-planner/api migrate
pnpm dev
```

- Web: http://localhost:3000  
- API health: http://localhost:3001/health  

In Supabase → **Authentication → URL configuration**:

- Site URL: `http://localhost:3000`
- Redirect URL: `http://localhost:3000/auth/callback`

Then sign in with a magic link, add ingredients, generate suggestions, and save meals you want to keep.

> Tip: you can also paste `apps/api/migrations/001_initial.sql` into the Supabase SQL editor instead of running migrate.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start web + API |
| `pnpm lint` | Lint all packages |
| `pnpm typecheck` | TypeScript check |
| `pnpm test` | Run Vitest suites (set `DATABASE_URL` for API integration tests) |
| `pnpm --filter @ai-meal-planner/api migrate` | Apply SQL migrations |

## API

Authenticated browser calls go through the Next.js proxy at `/api/*` (Supabase session cookie → Bearer token).

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Liveness + database check |
| `GET` | `/me` | Yes | Current user (upserted on first request) |
| `POST` | `/suggest` | Yes | Three AI meal suggestions |
| `GET` | `/meals` | Yes | List saved meals for the user |
| `POST` | `/meals` | Yes | Save an accepted meal suggestion |

## Deploy

Do **not** commit secrets. Set env vars in each host’s dashboard.

### 1. API on Railway (Dockerfile)

1. Create a Railway project and link this GitHub repo.
2. Use the root `railway.toml` (Dockerfile at `apps/api/Dockerfile`).
3. Set env vars: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `CORS_ORIGIN` (your Vercel URL), `OPENAI_API_KEY`, optional `OPENAI_MODEL` / `OPENAI_BASE_URL` / `LOG_LEVEL` / `PORT`.
4. Run migrations once against the same `DATABASE_URL` (`pnpm --filter @ai-meal-planner/api migrate` locally, or a one-off Railway run).
5. Confirm `GET https://<railway-host>/health` returns `{ "status": "ok", "database": "up" }`.

Local Docker equivalent:

```bash
docker build -f apps/api/Dockerfile -t ai-meal-planner-api .
docker run --env-file .env -p 3001:3001 ai-meal-planner-api
```

### 2. Web on Vercel

1. Import the repo in Vercel.
2. Set **Root Directory** to `apps/web` (uses `apps/web/vercel.json`).
3. Set env vars: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `API_URL` (Railway public URL, no trailing slash).
4. In Supabase Auth URL config, add the Vercel site URL and `https://<vercel-host>/auth/callback`.
5. Redeploy the API with `CORS_ORIGIN` set to the Vercel origin if you skipped that earlier.

### 3. After deploy

Update the **Live demo** line at the top of this README with the Vercel URL.

## Layout

```text
apps/web                 Next.js frontend (Vercel)
apps/api                 Hono API, migrations, Dockerfile (Railway)
packages/shared          Shared Zod schemas
.github/workflows/ci.yml Lint, typecheck, test (+ Postgres)
railway.toml             Railway API deploy config
apps/web/vercel.json     Vercel web build config
```
