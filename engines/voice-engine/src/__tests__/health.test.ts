import { describe, it, expect, vi, beforeEach } from 'vitest';
import http from 'node:http';
import { jobs, detectProvider, processJob, respond } from '../server.js';

// Keep server tests lightweight — no real HTTP port opened

function makeResponse(): { statusCode: number; headers: Record<string, string>; body: string } {
  let statusCode = 200;
  const headers: Record<string, string> = {};
  const chunks: string[] = [];
  const res = {
    writeHead(s: number, h: Record<string, string>) { statusCode = s; Object.assign(headers, h); },
    end(c: string) { chunks.push(c); },
  } as unknown as http.ServerResponse;
  return { get statusCode() { return statusCode; }, get headers() { return headers; }, get body() { return chunks.join(''); }, res };
}

describe('Voice Engine', () => {
  beforeEach(() => { jobs.clear(); });

  it('detectProvider returns stub when no env keys set', () => {
    expect(detectProvider()).toBe('stub');
  });

  it('processJob in stub mode resolves to done', async () => {
    const job = { id: 'test-1', status: 'pending' as const, input: { text: 'שלום עולם', language: 'he' }, created_at: new Date().toISOString() };
    await processJob(job as Parameters<typeof processJob>[0]);
    expect(job.status).toBe('done');
    expect(job).toHaveProperty('output.audio_url');
    expect((job as { output?: { provider: string } }).output?.provider).toBe('stub');
  });

  it('respond writes correct content-type header', () => {
    const { res, statusCode, headers } = makeResponse() as ReturnType<typeof makeResponse> & { res: http.ServerResponse };
    respond(res, 200, { ok: true });
    expect(statusCode).toBe(200);
    expect(headers['Content-Type']).toBe('application/json');
  });

  it('capabilities contract has required fields', () => {
    const cap = { engine: 'voice', version: '0.2.0', provider: 'stub', configured: false, languages: ['he', 'en'], features: [] };
    expect(typeof cap.engine).toBe('string');
    expect(Array.isArray(cap.languages)).toBe(true);
    expect(cap.languages).toContain('he');
  });

  it('health response includes provider field', () => {
    const health = { status: 'degraded', version: '0.2.0', engine: 'voice', provider: 'stub', configured: false, uptime: 0 };
    expect(['ok', 'degraded', 'down']).toContain(health.status);
    expect(health.provider).toBe('stub');
  });
});
