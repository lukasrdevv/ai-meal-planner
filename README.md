# AI Meal Planner

Open-source meal planning monorepo: Next.js web app, Hono API, shared Zod types, Supabase Auth, and Postgres.

## Stack

- **apps/web** — Next.js (App Router), Tailwind, shadcn/ui, Supabase Auth (magic link)
- **apps/api** — Hono + TypeScript REST API (Docker-ready)
- **packages/shared** — shared Zod schemas and types
- **Postgres** — local via Docker Compose, or Supabase-hosted

## Prerequisites

- Node.js 22+
- [pnpm](https://pnpm.io) 10+
- Docker (for local Postgres)
- A [Supabase](https://supabase.com) project (Auth + optional hosted DB)

## Local setup

1. **Clone and install**

   ```bash
   pnpm install
   cp .env.example .env
   ```

2. **Fill `.env`** with your Supabase URL and anon key (`NEXT_PUBLIC_*` duplicates for the web app). Set `DATABASE_URL` to either:
   - Local Compose: `postgresql://postgres:postgres@localhost:5432/ai_meal_planner`
   - Or your Supabase Postgres connection string

3. **Start Postgres** (if using Compose)

   ```bash
   docker compose up -d
   ```

4. **Apply migrations**

   ```bash
   pnpm --filter @ai-meal-planner/api migrate
   ```

   For a hosted Supabase DB, run the same SQL from `apps/api/migrations/001_initial.sql` in the SQL editor (or point `DATABASE_URL` at Supabase and run migrate).

5. **Supabase Auth redirect**

   In the Supabase dashboard → Authentication → URL configuration, add:
   - Site URL: `http://localhost:3000`
   - Redirect URL: `http://localhost:3000/auth/callback`

6. **Run apps**

   ```bash
   pnpm dev
   ```

   - Web: http://localhost:3000
   - API: http://localhost:3001/health

7. **Verify auth end-to-end**

   - Open http://localhost:3000 → Sign in
   - Request a magic link and open it from email
   - Landing page should show your email and a successful `GET /api/me` response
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

| Method | Path     | Auth | Description                |
| ------ | -------- | ---- | -------------------------- |
| GET    | `/health`| No   | Liveness + DB connectivity |
| GET    | `/me`    | Yes  | Current user (upserts row) |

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
docker-compose.yml
.github/workflows/ci.yml
```
