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

  const isWorkerCallback = /^\\/api\\/v1\\/jobs\\/[^/]+\\/status$/.test(path);
  const acceptedSecrets = (isWorkerCallback
    ? [process.env['ZULA_WORKER_SECRET']]
    : [process.env['ZULA_API_SECRET'], process.env['NEXUS_ENGINE_SECRET_ZOULA']]
  ).filter((value): value is string => Boolean(value));

  const bearer = req.headers.authorization?.startsWith('Bearer ')
    ? req.headers.authorization.slice(7)
    : '';

  if (acceptedSecrets.some((secret) => safeEqual(bearer, secret))) return;

  // An Origin header is browser metadata, not service identity. It must never
  // authenticate a production request: non-browser clients can forge it.
  // Keep the old local UI convenience only as an explicit development opt-in.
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
