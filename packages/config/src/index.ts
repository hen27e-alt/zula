function getEnv(key: string, fallback?: string): string {
  const val = process.env[key] ?? fallback;
  if (val === undefined) throw new Error(`Missing required env var: ${key}`);
  return val;
}

function getEnvInt(key: string, fallback: number): number {
  const val = process.env[key];
  if (!val) return fallback;
  const n = parseInt(val, 10);
  if (isNaN(n)) throw new Error(`Env var ${key} must be an integer`);
  return n;
}

export const config = {
  env: (process.env['NODE_ENV'] ?? 'development') as 'development' | 'production' | 'test',
  api: {
    host: process.env['API_HOST'] ?? '127.0.0.1',
    port: getEnvInt('API_PORT', 4100),
    secret: process.env['ZULA_API_SECRET'] ?? '',
  },
  redis: {
    url: process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379',
  },
  engines: {
    story: process.env['STORY_ENGINE_URL'] ?? 'http://127.0.0.1:8000',
    image: process.env['IMAGE_ENGINE_URL'] ?? '',
    video: process.env['VIDEO_ENGINE_URL'] ?? '',
    voice: process.env['VOICE_ENGINE_URL'] ?? '',
    lipsync: process.env['LIPSYNC_ENGINE_URL'] ?? '',
    editing: process.env['EDITING_ENGINE_URL'] ?? '',
    quality: process.env['QUALITY_ENGINE_URL'] ?? '',
  },
};

export { getEnv, getEnvInt };
