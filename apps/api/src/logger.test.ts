import { Writable } from 'node:stream';
import { describe, expect, it } from 'vitest';
import { createLogger } from './logger.js';
import { createRequestLoggerMiddleware } from './middleware/request-logger.js';
import { Hono } from 'hono';

function createCapture() {
  const lines: string[] = [];
  const destination = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(chunk.toString());
      callback();
    },
  });

  return {
    destination,
    lines,
    parsed() {
      return lines
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => JSON.parse(line) as Record<string, unknown>);
    },
  };
}

describe('logger', () => {
  it('redacts Authorization when logged directly', () => {
    const capture = createCapture();
    const logger = createLogger({ destination: capture.destination, level: 'info' });

    logger.info(
      {
        authorization: 'Bearer super-secret-token',
        headers: {
          authorization: 'Bearer another-secret',
          'content-type': 'application/json',
        },
      },
      'auth probe',
    );

    const [entry] = capture.parsed();
    expect(entry).toBeTruthy();
    expect(JSON.stringify(entry)).not.toContain('super-secret-token');
    expect(JSON.stringify(entry)).not.toContain('another-secret');
    expect(JSON.stringify(entry)).not.toContain('Bearer ');
    expect(entry?.authorization).toBe('[Redacted]');
    expect((entry?.headers as { authorization: string }).authorization).toBe('[Redacted]');
    expect((entry?.headers as { 'content-type': string })['content-type']).toBe(
      'application/json',
    );
  });

  it('request logger never writes the Authorization header', async () => {
    const capture = createCapture();
    const logger = createLogger({ destination: capture.destination, level: 'info' });
    const app = new Hono();
    app.use('*', createRequestLoggerMiddleware(logger));
    app.get('/secure', (c) => c.json({ ok: true }));

    const res = await app.request('/secure', {
      headers: {
        Authorization: 'Bearer should-never-appear-in-logs',
      },
    });

    expect(res.status).toBe(200);
    const output = capture.lines.join('');
    expect(output).not.toContain('should-never-appear-in-logs');
    expect(output).not.toContain('Authorization');
    expect(output).not.toContain('Bearer ');

    const [entry] = capture.parsed();
    expect(entry).toMatchObject({
      method: 'GET',
      path: '/secure',
      status: 200,
    });
    expect(entry).toHaveProperty('requestId');
    expect(entry).toHaveProperty('durationMs');
    expect(entry).not.toHaveProperty('headers');
    expect(entry).not.toHaveProperty('authorization');
  });
});
