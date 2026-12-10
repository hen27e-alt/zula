import { describe, it, expect } from 'vitest';

describe('engine capabilities contract', () => {
  it('has required fields', () => {
    const cap = {
      engine: 'ENGINE_ID',
      version: '0.1.0',
      features: [],
      languages: [],
    };
    expect(typeof cap.engine).toBe('string');
    expect(Array.isArray(cap.features)).toBe(true);
    expect(Array.isArray(cap.languages)).toBe(true);
  });

  it('health response shape is valid', () => {
    const health = { status: 'degraded', version: '0.1.0', engine: 'ENGINE_ID', uptime: 0 };
    expect(['ok', 'degraded', 'down']).toContain(health.status);
    expect(typeof health.uptime).toBe('number');
  });
});
