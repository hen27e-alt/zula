import type { FastifyInstance } from 'fastify';
import type { EngineCapabilities, EngineId } from '@zula/contracts';

const ENGINE_REGISTRY: Record<EngineId, EngineCapabilities> = {
  story: {
    engine: 'story',
    version: '0.1.0',
    features: ['generate-script', 'outline', 'dialogue', 'scene-breakdown'],
    languages: ['he', 'en'],
  },
  image: {
    engine: 'image',
    version: '0.1.0',
    features: ['generate', 'style-transfer', 'upscale'],
    languages: ['he', 'en'],
  },
  video: {
    engine: 'video',
    version: '0.1.0',
    features: ['generate', 'stitch', 'transitions'],
    languages: ['he', 'en'],
  },
  voice: {
    engine: 'voice',
    version: '0.1.0',
    features: ['tts', 'clone', 'dub'],
    languages: ['he', 'en'],
  },
  lipsync: {
    engine: 'lipsync',
    version: '0.1.0',
    features: ['sync', 'dub-sync'],
    languages: ['he', 'en'],
  },
  editing: {
    engine: 'editing',
    version: '0.1.0',
    features: ['cut', 'merge', 'subtitle', 'color-grade'],
    languages: ['he', 'en'],
  },
  quality: {
    engine: 'quality',
    version: '0.1.0',
    features: ['review', 'score', 'report'],
    languages: ['he', 'en'],
  },
};

export async function enginesRouter(app: FastifyInstance): Promise<void> {
  app.get('/', async () => ({ engines: Object.keys(ENGINE_REGISTRY) }));

  app.get<{ Params: { id: string } }>('/:id/capabilities', async (req, reply) => {
    const cap = ENGINE_REGISTRY[req.params.id as EngineId];
    if (!cap) return reply.code(404).send({ error: 'Engine not found' });
    return cap;
  });
}
