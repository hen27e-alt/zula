import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { createHash } from 'node:crypto';

vi.mock('../db/store.js', () => ({
  getAuthPrincipalByTokenHash: vi.fn(),
  getSessionCsrfHash: vi.fn(),
}));

import { getAuthPrincipalByTokenHash, getSessionCsrfHash } from '../db/store.js';
import { authMiddleware } from '../middleware/auth.js';

afterEach(() => {
  vi.unstubAllEnvs();
});

function request(headers: Record<string, string> = {}, url = '/api/v1/engines', method = 'GET') {
  return {
    url,
    method,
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

  it('accepts a valid browser session with matching CSRF cookie and header', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const principal = {
      user_id: 'user-1',
      email: 'owner@example.test',
      display_name: 'Owner',
      session_id: 'session-1',
      workspace_memberships: [],
    };
    vi.mocked(getAuthPrincipalByTokenHash).mockReturnValue(principal);
    vi.mocked(getSessionCsrfHash).mockReturnValue(
      createHash('sha256').update('csrf-token').digest('hex'),
    );

    const req = request({
      cookie: 'zoula_session=session-token; zoula_csrf=csrf-token',
      'x-csrf-token': 'csrf-token',
    }, '/api/v1/studio/campaigns', 'POST');
    const res = reply();
    await authMiddleware(req, res);

    expect(res.code).not.toHaveBeenCalled();
    expect((req as FastifyRequest & { authPrincipal?: typeof principal }).authPrincipal).toEqual(principal);
  });

  it('rejects a browser mutation without valid CSRF proof', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.mocked(getAuthPrincipalByTokenHash).mockReturnValue({
      user_id: 'user-1',
      email: 'owner@example.test',
      display_name: 'Owner',
      session_id: 'session-1',
      workspace_memberships: [],
    });
    vi.mocked(getSessionCsrfHash).mockReturnValue(
      createHash('sha256').update('csrf-token').digest('hex'),
    );

    const res = reply();
    await authMiddleware(request({
      cookie: 'zoula_session=session-token; zoula_csrf=csrf-token',
      'x-csrf-token': 'wrong-token',
    }, '/api/v1/studio/campaigns', 'POST'), res);

    expect(res.code).toHaveBeenCalledWith(403);
    expect(res.send).toHaveBeenCalledWith({ error: 'CSRF validation failed' });
  });

  it('requires the worker secret for production lease endpoints', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('ZULA_API_SECRET', 'api-secret');
    vi.stubEnv('ZULA_WORKER_SECRET', 'worker-secret');

    const denied = reply();
    await authMiddleware(
      request({ authorization: 'Bearer api-secret' }, '/api/v1/production-jobs/job-1/claim', 'POST'),
      denied,
    );
    expect(denied.code).toHaveBeenCalledWith(401);

    const accepted = reply();
    await authMiddleware(
      request({ authorization: 'Bearer worker-secret' }, '/api/v1/production-jobs/job-1/claim', 'POST'),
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
