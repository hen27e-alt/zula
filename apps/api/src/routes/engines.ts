import type { FastifyInstance } from 'fastify';
import type { EngineCapabilities, EngineId, HealthResponse } from '@zula/contracts';

const ENGINE_REGISTRY: Record<EngineId, EngineCapabilities & { port: number }> = {
  story:   { engine: 'story',   version: '0.1.0', port: 8000, features: ['creative.story','creative.scene','creative.character','creative.dialogue'], languages: ['he','en'] },
  image:   { engine: 'image',   version: '0.1.0', port: 8001, features: ['text_to_image','image_edit'], languages: ['en'] },
  video:   { engine: 'video',   version: '0.1.0', port: 8002, features: ['text_to_video','image_to_video'], languages: ['en'] },
  voice:   { engine: 'voice',   version: '0.1.0', port: 8003, features: [], languages: [] },
  lipsync: { engine: 'lipsync', version: '0.1.0', port: 8004, features: [], languages: [] },
  editing: { engine: 'editing', version: '0.1.0', port: 8005, features: [], languages: [] },
  quality: { engine: 'quality', version: '0.1.0', port: 8006, features: [], languages: [] },
};

async function probeEngine(id: EngineId): Promise<{ id: EngineId; online: boolean; status: string; latencyMs: number; version?: string }> {
  const { port } = ENGINE_REGISTRY[id];
  const url = process.env[`${id.toUpperCase()}_ENGINE_URL`] ?? `http://127.0.0.1:${port}`;
  const start = Date.now();
  try {
    const res = await fetch(`${url}/health`, { signal: AbortSignal.timeout(3000) });
    const latencyMs = Date.now() - start;
    if (res.ok) {
      const body = await res.json() as HealthResponse;
      const status = body.status === 'ok' || body.status === 'degraded' ? body.status : 'down';
      return { id, online: status !== 'down', status, latencyMs, version: body.version };
    }
    return { id, online: false, status: 'down', latencyMs };
  } catch {
    return { id, online: false, status: 'down', latencyMs: Date.now() - start };
  }
}

export async function enginesRouter(app: FastifyInstance): Promise<void> {
  app.get('/', async () => ({ engines: Object.keys(ENGINE_REGISTRY) }));

  app.get('/status', async () => {
    const results = await Promise.all(
      (Object.keys(ENGINE_REGISTRY) as EngineId[]).map(probeEngine)
    );
    return { engines: results };
  });

  app.get<{ Params: { id: string } }>('/:id/capabilities', async (req, reply) => {
    const cap = ENGINE_REGISTRY[req.params.id as EngineId];
    if (!cap) return reply.code(404).send({ error: 'Engine not found' });
    const { port: _port, ...rest } = cap;
    return rest;
  });

  app.get<{ Params: { id: string } }>('/:id/health', async (req, reply) => {
    const id = req.params.id as EngineId;
    if (!ENGINE_REGISTRY[id]) return reply.code(404).send({ error: 'Engine not found' });
    const result = await probeEngine(id);
    return reply.code(result.online ? 200 : 503).send(result);
  });
}
