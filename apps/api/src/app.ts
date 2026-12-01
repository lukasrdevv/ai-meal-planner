import { Hono } from 'hono';
import { cors } from 'hono/cors';
import {
  HealthResponseSchema,
  MealsResponseSchema,
  MeResponseSchema,
  SaveMealRequestSchema,
  SaveMealResponseSchema,
  SuggestRequestSchema,
  SuggestResponseSchema,
} from '@ai-meal-planner/shared';
import { checkDatabase, insertMeal, listMealsForUser, upsertUser, type MealRow } from './db.js';
import type { Env } from './env.js';
import { createLogger, defaultLogger, type AppLogger } from './logger.js';
import { requireAuth, type AuthVariables } from './middleware/auth.js';
import {
  createRequestLoggerMiddleware,
  type RequestLoggerVariables,
} from './middleware/request-logger.js';
import { createOpenAIMealSuggester, type MealSuggester } from './services/suggest.js';

export type AppVariables = AuthVariables & RequestLoggerVariables;

export type AppDeps = {
  suggestMeals?: MealSuggester;
  logger?: AppLogger;
};

function toSavedMeal(row: MealRow) {
  return {
    id: row.id,
    name: row.name,
    steps: row.steps,
    timeMinutes: row.time_minutes,
    ingredients: row.ingredients,
    createdAt: row.created_at.toISOString(),
  };
}

export function createApp(env: Env, deps: AppDeps = {}) {
  const app = new Hono<{ Variables: AppVariables }>();
  const logger = deps.logger ?? defaultLogger;
  const suggestMeals = deps.suggestMeals ?? createOpenAIMealSuggester(env);

  app.use(
    '*',
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
    }),
  );

  app.use('*', createRequestLoggerMiddleware(logger));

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

  app.post('/suggest', requireAuth, async (c) => {
    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body', details: null }, 400);
    }

    const parsed = SuggestRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: 'Invalid request',
          details: parsed.error.flatten(),
        },
        400,
      );
    }

    try {
      const result = await suggestMeals(parsed.data);
      const body = SuggestResponseSchema.parse(result);
      return c.json(body, 200);
    } catch (error) {
      c.get('logger').error({ err: error }, 'Failed to generate meal suggestions');
      return c.json({ error: 'Failed to generate meal suggestions' }, 502);
    }
  });

  app.get('/meals', requireAuth, async (c) => {
    const authUser = c.get('user');
    const email = authUser.email;
    if (!email) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    await upsertUser(env.DATABASE_URL, {
      id: authUser.id,
      email,
    });

    const rows = await listMealsForUser(env.DATABASE_URL, authUser.id);
    const body = MealsResponseSchema.parse({
      meals: rows.map(toSavedMeal),
    });
    return c.json(body);
  });

  app.post('/meals', requireAuth, async (c) => {
    const authUser = c.get('user');
    const email = authUser.email;
    if (!email) {
      return c.json({ error: 'Unauthorized' }, 401);
    }

    let rawBody: unknown;
    try {
      rawBody = await c.req.json();
    } catch {
      return c.json({ error: 'Invalid JSON body', details: null }, 400);
    }

    const parsed = SaveMealRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          error: 'Invalid request',
          details: parsed.error.flatten(),
        },
        400,
      );
    }

    await upsertUser(env.DATABASE_URL, {
      id: authUser.id,
      email,
    });

    const row = await insertMeal(env.DATABASE_URL, {
      userId: authUser.id,
      name: parsed.data.name,
      steps: parsed.data.steps,
      timeMinutes: parsed.data.timeMinutes,
      ingredients: parsed.data.ingredients,
    });

    const body = SaveMealResponseSchema.parse({
      meal: toSavedMeal(row),
    });
    return c.json(body, 201);
  });

  return app;
}

export { createLogger };
