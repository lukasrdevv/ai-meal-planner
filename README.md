# AI Meal Planner

Plan meals from the ingredients you already have. Sign in, list what’s in your kitchen, and get three AI-generated meal ideas with steps, cook time, and a missing-ingredient list.

## Stack

| Package | Role |
| --- | --- |
| `apps/web` | Next.js App Router, Tailwind, shadcn/ui, Supabase Auth |
| `apps/api` | Hono REST API (Docker-ready) |
| `packages/shared` | Shared Zod schemas and TypeScript types |
| Supabase | Postgres + magic-link auth |
| OpenAI | Meal suggestions (`OPENAI_BASE_URL` supported for compatible APIs) |

## Prerequisites

- Node.js 22+
- [pnpm](https://pnpm.io) 10+
- A [Supabase](https://supabase.com) project
- An [OpenAI](https://platform.openai.com) API key (or compatible endpoint)

## Quick start

```bash
pnpm install
cp .env.example .env
```

Fill in `.env`:

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Supabase Postgres connection string |
| `SUPABASE_URL` / `SUPABASE_PUBLISHABLE_KEY` | API auth |
| `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Web auth (same values as above) |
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

Then sign in with a magic link, add ingredients, and generate suggestions.

> Tip: you can also paste `apps/api/migrations/001_initial.sql` into the Supabase SQL editor instead of running migrate.

## Scripts

| Command | Description |
| --- | --- |
| `pnpm dev` | Start web + API |
| `pnpm lint` | Lint all packages |
| `pnpm typecheck` | TypeScript check |
| `pnpm test` | Run Vitest suites |
| `pnpm --filter @ai-meal-planner/api migrate` | Apply SQL migrations |

## API

Authenticated browser calls go through the Next.js proxy at `/api/*` (Supabase session cookie → Bearer token).

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | No | Liveness + database check |
| `GET` | `/me` | Yes | Current user |
| `POST` | `/suggest` | Yes | Three AI meal suggestions |

## Docker (API)

```bash
docker build -f apps/api/Dockerfile -t ai-meal-planner-api .
docker run --env-file .env -p 3001:3001 ai-meal-planner-api
```

## Layout

```text
apps/web                 Next.js frontend
apps/api                 Hono API, migrations, Dockerfile
packages/shared          Shared Zod schemas
.github/workflows/ci.yml Lint, typecheck, test
```
