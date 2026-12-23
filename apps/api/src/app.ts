import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { jobsRouter } from './routes/jobs.js';
import { enginesRouter } from './routes/engines.js';
import { eventsRouter } from './routes/events.js';
import { studioRouter } from './routes/studio.js';
import { authMiddleware } from './middleware/auth.js';
import { authRouter } from './routes/auth.js';
import { projectsRouter } from './routes/projects.js';
import { productionJobsRouter } from './routes/production-jobs.js';
import { startProductionOutboxDispatcher, stopProductionOutboxDispatcher } from './outbox-dispatcher.js';
import { nexusAdapterRouter } from './routes/nexus-adapter.js';
import { closeQueue } from './queue.js';
import { closeDb } from './db/store.js';

export async function buildApp() {
  if (process.env['NODE_ENV'] === 'production') {
    for (const name of ['ZULA_API_SECRET', 'ZULA_WORKER_SECRET']) {
      const value = process.env[name] ?? '';
      if (value.length < 32) throw new Error(`${name} must contain at least 32 characters in production`);
    }
  }
  const app = Fastify({ logger: false });

  await app.register(cors, { origin: false });
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });

  app.addHook('onRequest', authMiddleware);
  app.addHook('onClose', async () => {
    stopProductionOutboxDispatcher();
    await closeQueue();
    closeDb();
  });

  // Exact health path required by the NEXUS Engine Adapter contract.
  app.get('/health', async () => ({
    status: 'ok',
    version: '0.1.0',
    service: 'zula-api',
    uptime: Math.floor(process.uptime()),
    checked_at: new Date().toISOString(),
  }));

  await app.register(authRouter, { prefix: '/api/v1/auth' });
  await app.register(projectsRouter, { prefix: '/api/v1/projects' });
  await app.register(productionJobsRouter, { prefix: '/api/v1/production-jobs' });
  await app.register(jobsRouter, { prefix: '/api/v1/jobs' });
  await app.register(enginesRouter, { prefix: '/api/v1/engines' });
  await app.register(eventsRouter, { prefix: '/api/v1/events' });
  await app.register(studioRouter, { prefix: '/api/v1/studio' });
  await app.register(nexusAdapterRouter);

  if (process.env['NODE_ENV'] !== 'test') startProductionOutboxDispatcher();
  return app;
}
