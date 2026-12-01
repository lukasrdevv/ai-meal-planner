import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SuggestResponse } from '@ai-meal-planner/shared';
import { createApp } from './app.js';
import type { Env } from './env.js';
import { createLogger } from './logger.js';
import { SuggestError } from './services/suggest.js';

const silentLogger = createLogger({ level: 'silent' });

vi.mock('./auth.js', () => ({
  createSupabaseClient: vi.fn(),
  verifyAccessToken: vi.fn(),
}));

vi.mock('./db.js', () => ({
  checkDatabase: vi.fn(async () => true),
  upsertUser: vi.fn(async (_url: string, user: { id: string; email: string }) => ({
    id: user.id,
    email: user.email,
    created_at: new Date('2024-01-01T00:00:00.000Z'),
  })),
  insertMeal: vi.fn(
    async (
      _url: string,
      input: {
        userId: string;
        name: string;
        steps: string[];
        timeMinutes: number;
        ingredients: string[];
      },
    ) => ({
      id: '660e8400-e29b-41d4-a716-446655440000',
      user_id: input.userId,
      name: input.name,
      steps: input.steps,
      time_minutes: input.timeMinutes,
      ingredients: input.ingredients,
      created_at: new Date('2024-02-01T00:00:00.000Z'),
    }),
  ),
  listMealsForUser: vi.fn(async () => [
    {
      id: '660e8400-e29b-41d4-a716-446655440000',
      user_id: '550e8400-e29b-41d4-a716-446655440000',
      name: 'Garlic chicken bowl',
      steps: ['Cook the rice.', 'Sear chicken with garlic.'],
      time_minutes: 25,
      ingredients: ['chicken', 'rice', 'garlic'],
      created_at: new Date('2024-02-01T00:00:00.000Z'),
    },
  ]),
}));

import { verifyAccessToken } from './auth.js';
import { insertMeal, listMealsForUser } from './db.js';

const env: Env = {
  PORT: 3001,
  DATABASE_URL: 'postgresql://postgres:postgres@localhost:5432/test',
  SUPABASE_URL: 'https://example.supabase.co',
  SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test',
  CORS_ORIGIN: 'http://localhost:3000',
  OPENAI_MODEL: 'gpt-4o-mini',
};

const mockSuggestions: SuggestResponse = {
  suggestions: [
    {
      name: 'Garlic chicken bowl',
      description: 'Simple skillet chicken over rice with broccoli.',
      cookTimeMinutes: 25,
      servings: 2,
      ingredientsUsed: ['chicken', 'rice', 'broccoli', 'garlic'],
      missingIngredients: ['soy sauce'],
      steps: ['Cook the rice.', 'Sear chicken with garlic, then add broccoli.'],
    },
    {
      name: 'Lemon garlic chicken',
      description: 'Bright pan sauce with tender chicken and greens.',
      cookTimeMinutes: 30,
      servings: 2,
      ingredientsUsed: ['chicken', 'garlic', 'broccoli'],
      missingIngredients: ['lemon'],
      steps: ['Season chicken.', 'Pan-sear and finish with garlic and lemon.'],
    },
    {
      name: 'Broccoli fried rice',
      description: 'Crisp broccoli tossed with garlicky rice.',
      cookTimeMinutes: 20,
      servings: 2,
      ingredientsUsed: ['rice', 'broccoli', 'garlic'],
      missingIngredients: ['eggs'],
      steps: ['Stir-fry garlic and broccoli.', 'Add rice and toss until hot.'],
    },
  ],
};

describe('POST /suggest', () => {
  beforeEach(() => {
    vi.mocked(verifyAccessToken).mockReset();
  });

  it('returns 401 when unauthenticated', async () => {
    const suggestMeals = vi.fn();
    const app = createApp(env, { suggestMeals, logger: silentLogger });

    const res = await app.request('/suggest', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ingredients: ['eggs'] }),
    });

    expect(res.status).toBe(401);
    expect(suggestMeals).not.toHaveBeenCalled();
  });

  it('returns 400 on invalid input', async () => {
    vi.mocked(verifyAccessToken).mockResolvedValue({
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'me@example.com',
    } as Awaited<ReturnType<typeof verifyAccessToken>>);

    const suggestMeals = vi.fn();
    const app = createApp(env, { suggestMeals, logger: silentLogger });

    const res = await app.request('/suggest', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: 'Bearer test-token',
      },
      body: JSON.stringify({ ingredients: [] }),
    });

    expect(res.status).toBe(400);
    const json = (await res.json()) as { error: string; details: unknown };
    expect(json.error).toBe('Invalid request');
    expect(json.details).toBeTruthy();
    expect(suggestMeals).not.toHaveBeenCalled();
  });

  it('returns 200 with three mocked suggestions', async () => {
    vi.mocked(verifyAccessToken).mockResolvedValue({
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'me@example.com',
    } as Awaited<ReturnType<typeof verifyAccessToken>>);

    const suggestMeals = vi.fn(async () => mockSuggestions);
    const app = createApp(env, { suggestMeals, logger: silentLogger });

    const res = await app.request('/suggest', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: 'Bearer test-token',
      },
      body: JSON.stringify({
        ingredients: ['chicken', 'rice', 'broccoli', 'garlic'],
        diet: 'none',
        servings: 2,
      }),
    });

    expect(res.status).toBe(200);
    const json = (await res.json()) as SuggestResponse;
    expect(json.suggestions).toHaveLength(3);
    expect(json.suggestions[0]?.name).toBe('Garlic chicken bowl');
    expect(suggestMeals).toHaveBeenCalledOnce();
  });

  it('returns 502 when the suggester fails', async () => {
    vi.mocked(verifyAccessToken).mockResolvedValue({
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'me@example.com',
    } as Awaited<ReturnType<typeof verifyAccessToken>>);

    const suggestMeals = vi.fn(async () => {
      throw new SuggestError('boom');
    });
    const app = createApp(env, { suggestMeals, logger: silentLogger });

    const res = await app.request('/suggest', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: 'Bearer test-token',
      },
      body: JSON.stringify({ ingredients: ['eggs', 'spinach'] }),
    });

    expect(res.status).toBe(502);
    await expect(res.json()).resolves.toEqual({
      error: 'Failed to generate meal suggestions',
    });
  });
});

describe('POST /meals and GET /meals', () => {
  beforeEach(() => {
    vi.mocked(verifyAccessToken).mockReset();
    vi.mocked(insertMeal).mockClear();
    vi.mocked(listMealsForUser).mockClear();
  });

  it('returns 401 for unauthenticated meal requests', async () => {
    const app = createApp(env, { suggestMeals: vi.fn(), logger: silentLogger });

    const postRes = await app.request('/meals', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        name: 'Eggs',
        steps: ['Crack eggs', 'Cook'],
        timeMinutes: 10,
        ingredients: ['eggs'],
      }),
    });
    const getRes = await app.request('/meals');

    expect(postRes.status).toBe(401);
    expect(getRes.status).toBe(401);
    expect(insertMeal).not.toHaveBeenCalled();
    expect(listMealsForUser).not.toHaveBeenCalled();
  });

  it('saves and lists meals for the authenticated user', async () => {
    vi.mocked(verifyAccessToken).mockResolvedValue({
      id: '550e8400-e29b-41d4-a716-446655440000',
      email: 'me@example.com',
    } as Awaited<ReturnType<typeof verifyAccessToken>>);

    const app = createApp(env, { suggestMeals: vi.fn(), logger: silentLogger });

    const postRes = await app.request('/meals', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        Authorization: 'Bearer test-token',
      },
      body: JSON.stringify({
        name: 'Garlic chicken bowl',
        steps: ['Cook the rice.', 'Sear chicken with garlic.'],
        timeMinutes: 25,
        ingredients: ['chicken', 'rice', 'garlic'],
      }),
    });

    expect(postRes.status).toBe(201);
    await expect(postRes.json()).resolves.toEqual({
      meal: {
        id: '660e8400-e29b-41d4-a716-446655440000',
        name: 'Garlic chicken bowl',
        steps: ['Cook the rice.', 'Sear chicken with garlic.'],
        timeMinutes: 25,
        ingredients: ['chicken', 'rice', 'garlic'],
        createdAt: '2024-02-01T00:00:00.000Z',
      },
    });

    const getRes = await app.request('/meals', {
      headers: { Authorization: 'Bearer test-token' },
    });
    expect(getRes.status).toBe(200);
    const listed = (await getRes.json()) as { meals: Array<{ name: string }> };
    expect(listed.meals).toHaveLength(1);
    expect(listed.meals[0]?.name).toBe('Garlic chicken bowl');
    expect(insertMeal).toHaveBeenCalledOnce();
    expect(listMealsForUser).toHaveBeenCalledOnce();
  });
});
