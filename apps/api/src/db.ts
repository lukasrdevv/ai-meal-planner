import pg from 'pg';

const { Pool } = pg;

let pool: pg.Pool | null = null;

export function getPool(databaseUrl: string): pg.Pool {
  if (!pool) {
    pool = new Pool({ connectionString: databaseUrl });
  }
  return pool;
}

export async function closePool(): Promise<void> {
  if (!pool) {
    return;
  }
  await pool.end();
  pool = null;
}

export async function checkDatabase(databaseUrl: string): Promise<boolean> {
  const client = await getPool(databaseUrl).connect();
  try {
    await client.query('SELECT 1');
    return true;
  } catch {
    return false;
  } finally {
    client.release();
  }
}

export async function upsertUser(
  databaseUrl: string,
  user: { id: string; email: string },
): Promise<{ id: string; email: string; created_at: Date }> {
  const result = await getPool(databaseUrl).query<{
    id: string;
    email: string;
    created_at: Date;
  }>(
    `INSERT INTO users (id, email)
     VALUES ($1, $2)
     ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email
     RETURNING id, email, created_at`,
    [user.id, user.email],
  );

  const row = result.rows[0];
  if (!row) {
    throw new Error('Failed to upsert user');
  }
  return row;
}

export type MealRow = {
  id: string;
  user_id: string;
  name: string;
  steps: string[];
  time_minutes: number;
  ingredients: string[];
  created_at: Date;
};

export async function insertMeal(
  databaseUrl: string,
  input: {
    userId: string;
    name: string;
    steps: string[];
    timeMinutes: number;
    ingredients: string[];
  },
): Promise<MealRow> {
  const result = await getPool(databaseUrl).query<MealRow>(
    `INSERT INTO meals (user_id, name, steps, time_minutes, ingredients)
     VALUES ($1, $2, $3::jsonb, $4, $5::jsonb)
     RETURNING id, user_id, name, steps, time_minutes, ingredients, created_at`,
    [
      input.userId,
      input.name,
      JSON.stringify(input.steps),
      input.timeMinutes,
      JSON.stringify(input.ingredients),
    ],
  );

  const row = result.rows[0];
  if (!row) {
    throw new Error('Failed to insert meal');
  }
  return row;
}

export async function listMealsForUser(databaseUrl: string, userId: string): Promise<MealRow[]> {
  const result = await getPool(databaseUrl).query<MealRow>(
    `SELECT id, user_id, name, steps, time_minutes, ingredients, created_at
     FROM meals
     WHERE user_id = $1
     ORDER BY created_at DESC`,
    [userId],
  );
  return result.rows;
}
