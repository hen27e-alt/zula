import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { authMiddleware } from '../middleware/auth.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

function request(headers: Record<string, string> = {}, url = '/api/v1/engines') {
  return {
    url,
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

  it('requires a dedicated worker secret for job status callbacks', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ZULA_API_SECRET', 'api-secret');
    vi.stubEnv('ZULA_WORKER_SECRET', 'worker-secret');

    const denied = reply();
    await authMiddleware(
      request({ authorization: 'Bearer api-secret' }, '/api/v1/jobs/job-1/status'),
      denied,
    );
    expect(denied.code).toHaveBeenCalledWith(401);

    const accepted = reply();
    await authMiddleware(
      request({ authorization: 'Bearer worker-secret' }, '/api/v1/jobs/job-1/status'),
      accepted,
    );
    expect(accepted.code).not.toHaveBeenCalled();
  });

  it('keeps health public', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ZULA_API_SECRET', 'service-secret');

    const res = reply();
    await authMiddleware({ url: '/health', headers: {} } as unknown as FastifyRequest, res);

    expect(res.code).not.toHaveBeenCalled();
  });
});
