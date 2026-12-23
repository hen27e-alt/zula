import Fastify from 'fastify';
import { beforeEach, afterEach, beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import { randomBytes, scryptSync } from 'node:crypto';

vi.mock('../db/store.js', () => ({
  countUsers: vi.fn(),
  createAuthSession: vi.fn(),
  createLocalOwner: vi.fn(),
  findLocalUserByEmail: vi.fn(),
  revokeAuthSession: vi.fn(),
}));

import {
  countUsers,
  createAuthSession,
  createLocalOwner,
  findLocalUserByEmail,
  revokeAuthSession,
} from '../db/store.js';
import { authRouter } from '../routes/auth.js';

let app: ReturnType<typeof Fastify>;

beforeAll(async () => {
  app = Fastify();
  await app.register(authRouter, { prefix: '/api/v1/auth' });
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

beforeEach(() => {
  vi.mocked(countUsers).mockReturnValue(0);
  vi.mocked(createLocalOwner).mockReturnValue({
    user_id: 'user-1',
    email: 'owner@example.test',
    display_name: 'Owner',
    session_id: '',
    workspace_memberships: [{ workspace_id: 'workspace-1', workspace_name: 'Owner Workspace', role: 'owner' }],
  });
  vi.mocked(createAuthSession).mockReset();
  vi.mocked(revokeAuthSession).mockReset();
  vi.mocked(findLocalUserByEmail).mockReturnValue(null);
  vi.stubEnv('NODE_ENV', 'production');
  vi.stubEnv('ZULA_BOOTSTRAP_TOKEN', 'bootstrap-secret-long-enough');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('local authentication routes', () => {
  it('bootstraps one owner and issues secure session cookies', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/bootstrap',
      headers: { 'x-bootstrap-token': 'bootstrap-secret-long-enough' },
      payload: {
        email: 'owner@example.test',
        display_name: 'Owner',
        password: 'a-strong-password-123',
        workspace_name: 'Owner Workspace',
      },
    });

    expect(response.statusCode).toBe(201);
    expect(createLocalOwner).toHaveBeenCalledTimes(1);
    expect(createAuthSession).toHaveBeenCalledTimes(1);
    const cookies = (response.headers['set-cookie'] as string[]).join(';');
    expect(cookies).toContain('zoula_session=');
    expect(cookies).toContain('HttpOnly');
    expect(cookies).toContain('Secure');
    expect(cookies).toContain('zoula_csrf=');
  });

  it('rejects bootstrap without the one-time credential', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/bootstrap',
      payload: {
        email: 'owner@example.test',
        display_name: 'Owner',
        password: 'a-strong-password-123',
        workspace_name: 'Owner Workspace',
      },
    });
    expect(response.statusCode).toBe(401);
    expect(createLocalOwner).not.toHaveBeenCalled();
  });

  it('does not allow a second owner bootstrap', async () => {
    vi.mocked(countUsers).mockReturnValue(1);
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/bootstrap',
      headers: { 'x-bootstrap-token': 'bootstrap-secret-long-enough' },
      payload: {
        email: 'other@example.test',
        display_name: 'Other',
        password: 'a-strong-password-123',
        workspace_name: 'Other Workspace',
      },
    });
    expect(response.statusCode).toBe(409);
    expect(createLocalOwner).not.toHaveBeenCalled();
  });

  it('logs in with a valid scrypt password hash', async () => {
    const salt = randomBytes(16).toString('hex');
    vi.mocked(findLocalUserByEmail).mockReturnValue({
      id: 'user-1',
      email: 'owner@example.test',
      display_name: 'Owner',
      password_salt: salt,
      password_hash: scryptSync('a-strong-password-123', salt, 64).toString('hex'),
      email_verified: false,
    });

    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'owner@example.test', password: 'a-strong-password-123' },
    });
    expect(response.statusCode).toBe(200);
    expect(createAuthSession).toHaveBeenCalledTimes(1);
    expect((response.headers['set-cookie'] as string[]).join(';')).toContain('zoula_session=');
  });

  it('rejects invalid login credentials', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'owner@example.test', password: 'wrong-password' },
    });
    expect(response.statusCode).toBe(401);
    expect(createAuthSession).not.toHaveBeenCalled();
  });

  it('revokes a session on logout', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/logout',
    });
    expect(response.statusCode).toBe(204);
    expect((response.headers['set-cookie'] as string[]).join(';')).toContain('Max-Age=0');
  });
});
