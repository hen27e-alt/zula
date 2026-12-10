import { buildApp } from './app.js';

const host = process.env['API_HOST'] ?? '127.0.0.1';
const port = parseInt(process.env['API_PORT'] ?? '4100', 10);

const app = await buildApp();

try {
  await app.listen({ host, port });
  console.log(`[zula-api] running on http://${host}:${port}`);
} catch (err) {
  app.log.error(err);
  process.exit(1);
}
