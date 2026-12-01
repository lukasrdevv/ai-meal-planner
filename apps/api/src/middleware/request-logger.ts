import { createMiddleware } from 'hono/factory';
import { createRequestId, type AppLogger } from '../logger.js';

export type RequestLoggerVariables = {
  requestId: string;
  logger: AppLogger;
};

export function createRequestLoggerMiddleware(logger: AppLogger) {
  return createMiddleware<{ Variables: RequestLoggerVariables }>(async (c, next) => {
    const requestId = c.req.header('x-request-id')?.trim() || createRequestId();
    const child = logger.child({ requestId });
    c.set('requestId', requestId);
    c.set('logger', child);
    c.header('x-request-id', requestId);

    const start = Date.now();
    await next();

    child.info(
      {
        method: c.req.method,
        path: c.req.path,
        status: c.res.status,
        durationMs: Date.now() - start,
      },
      'request completed',
    );
  });
}
