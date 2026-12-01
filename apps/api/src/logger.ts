import { randomUUID } from 'node:crypto';
import pino, { type DestinationStream, type Logger, type LoggerOptions } from 'pino';

const REDACT_PATHS = [
  'authorization',
  'Authorization',
  'headers.authorization',
  'headers.Authorization',
  'req.headers.authorization',
  'req.headers.Authorization',
  'token',
  'access_token',
  'accessToken',
  'OPENAI_API_KEY',
  'SUPABASE_PUBLISHABLE_KEY',
  'DATABASE_URL',
] as const;

export type AppLogger = Logger;

export type CreateLoggerOptions = LoggerOptions & {
  destination?: DestinationStream;
};

export function createLogger(options: CreateLoggerOptions = {}): AppLogger {
  const { destination, ...loggerOptions } = options;

  return pino(
    {
      level: loggerOptions.level ?? process.env.LOG_LEVEL ?? 'info',
      base: undefined,
      redact: {
        paths: [...REDACT_PATHS],
        censor: '[Redacted]',
      },
      ...loggerOptions,
    },
    destination,
  );
}

export function createRequestId(): string {
  return randomUUID();
}

export const defaultLogger = createLogger();
