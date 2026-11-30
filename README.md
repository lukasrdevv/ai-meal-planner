# AI Meal Planner

Open-source meal planning monorepo: Next.js web app, Hono API, shared Zod types, Supabase Auth, and Supabase Postgres.

## Stack

- **apps/web** — Next.js (App Router), Tailwind, shadcn/ui, Supabase Auth (magic link)
- **apps/api** — Hono + TypeScript REST API (Docker-ready)
- **packages/shared** — shared Zod schemas and types
- **Postgres** — Supabase-hosted (connection string via `DATABASE_URL`)

## Prerequisites

- Node.js 22+
- [pnpm](https://pnpm.io) 10+
- A [Supabase](https://supabase.com) project (Auth + Postgres)
- An [OpenAI](https://platform.openai.com) API key (for meal suggestions)

## Local setup

1. **Clone and install**

   ```bash
   pnpm install
   cp .env.example .env
   ```

2. **Fill `.env`** with your Supabase URL and **publishable** key (`sb_publishable_…`; `NEXT_PUBLIC_*` duplicates for the web app). Set `DATABASE_URL` to your Supabase Postgres connection string (Project Settings → Database). Set `OPENAI_API_KEY` for meal suggestions. Set `OPENAI_BASE_URL` for an OpenAI-compatible proxy/endpoint and `OPENAI_MODEL` to pick the model.

3. **Apply migrations**

   ```bash
   pnpm --filter @ai-meal-planner/api migrate
   ```

   Or run the SQL from `apps/api/migrations/001_initial.sql` in the Supabase SQL editor.

4. **Supabase Auth redirect**

   In the Supabase dashboard → Authentication → URL configuration, add:
   - Site URL: `http://localhost:3000`
   - Redirect URL: `http://localhost:3000/auth/callback`

5. **Run apps**

   ```bash
   pnpm dev
   ```

   - Web: http://localhost:3000
   - API: http://localhost:3001/health

6. **Verify end-to-end**

   - Open http://localhost:3000 → Sign in
   - Request a magic link and open it from email
   - Add ingredients (or use “Try example ingredients”) and generate three meal suggestions
   - Sign out clears the session

## Scripts

| Command            | Description                          |
| ------------------ | ------------------------------------ |
| `pnpm dev`         | Start web + API                      |
| `pnpm lint`        | ESLint across workspaces             |
| `pnpm typecheck`   | TypeScript `--noEmit`                |
| `pnpm test`        | Vitest (api + shared)                |
| `pnpm --filter @ai-meal-planner/api migrate` | Apply SQL migrations |

## API

| Method | Path       | Auth | Description                |
| ------ | ---------- | ---- | -------------------------- |
| GET    | `/health`  | No   | Liveness + DB connectivity |
| GET    | `/me`      | Yes  | Current user (upserts row) |
| POST   | `/suggest` | Yes  | AI meal suggestions (3)    |

Browser calls go through the Next.js proxy at `/api/*`, which attaches the Supabase access token from the HTTP-only cookie session.

## Docker (API)

```bash
docker build -f apps/api/Dockerfile -t ai-meal-planner-api .
docker run --env-file .env -p 3001:3001 ai-meal-planner-api
```

## Project layout

```text
apps/web          Next.js frontend
apps/api          Hono API + migrations + Dockerfile
packages/shared   Zod schemas / shared types
.github/workflows/ci.yml
```
