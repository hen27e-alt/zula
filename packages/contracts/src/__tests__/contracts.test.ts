import { describe, it, expect } from 'vitest';
import { canTransitionJob, type Job, type EngineCapabilities, type HealthResponse, type EngineId, type CreativeProject, type ProductionJob } from '../index.js';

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


describe('production foundation contracts', () => {
  it('models a creative project independently from a production job', () => {
    const project: CreativeProject = {
      id: 'project-1',
      workspace_id: 'workspace-1',
      title: 'A short film',
      kind: 'short_film',
      status: 'draft',
      primary_language: 'he',
      languages: ['he', 'en'],
      created_by: 'user-1',
      created_at: '2026-12-23T00:00:00.000Z',
      updated_at: '2026-12-23T00:00:00.000Z',
    };
    const job: ProductionJob = {
      id: 'job-1',
      workspace_id: project.workspace_id,
      project_id: project.id,
      engine: 'story',
      operation: 'creative.story',
      status: 'created',
      input: { brief: 'A test brief' },
      output_artifact_ids: [],
      attempt_count: 0,
      correlation_id: 'corr-1',
      requested_by: project.created_by,
      created_at: project.created_at,
      updated_at: project.updated_at,
    };
    expect(job.project_id).toBe(project.id);
    expect(job.status).toBe('created');
  });

  it('allows only declared job lifecycle transitions', () => {
    expect(canTransitionJob('created', 'validated')).toBe(true);
    expect(canTransitionJob('queued', 'claimed')).toBe(true);
    expect(canTransitionJob('processing', 'validating')).toBe(true);
    expect(canTransitionJob('completed', 'queued')).toBe(false);
    expect(canTransitionJob('failed', 'processing')).toBe(false);
  });
});
