import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { HealthResponseSchema, MeResponseSchema } from '@ai-meal-planner/shared';
import { checkDatabase, upsertUser } from './db.js';
import type { Env } from './env.js';
import { requireAuth, type AuthVariables } from './middleware/auth.js';

export type AppVariables = AuthVariables;

export function createApp(env: Env) {
  const app = new Hono<{ Variables: AppVariables }>();

  app.use(
    '*',
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    }),
  );

  app.use('*', async (c, next) => {
    c.set('env', env);
    await next();
  });

  app.get('/health', async (c) => {
    const up = await checkDatabase(env.DATABASE_URL);
    const body = HealthResponseSchema.parse({
      status: 'ok',
      database: up ? 'up' : 'down',
    });
    return c.json(body, up ? 200 : 503);
  });

  app.get('/me', requireAuth, async (c) => {
    const authUser = c.get('user');
    const email = authUser.email;
    if (!email) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    const row = await upsertUser(env.DATABASE_URL, {
      id: authUser.id,
      email,
    });

    const body = MeResponseSchema.parse({
      user: {
        id: row.id,
        email: row.email,
        createdAt: row.created_at.toISOString(),
      },
    });

    return c.json(body);
  });

  return app;
}
