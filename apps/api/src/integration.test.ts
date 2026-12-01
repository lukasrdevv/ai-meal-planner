import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app.js';
import { applyMigrations } from './apply-migrations.js';
import { closePool, getPool } from './db.js';
import type { Env } from './env.js';
import { createLogger } from './logger.js';

const silentLogger = createLogger({ level: 'silent' });

vi.mock('./auth.js', () => ({
  createSupabaseClient: vi.fn(),
  verifyAccessToken: vi.fn(),
}));

import { verifyAccessToken } from './auth.js';

const databaseUrl = process.env.DATABASE_URL;
const describeIntegration = databaseUrl ? describe : describe.skip;

const env: Env = {
  PORT: 3001,
  DATABASE_URL: databaseUrl ?? 'postgresql://postgres:postgres@localhost:5432/meal_planner_test',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  CORS_ORIGIN: 'http://localhost:3000',
  OPENAI_MODEL: 'gpt-4o-mini',
};

const userId = '550e8400-e29b-41d4-a716-446655440000';
const userEmail = 'integration@example.com';

describeIntegration('API integration (Postgres)', () => {
  beforeAll(async () => {
    await applyMigrations(env.DATABASE_URL);
  });

  afterAll(async () => {
    await closePool();
  });

  beforeEach(async () => {
    vi.mocked(verifyAccessToken).mockReset();
    const pool = getPool(env.DATABASE_URL);
    await pool.query('TRUNCATE TABLE shopping_items, plan_entries, meals, users CASCADE');
  });

  it('GET /health reports database up against real Postgres', async () => {
    const app = createApp(env, { suggestMeals: vi.fn(), logger: silentLogger });

    const res = await app.request('/health');
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({
      status: 'ok',
      database: 'up',
    });
  });

  it('GET /me upserts the user on the first authenticated request', async () => {
    vi.mocked(verifyAccessToken).mockResolvedValue({
      id: userId,
      email: userEmail,
    } as Awaited<ReturnType<typeof verifyAccessToken>>);

    const app = createApp(env, { suggestMeals: vi.fn(), logger: silentLogger });
    const pool = getPool(env.DATABASE_URL);

    const before = await pool.query('SELECT id, email FROM users WHERE id = $1', [userId]);
    expect(before.rowCount).toBe(0);

    const res = await app.request('/me', {
      headers: { Authorization: 'Bearer test-token' },
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      user: { id: string; email: string; createdAt: string };
    };
    expect(body.user.id).toBe(userId);
    expect(body.user.email).toBe(userEmail);
    expect(body.user.createdAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);

    const after = await pool.query<{ id: string; email: string }>(
      'SELECT id, email FROM users WHERE id = $1',
      [userId],
    );
    expect(after.rows).toEqual([{ id: userId, email: userEmail }]);
    expect(verifyAccessToken).toHaveBeenCalledWith(
      env.SUPABASE_URL,
      env.SUPABASE_PUBLISHABLE_KEY,
      'test-token',
    );
  });
});
