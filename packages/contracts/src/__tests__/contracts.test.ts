import { describe, it, expect } from 'vitest';
import type { Job, EngineCapabilities, HealthResponse, EngineId } from '../index.js';

describe('contracts type shapes', () => {
  it('Job has required fields', () => {
    const job: Job = {
      id: 'abc-123',
      engine: 'story' as EngineId,
      status: 'pending',
      input: { brief: 'test' },
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    expect(job.id).toBe('abc-123');
    expect(job.engine).toBe('story');
    expect(job.status).toBe('pending');
  });

  it('HealthResponse has required fields', () => {
    const h: HealthResponse = {
      status: 'ok',
      version: '0.1.0',
      engine: 'zula-api',
      uptime: 100,
      checked_at: new Date().toISOString(),
    };
    expect(h.status).toBe('ok');
  });

  it('EngineCapabilities has required fields', () => {
    const cap: EngineCapabilities = {
      engine: 'story' as EngineId,
      version: '0.1.0',
      features: ['generate-script'],
      languages: ['he', 'en'],
    };
    expect(cap.languages).toContain('he');
  });

  it('all 7 engine ids are valid values', () => {
    const ids: EngineId[] = ['story', 'image', 'video', 'voice', 'lipsync', 'editing', 'quality'];
    expect(ids).toHaveLength(7);
  });
});
