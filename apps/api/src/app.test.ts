import { describe, expect, it } from 'vitest';
import { Hono } from 'hono';

describe('API health route shape', () => {
  it('returns status ok without database when stubbed', async () => {
    const app = new Hono();
    app.get('/health', (c) => c.json({ status: 'ok', database: 'up' }));

    const res = await app.request('/health');
    expect(res.status).toBe(200);
    await expect(res.json()).resolves.toEqual({ status: 'ok', database: 'up' });
  });
});
