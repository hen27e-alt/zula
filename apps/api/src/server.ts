import Fastify from 'fastify';
import cors from '@fastify/cors';
import rateLimit from '@fastify/rate-limit';
import { healthRouter } from './routes/health.js';
import { jobsRouter } from './routes/jobs.js';
import { enginesRouter } from './routes/engines.js';
import { authMiddleware } from './middleware/auth.js';

const app = Fastify({ logger: true });

await app.register(cors, { origin: false });
await app.register(rateLimit, { max: 120, timeWindow: '1 minute' });

app.addHook('onRequest', authMiddleware);

await app.register(healthRouter, { prefix: '/health' });
await app.register(jobsRouter, { prefix: '/api/v1/jobs' });
await app.register(enginesRouter, { prefix: '/api/v1/engines' });

const host = process.env['API_HOST'] ?? '127.0.0.1';
const port = parseInt(process.env['API_PORT'] ?? '4100', 10);

try {
  await app.listen({ host, port });
  console.log(`[zula-api] running on http://${host}:${port}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
