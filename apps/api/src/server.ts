import { buildApp } from './app.js';

const host = process.env['API_HOST'] ?? '127.0.0.1';
const port = parseInt(process.env['API_PORT'] ?? '4100', 10);

if (process.env['NODE_ENV'] === 'production') {
  const secret = process.env['ZULA_API_SECRET'];
  if (!secret || secret.length < 32) {
    throw new Error('ZULA_API_SECRET must be configured with at least 32 characters in production.');
  }
}

const app = await buildApp();

try {
  await app.listen({ host, port });
  console.log(`[zula-api] running on http://${host}:${port}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
