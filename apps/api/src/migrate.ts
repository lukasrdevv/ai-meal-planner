import { applyMigrations } from './apply-migrations.js';
import { defaultLogger } from './logger.js';

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL is required to run migrations');
  }

  await applyMigrations(databaseUrl);
  defaultLogger.info('Migrations applied');
}

main().catch((error) => {
  defaultLogger.error({ err: error }, 'Migration failed');
  process.exit(1);
});
