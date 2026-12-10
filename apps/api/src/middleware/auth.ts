import type { FastifyRequest, FastifyReply } from 'fastify';

const PUBLIC_PATHS = new Set(['/health', '/health/']);

export async function authMiddleware(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (PUBLIC_PATHS.has(req.url)) return;

  const secret = process.env['ZULA_API_SECRET'];
  if (!secret) return; // no secret configured — open in dev

  const auth = req.headers.authorization ?? '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';

  if (token !== secret) {
    return reply.code(401).send({ error: 'Unauthorized' });
  }
}
