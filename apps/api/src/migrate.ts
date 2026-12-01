import { applyMigrations } from './apply-migrations.js';

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to run migrations');
  }

  await applyMigrations(databaseUrl);
  console.log('Migrations applied');
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
