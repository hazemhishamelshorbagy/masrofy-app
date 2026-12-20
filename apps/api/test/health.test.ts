import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';

import { buildApp, prisma } from './helpers';

afterAll(() => prisma.$disconnect());

describe('GET /health', () => {
  it('reports the server and database are up', async () => {
    const res = await request(buildApp()).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', database: 'ok' });
  });

  it('returns a JSON 404 for unknown routes', async () => {
    const res = await request(buildApp()).get('/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
