import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyRequest, FastifyReply } from 'fastify';
import '../auth-context.js';
import { getAuthPrincipalByTokenHash, getSessionCsrfHash } from '../db/store.js';

const PUBLIC_PATHS = new Set([
  '/health',
  '/health/',
  '/api/v1/auth/bootstrap',
  '/api/v1/auth/login',
  '/api/v1/auth/status',
]);

function safeEqual(candidate: string, expected: string): boolean {
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function cookieValue(header: string | undefined, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(';')) {
    const index = part.indexOf('=');
    if (index < 0 || part.slice(0, index).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

export async function authMiddleware(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const path = req.url.split('?')[0] ?? req.url;
  if (PUBLIC_PATHS.has(path)) return;

  const isWorkerCallback = /^\/api\/v1\/jobs\/[^/]+\/status$/.test(path) || /^\/api\/v1\/production-jobs\/[^/]+\/(?:claim|attempts\/[^/]+\/(?:start|heartbeat|complete|fail))$/.test(path);
  const bearer = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : '';

  if (isWorkerCallback) {
    const workerSecret = process.env['ZULA_WORKER_SECRET'] ?? '';
    if (workerSecret && safeEqual(bearer, workerSecret)) return;
    if (!workerSecret && process.env['NODE_ENV'] !== 'production') return;
    return reply.code(401).send({ error: 'Unauthorized' });
  }

  const acceptedSecrets = [
    process.env['ZULA_API_SECRET'],
    process.env['NEXUS_ENGINE_SECRET_ZOULA'],
  ].filter((value): value is string => Boolean(value));
  if (acceptedSecrets.some((secret) => safeEqual(bearer, secret))) return;

  const sessionToken = cookieValue(req.headers.cookie, 'zoula_session');
  if (sessionToken) {
    const principal = getAuthPrincipalByTokenHash(createHash('sha256').update(sessionToken).digest('hex'));
    if (principal) {
      req.authPrincipal = principal;
      req.authSessionAuth = true;

      if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase())) {
        const csrfCookie = cookieValue(req.headers.cookie, 'zoula_csrf');
        const csrfHeader = req.headers['x-csrf-token'];
        const expectedHash = getSessionCsrfHash(principal.session_id);
        const suppliedHash = csrfCookie
          ? createHash('sha256').update(csrfCookie).digest('hex')
          : '';
        if (
          !csrfCookie ||
          typeof csrfHeader !== 'string' ||
          !safeEqual(csrfCookie, csrfHeader) ||
          !expectedHash ||
          !safeEqual(suppliedHash, expectedHash)
        ) {
          return reply.code(403).send({ error: 'CSRF validation failed' });
        }
      }
      return;
    }
  }

  // Development-only compatibility for local UI work. Never enabled in production.
  const allowDevelopmentOriginAuth =
    process.env['NODE_ENV'] !== 'production' &&
    process.env['ZULA_ALLOW_TRUSTED_ORIGIN_AUTH'] === 'true';
  if (allowDevelopmentOriginAuth) {
    const origin = req.headers.origin;
    const trustedOrigins = new Set(
      (process.env['ZULA_UI_ORIGINS'] ?? 'http://localhost:5200,http://127.0.0.1:5200')
        .split(',').map((value) => value.trim()).filter(Boolean),
    );
    if (origin && trustedOrigins.has(origin)) return;
  }

  if (acceptedSecrets.length === 0 && process.env['NODE_ENV'] !== 'production') return;

  return reply.code(401).send({ error: 'Unauthorized' });
}
