try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch { /* no .env file — env vars must be set externally */ }

import { buildApp } from './app.js';

const host = process.env['API_HOST'] ?? '127.0.0.1';
const port = parseInt(process.env['API_PORT'] ?? '4100', 10);

let app: Awaited<ReturnType<typeof buildApp>>;
try {
  app = await buildApp();
} catch (err) {
  console.error('[zula-api] startup error:', err);
  process.exit(1);
}

try {
  await app.listen({ host, port });
  console.log(`[zula-api] running on http://${host}:${port}`);
} catch (err) {
  console.error('[zula-api] listen error:', err);
  process.exit(1);
}
