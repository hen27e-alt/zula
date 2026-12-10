import { timingSafeEqual } from 'node:crypto';
import type { FastifyRequest, FastifyReply } from 'fastify';

const PUBLIC_PATHS = new Set(['/health', '/health/']);
const TRUSTED_UI_ORIGINS = new Set(
  (process.env['ZULA_UI_ORIGINS'] ?? 'http://localhost:5200,http://127.0.0.1:5200')
    .split(',').map((origin) => origin.trim()).filter(Boolean)
);

function safeEqual(candidate: string, expected: string): boolean {
  const a = Buffer.from(candidate);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function authMiddleware(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const path = req.url.split('?')[0] ?? req.url;
  if (PUBLIC_PATHS.has(path)) return;

  const acceptedSecrets = [
    process.env['ZULA_API_SECRET'],
    process.env['NEXUS_ENGINE_SECRET_ZOULA'],
  ].filter((value): value is string => Boolean(value));

  if (acceptedSecrets.some((secret) => safeEqual(
    req.headers.authorization?.startsWith('Bearer ') ? req.headers.authorization.slice(7) : '',
    secret
  ))) return;

  const origin = req.headers.origin;
  if (origin && TRUSTED_UI_ORIGINS.has(origin)) return;

  if (acceptedSecrets.length === 0 && process.env['NODE_ENV'] !== 'production') return;

  return reply.code(401).send({ error: 'Unauthorized' });
}
