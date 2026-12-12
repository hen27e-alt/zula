import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { healthRouter } from './routes/health.js';
import { jobsRouter } from './routes/jobs.js';
import { enginesRouter } from './routes/engines.js';
import { eventsRouter } from './routes/events.js';
import { studioRouter } from './routes/studio.js';
import { routingRouter } from './routes/routing.js';
import { filmRouter } from './routes/film.js';
import { comfyRouter } from './routes/comfyui.js';
import { agentsRouter } from './routes/agents.js';
import { authMiddleware } from './middleware/auth.js';

export async function buildApp() {
  const app = Fastify({ logger: false });

  await app.register(cors, { origin: false });
  await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });

  app.addHook('onRequest', authMiddleware);

  await app.register(healthRouter, { prefix: '/health' });
  await app.register(jobsRouter, { prefix: '/api/v1/jobs' });
  await app.register(enginesRouter, { prefix: '/api/v1/engines' });
  await app.register(eventsRouter, { prefix: '/api/v1/events' });
  await app.register(studioRouter, { prefix: '/api/v1/studio' });
  await app.register(routingRouter, { prefix: '/api/v1/routing' });
  await app.register(filmRouter, { prefix: '/api/v1/film' });
  await app.register(agentsRouter, { prefix: '/api/v1/agents' });
  await app.register(comfyRouter,  { prefix: '/api/v1/comfy' });

  return app;
}
