import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { jobsRouter } from './routes/jobs.js';
import { enginesRouter } from './routes/engines.js';
import { eventsRouter } from './routes/events.js';
import { studioRouter } from './routes/studio.js';
import { authMiddleware } from './middleware/auth.js';
import { nexusAdapterRouter } from './routes/nexus-adapter.js';
import { projectsRouter } from './routes/projects.js';
import { shotsRouter } from './routes/shots.js';
import { workflowsRouter } from './routes/workflows.js';
import { intentRoutes } from './routes/intent.js';
import { produceRoutes } from './routes/produce.js';
import { closeQueue } from './queue.js';
import { closeDb } from './db/store.js';

export async function buildApp() {
  const app = Fastify({ logger: false });

  await app.register(cors, { origin: false });
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });

  app.addHook('onRequest', authMiddleware);
  app.addHook('onClose', async () => {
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

  await app.register(jobsRouter, { prefix: '/api/v1/jobs' });
  await app.register(enginesRouter, { prefix: '/api/v1/engines' });
  await app.register(eventsRouter, { prefix: '/api/v1/events' });
  await app.register(studioRouter, { prefix: '/api/v1/studio' });
  await app.register(nexusAdapterRouter);
  await app.register(projectsRouter, { prefix: '/api/v1' });
  await app.register(shotsRouter, { prefix: '/api/v1' });
  await app.register(workflowsRouter, { prefix: '/api/v1/workflows' });
  await app.register(intentRoutes);
  await app.register(produceRoutes);

  return app;
}
