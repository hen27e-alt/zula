import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { runMigrations } from '../migrations.js';
import {
  cancelQueuedProductionJob,
  claimNextProductionJob,
  completeProductionAttempt,
  createProductionJob,
  failProductionAttempt,
  getJobAttempts,
  getProductionJob,
  heartbeatProductionAttempt,
  listPendingJobOutbox,
  markJobOutboxDispatched,
  recoverExpiredProductionLeases,
  startProductionAttempt,
} from '../orchestration-repository.js';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (path: string) => any };

let database: any;
const now = new Date().toISOString();

function seedProject(userId = 'user-1') {
  database.prepare(
    'INSERT INTO users (id,email,display_name,auth_provider,auth_subject,created_at,updated_at) VALUES (?,?,?,?,?,?,?)'
  ).run(userId, `${userId}@example.test`, 'Test User', 'test', userId, now, now);
  database.prepare(
    'INSERT INTO workspaces (id,name,slug,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?)'
  ).run('workspace-1', 'Workspace', 'workspace-1', userId, now, now);
  database.prepare(
    'INSERT INTO workspace_memberships (id,workspace_id,user_id,role,created_at,updated_at) VALUES (?,?,?,?,?,?)'
  ).run('membership-1', 'workspace-1', userId, 'owner', now, now);
  database.prepare(
    `INSERT INTO projects
     (id,workspace_id,title,kind,status,primary_language,languages_json,created_by,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  ).run('project-1', 'workspace-1', 'Project', 'series', 'active', 'he', '["he"]', userId, now, now);
}

const request = {
  project_id: 'project-1',
  engine: 'story' as const,
  operation: 'creative.story',
  input: { brief: 'A story about a missing city', language: 'he' },
  idempotency_key: 'request-1',
};

beforeEach(() => {
  database = new DatabaseSync(':memory:');
  database.exec('PRAGMA foreign_keys = ON');
  runMigrations(database);
  seedProject();
});

afterEach(() => {
  database?.close();
});

describe('durable production job orchestration', () => {
  it('creates a queued job and a durable outbox event', () => {
    const created = createProductionJob(database, request, 'user-1');
    expect(created.reused).toBe(false);
    expect(created.job.status).toBe('queued');
    expect(listPendingJobOutbox(database)).toHaveLength(1);
  });

  it('reuses identical idempotent submissions and rejects changed payloads', () => {
    const first = createProductionJob(database, request, 'user-1');
    const second = createProductionJob(database, request, 'user-1');
    expect(second.reused).toBe(true);
    expect(second.job.id).toBe(first.job.id);

    expect(() => createProductionJob(database, {
      ...request,
      input: { brief: 'A different story' },
    }, 'user-1')).toThrow('IDEMPOTENCY_CONFLICT');
  });

  it('does not allow a user outside the project workspace to submit work', () => {
    database.prepare(
      'INSERT INTO users (id,email,display_name,auth_provider,auth_subject,created_at,updated_at) VALUES (?,?,?,?,?,?,?)'
    ).run('user-2', 'user2@example.test', 'Other User', 'test', 'user-2', now, now);
    expect(() => createProductionJob(database, request, 'user-2')).toThrow('PROJECT_FORBIDDEN');
  });

  it('claims a job with a lease, starts it and completes it', () => {
    const created = createProductionJob(database, request, 'user-1');
    const claimed = claimNextProductionJob(database, 'worker-1', 30000);
    expect(claimed?.job.id).toBe(created.job.id);
    expect(claimed?.attempt.attempt_number).toBe(1);
    const storedLease = database.prepare(
      'SELECT lease_token, lease_token_hash FROM job_attempts WHERE id = ?'
    ).get(claimed!.attempt.id);
    expect(storedLease.lease_token).toBeNull();
    expect(storedLease.lease_token_hash).not.toBe(claimed!.lease_token);
    expect(startProductionAttempt(
      database, created.job.id, claimed!.attempt.id, claimed!.lease_token, claimed!.attempt.lease_epoch,
    )).toBe(true);
    expect(heartbeatProductionAttempt(
      database, created.job.id, claimed!.attempt.id, claimed!.lease_token, claimed!.attempt.lease_epoch, 30000,
    )).toBe(true);
    expect(completeProductionAttempt(
      database, created.job.id, claimed!.attempt.id, claimed!.lease_token, claimed!.attempt.lease_epoch, [],
    )).toBe(true);
    expect(getProductionJob(database, created.job.id)?.status).toBe('completed');
    expect(getJobAttempts(database, created.job.id)[0]?.status).toBe('succeeded');
  });

  it('rejects stale worker completion after a retry creates a new lease epoch', () => {
    const created = createProductionJob(database, request, 'user-1');
    const first = claimNextProductionJob(database, 'worker-1', 30000)!;
    expect(startProductionAttempt(
      database, created.job.id, first.attempt.id, first.lease_token, first.attempt.lease_epoch,
    )).toBe(true);
    expect(failProductionAttempt(
      database, created.job.id, first.attempt.id, first.lease_token, first.attempt.lease_epoch,
      { failure_class: 'provider', error_code: 'TEMPORARY', safe_error_message: 'Temporary failure', retryable: true },
    )).toBe(true);

    const second = claimNextProductionJob(database, 'worker-2', 30000)!;
    expect(second.attempt.attempt_number).toBe(2);
    expect(second.attempt.lease_epoch).toBeGreaterThan(first.attempt.lease_epoch);
    expect(completeProductionAttempt(
      database, created.job.id, first.attempt.id, first.lease_token, first.attempt.lease_epoch, [],
    )).toBe(false);
    expect(getJobAttempts(database, created.job.id)).toHaveLength(2);
  });

  it('recovers an expired worker lease and requeues the job', () => {
    const created = createProductionJob(database, request, 'user-1');
    const claimed = claimNextProductionJob(database, 'worker-1', 5000)!;
    database.prepare('UPDATE job_attempts SET lease_expires_at = ? WHERE id = ?')
      .run(new Date(Date.now() - 1000).toISOString(), claimed.attempt.id);

    expect(recoverExpiredProductionLeases(database)).toBe(1);
    expect(getProductionJob(database, created.job.id)?.status).toBe('queued');
    expect(getJobAttempts(database, created.job.id)[0]?.status).toBe('lease_expired');
  });

  it('requires a ready project artifact before completing a media job', () => {
    const mediaRequest = {
      ...request,
      engine: 'video' as const,
      operation: 'video.generate',
      idempotency_key: 'video-request-1',
    };
    const created = createProductionJob(database, mediaRequest, 'user-1');
    const claimed = claimNextProductionJob(database, 'worker-video', 30000)!;
    expect(startProductionAttempt(
      database, created.job.id, claimed.attempt.id, claimed.lease_token, claimed.attempt.lease_epoch,
    )).toBe(true);

    expect(() => completeProductionAttempt(
      database, created.job.id, claimed.attempt.id, claimed.lease_token, claimed.attempt.lease_epoch, [],
    )).toThrow('ARTIFACTS_REQUIRED');

    database.prepare(
      `INSERT INTO artifacts
       (id,workspace_id,project_id,kind,status,storage_key,file_name,mime_type,byte_size,sha256,created_by,created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
    ).run('artifact-1', 'workspace-1', 'project-1', 'video', 'ready',
      'projects/project-1/video.mp4', 'video.mp4', 'video/mp4', 1024, 'a'.repeat(64), 'user-1', now);

    expect(completeProductionAttempt(
      database, created.job.id, claimed.attempt.id, claimed.lease_token,
      claimed.attempt.lease_epoch, ['artifact-1'], { status: 'ready' },
    )).toBe(true);
    expect(getProductionJob(database, created.job.id)?.output_artifact_ids).toEqual(['artifact-1']);
  });

  it('does not auto-retry an expired lease after provider execution may have started', () => {
    const created = createProductionJob(database, request, 'user-1');
    const claimed = claimNextProductionJob(database, 'worker-1', 5000)!;
    expect(startProductionAttempt(
      database, created.job.id, claimed.attempt.id, claimed.lease_token, claimed.attempt.lease_epoch,
    )).toBe(true);
    database.prepare('UPDATE job_attempts SET lease_expires_at = ? WHERE id = ?')
      .run(new Date(Date.now() - 1000).toISOString(), claimed.attempt.id);

    expect(recoverExpiredProductionLeases(database)).toBe(1);
    expect(getProductionJob(database, created.job.id)?.status).toBe('failed');
    expect(getJobAttempts(database, created.job.id)[0]?.safe_error_message)
      .toContain('provider outcome is unknown');
  });

  it('cancels only a queued job', () => {
    const created = createProductionJob(database, request, 'user-1');
    expect(cancelQueuedProductionJob(database, created.job.id)).toBe(true);
    expect(cancelQueuedProductionJob(database, created.job.id)).toBe(false);
    expect(getProductionJob(database, created.job.id)?.status).toBe('cancelled');
  });

  it('marks a dispatched outbox record after queue publication', () => {
    createProductionJob(database, request, 'user-1');
    const [event] = listPendingJobOutbox(database);
    expect(event).toBeDefined();
    expect(markJobOutboxDispatched(database, event!['id'] as string)).toBe(true);
    expect(listPendingJobOutbox(database)).toHaveLength(0);
  });
});
