import type { FastifyInstance } from 'fastify';

export async function healthRouter(app: FastifyInstance): Promise<void> {
  app.get('/', async () => ({
    status: 'ok',
    version: '0.1.0',
    service: 'zula-api',
    uptime: Math.floor(process.uptime()),
    checked_at: new Date().toISOString(),
  }));
}
