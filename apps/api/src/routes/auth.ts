import { createHash, randomBytes, scryptSync, timingSafeEqual, randomUUID } from 'node:crypto';
import type { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import {
  countUsers,
  createAuthSession,
  createLocalOwner,
  findLocalUserByEmail,
  revokeAuthSession,
} from '../db/store.js';

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

function safeEqual(left: string, right: string): boolean {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

function readCookie(req: FastifyRequest, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0) continue;
    if (part.slice(0, index).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

function cookieOptions(secure: boolean): string {
  return `Path=/; SameSite=Strict; Max-Age=${SESSION_TTL_SECONDS}${secure ? '; Secure' : ''}`;
}

function issueSession(
  reply: FastifyReply,
  userId: string,
  userAgent: string | undefined,
): void {
  const token = randomBytes(32).toString('base64url');
  const csrf = randomBytes(32).toString('base64url');
  const sessionId = randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  createAuthSession({
    id: sessionId,
    user_id: userId,
    token_hash: hash(token),
    csrf_hash: hash(csrf),
    expires_at: expiresAt,
    user_agent: userAgent,
  });

  const secure = process.env['NODE_ENV'] === 'production';
  reply.header('Set-Cookie', [
    `zoula_session=${encodeURIComponent(token)}; HttpOnly; ${cookieOptions(secure)}`,
    `zoula_csrf=${encodeURIComponent(csrf)}; ${cookieOptions(secure)}`,
  ]);
  reply.header('Cache-Control', 'no-store');
}

function clearSessionCookies(reply: FastifyReply): void {
  const secure = process.env['NODE_ENV'] === 'production';
  const base = `Path=/; SameSite=Strict; Max-Age=0${secure ? '; Secure' : ''}`;
  reply.header('Set-Cookie', [
    `zoula_session=; HttpOnly; ${base}`,
    `zoula_csrf=; ${base}`,
  ]);
  reply.header('Cache-Control', 'no-store');
}

export async function authRouter(app: FastifyInstance): Promise<void> {
  app.get('/status', async () => ({
    owner_initialized: countUsers() > 0,
  }));

  app.post<{
    Body: { email: string; display_name: string; password: string; workspace_name: string };
  }>('/bootstrap', {
    config: { rateLimit: { max: 5, timeWindow: '1 hour' } },
    schema: {
      body: {
        type: 'object',
        required: ['email', 'display_name', 'password', 'workspace_name'],
        additionalProperties: false,
        properties: {
          email: { type: 'string', format: 'email', maxLength: 254 },
          display_name: { type: 'string', minLength: 2, maxLength: 120 },
          password: { type: 'string', minLength: 12, maxLength: 256 },
          workspace_name: { type: 'string', minLength: 2, maxLength: 120 },
        },
      },
    },
  }, async (req, reply) => {
    const configuredToken = process.env['ZULA_BOOTSTRAP_TOKEN'] ?? '';
    const suppliedToken = req.headers['x-bootstrap-token'];
    if (!configuredToken || typeof suppliedToken !== 'string' || !safeEqual(suppliedToken, configuredToken)) {
      return reply.code(401).send({ error: 'Invalid bootstrap credential' });
    }
    if (countUsers() > 0) return reply.code(409).send({ error: 'Owner bootstrap has already been completed' });

    const salt = randomBytes(16).toString('hex');
    const passwordHash = scryptSync(req.body.password, salt, 64).toString('hex');
    let owner;
    try {
      owner = createLocalOwner({
        id: randomUUID(),
        email: req.body.email.trim().toLowerCase(),
        display_name: req.body.display_name.trim(),
        password_salt: salt,
        password_hash: passwordHash,
      }, req.body.workspace_name.trim());
    } catch (error) {
      if (error instanceof Error && error.message === 'OWNER_ALREADY_INITIALIZED') {
        return reply.code(409).send({ error: 'Owner bootstrap has already been completed' });
      }
      throw error;
    }

    issueSession(reply, owner.user_id, req.headers['user-agent']);
    return reply.code(201).send({
      user: { id: owner.user_id, email: owner.email, display_name: owner.display_name },
      workspace_memberships: owner.workspace_memberships,
    });
  });

  app.post<{ Body: { email: string; password: string } }>('/login', {
    config: { rateLimit: { max: 10, timeWindow: '15 minutes' } },
    schema: {
      body: {
        type: 'object',
        required: ['email', 'password'],
        additionalProperties: false,
        properties: {
          email: { type: 'string', format: 'email', maxLength: 254 },
          password: { type: 'string', minLength: 1, maxLength: 256 },
        },
      },
    },
  }, async (req, reply) => {
    const user = findLocalUserByEmail(req.body.email);
    if (!user) return reply.code(401).send({ error: 'Invalid email or password' });

    const candidate = scryptSync(req.body.password, user.password_salt, 64).toString('hex');
    if (!safeEqual(candidate, user.password_hash)) {
      return reply.code(401).send({ error: 'Invalid email or password' });
    }

    issueSession(reply, user.id, req.headers['user-agent']);
    return reply.code(200).send({
      user: { id: user.id, email: user.email, display_name: user.display_name },
    });
  });

  app.get('/me', async (req, reply) => {
    if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
    return {
      user: {
        id: req.authPrincipal.user_id,
        email: req.authPrincipal.email,
        display_name: req.authPrincipal.display_name,
      },
      workspace_memberships: req.authPrincipal.workspace_memberships,
    };
  });

  app.post('/logout', async (req, reply) => {
    if (req.authPrincipal) revokeAuthSession(req.authPrincipal.session_id);
    clearSessionCookies(reply);
    return reply.code(204).send();
  });
}
