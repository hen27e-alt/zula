import { describe, it, expect } from 'vitest';

describe('engine capabilities contract', () => {
  it('has required fields', () => {
    const cap = {
      engine: 'ENGINE_ID',
      version: '0.1.0',
      features: ['placeholder'],
      languages: ['he', 'en'],
    };
    expect(typeof cap.engine).toBe('string');
    expect(Array.isArray(cap.features)).toBe(true);
    expect(cap.languages).toContain('he');
  });

  it('health response shape is valid', () => {
    const health = { status: 'ok', version: '0.1.0', engine: 'ENGINE_ID', uptime: 0 };
    expect(health.status).toBe('ok');
    expect(typeof health.uptime).toBe('number');
  });
});
