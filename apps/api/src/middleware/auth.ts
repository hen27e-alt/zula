import { timingSafeEqual } from 'node:crypto';
import type { FastifyRequest, FastifyReply } from 'fastify';

const PUBLIC_PATHS = new Set(['/health', '/health/']);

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

  const authorization = req.headers.authorization;
  const candidate = authorization?.startsWith('Bearer ') ? authorization.slice(7) : '';

  if (acceptedSecrets.some((secret) => safeEqual(candidate, secret))) return;

  // Origin is browser metadata, not an identity credential. It can be forged by
  // non-browser clients and must never grant access to job data or write actions.
  // Keep the no-secret bypass strictly limited to local development.
  if (acceptedSecrets.length === 0 && process.env['NODE_ENV'] !== 'production') return;

  return reply.code(401).send({ error: 'Unauthorized' });
}
