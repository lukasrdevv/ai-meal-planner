import { createMiddleware } from 'hono/factory';
import type { User } from '@supabase/supabase-js';
import { verifyAccessToken } from '../auth.js';
import type { Env } from '../env.js';

export type AuthVariables = {
  env: Env;
  user: User;
};

export const requireAuth = createMiddleware<{ Variables: AuthVariables }>(async (c, next) => {
  const env = c.get('env');
  const header = c.req.header('Authorization');
  if (!header?.startsWith('Bearer ')) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const user = await verifyAccessToken(env.SUPABASE_URL, env.SUPABASE_PUBLISHABLE_KEY, token);
  if (!user?.email) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  c.set('user', user);
  await next();
});
