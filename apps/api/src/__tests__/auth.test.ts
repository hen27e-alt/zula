import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { authMiddleware } from '../middleware/auth.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

function request(headers: Record<string, string> = {}) {
  return {
    url: '/api/v1/engines',
    headers,
  } as unknown as FastifyRequest;
}

function reply() {
  const value = {
    code: vi.fn().mockReturnThis(),
    send: vi.fn(),
  };
  return value as unknown as FastifyReply & typeof value;
}

describe('service authentication', () => {
  it('does not treat a trusted Origin header as authentication in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ZULA_API_SECRET', 'service-secret');
    vi.stubEnv('ZULA_UI_ORIGINS', 'https://studio.example');

    const res = reply();
    await authMiddleware(request({ origin: 'https://studio.example' }), res);

    expect(res.code).toHaveBeenCalledWith(401);
    expect(res.send).toHaveBeenCalledWith({ error: 'Unauthorized' });
  });

  it('accepts a valid bearer service token in production', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ZULA_API_SECRET', 'service-secret');

    const res = reply();
    await authMiddleware(request({ authorization: 'Bearer service-secret' }), res);

    expect(res.code).not.toHaveBeenCalled();
    expect(res.send).not.toHaveBeenCalled();
  });

  it('keeps health public', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ZULA_API_SECRET', 'service-secret');

    const res = reply();
    await authMiddleware({ url: '/health', headers: {} } as unknown as FastifyRequest, res);

    expect(res.code).not.toHaveBeenCalled();
  });
});
