import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { ProductionJob, JobAttempt, SubmitJobRequest, FailureClass } from '@zula/contracts';

type SqlValue = string | number | bigint | null | Uint8Array;
interface SqliteStatement {
  get(...values: SqlValue[]): Record<string, unknown> | undefined;
  all(...values: SqlValue[]): Array<Record<string, unknown>>;
  run(...values: SqlValue[]): { changes: number | bigint };
}
export interface SqliteDatabase {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
}

export interface ClaimedProductionJob {
  job: ProductionJob;
  attempt: JobAttempt;
  lease_token: string;
}

export interface SubmitProductionJob extends SubmitJobRequest {}

function stableValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(stableValue);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([key, item]) => [key, stableValue(item)]),
    );
  }
  return value;
}

function requestFingerprint(request: SubmitProductionJob): string {
  return createHash('sha256').update(JSON.stringify(stableValue({
    project_id: request.project_id,
    production_id: request.production_id ?? null,
    engine: request.engine,
    operation: request.operation,
    input: request.input,
  }))).digest('hex');
}

function rowToJob(row: Record<string, unknown>): ProductionJob {
  return {
    id: row['id'] as string,
    workspace_id: row['workspace_id'] as string,
    project_id: row['project_id'] as string,
    ...(row['production_id'] ? { production_id: row['production_id'] as string } : {}),
    engine: row['engine'] as ProductionJob['engine'],
    operation: row['operation'] as string,
    status: row['status'] as ProductionJob['status'],
    input: JSON.parse(row['input_json'] as string) as Record<string, unknown>,
    output_artifact_ids: JSON.parse(row['output_artifact_ids_json'] as string) as string[],
    ...(row['result_json'] ? { result: JSON.parse(row['result_json'] as string) as Record<string, unknown> } : {}),
    ...(row['active_attempt_id'] ? { active_attempt_id: row['active_attempt_id'] as string } : {}),
    attempt_count: Number(row['attempt_count']),
    ...(row['idempotency_key'] ? { idempotency_key: row['idempotency_key'] as string } : {}),
    correlation_id: row['correlation_id'] as string,
    requested_by: row['requested_by'] as string,
    created_at: row['created_at'] as string,
    updated_at: row['updated_at'] as string,
    ...(row['completed_at'] ? { completed_at: row['completed_at'] as string } : {}),
  };
}

function rowToAttempt(row: Record<string, unknown>): JobAttempt {
  return {
    id: row['id'] as string,
    job_id: row['job_id'] as string,
    attempt_number: Number(row['attempt_number']),
    status: row['status'] as JobAttempt['status'],
    ...(row['worker_id'] ? { worker_id: row['worker_id'] as string } : {}),
    lease_epoch: Number(row['lease_epoch']),
    ...(row['lease_expires_at'] ? { lease_expires_at: row['lease_expires_at'] as string } : {}),
    ...(row['heartbeat_at'] ? { heartbeat_at: row['heartbeat_at'] as string } : {}),
    ...(row['started_at'] ? { started_at: row['started_at'] as string } : {}),
    ...(row['finished_at'] ? { finished_at: row['finished_at'] as string } : {}),
    ...(row['failure_class'] ? { failure_class: row['failure_class'] as FailureClass } : {}),
    ...(row['error_code'] ? { error_code: row['error_code'] as string } : {}),
    ...(row['safe_error_message'] ? { safe_error_message: row['safe_error_message'] as string } : {}),
    ...(row['provider_request_id'] ? { provider_request_id: row['provider_request_id'] as string } : {}),
    created_at: row['created_at'] as string,
  };
}

function recordProgress(
  database: SqliteDatabase,
  jobId: string,
  attemptId: string | null,
  stage: string,
  message: string,
  progressPercent?: number,
): void {
  const row = database.prepare(
    'SELECT COALESCE(MAX(sequence), 0) AS latest FROM job_progress_events WHERE job_id = ?'
  ).get(jobId);
  const sequence = Number(row?.['latest'] ?? 0) + 1;
  database.prepare(
    `INSERT INTO job_progress_events
     (id,job_id,attempt_id,sequence,stage,progress_percent,message,created_at)
     VALUES (?,?,?,?,?,?,?,?)`
  ).run(randomUUID(), jobId, attemptId, sequence, stage,
    progressPercent ?? null, message, new Date().toISOString());
}

function insertOutbox(database: SqliteDatabase, job: ProductionJob): void {
  database.prepare(
    `INSERT INTO job_outbox (id,job_id,event_type,payload_json,status,created_at)
     VALUES (?,?, 'job.dispatch', ?, 'pending', ?)`
  ).run(randomUUID(), job.id, JSON.stringify({
    jobId: job.id,
    engine: job.engine,
    operation: job.operation,
    input: job.input,
    correlationId: job.correlation_id,
  }), new Date().toISOString());
}

export function createProductionJob(
  database: SqliteDatabase,
  request: SubmitProductionJob,
  requestedBy: string,
): { job: ProductionJob; reused: boolean } {
  const now = new Date().toISOString();
  const fingerprint = requestFingerprint(request);
  database.exec('BEGIN IMMEDIATE');
  try {
    const project = database.prepare(
      `SELECT p.id, p.workspace_id FROM projects p
       JOIN workspace_memberships m ON m.workspace_id = p.workspace_id
       JOIN workspaces w ON w.id = p.workspace_id
       WHERE p.id = ? AND m.user_id = ? AND m.status = 'active' AND w.status = 'active'
         AND m.role IN ('owner', 'admin', 'producer', 'creator')`
    ).get(request.project_id, requestedBy);
    if (!project) throw new Error('PROJECT_FORBIDDEN');
    if (request.production_id) {
      const production = database.prepare(
        'SELECT id FROM productions WHERE id = ? AND project_id = ?'
      ).get(request.production_id, request.project_id);
      if (!production) throw new Error('PRODUCTION_NOT_FOUND');
    }

    const existing = database.prepare(
      'SELECT * FROM production_jobs WHERE workspace_id = ? AND idempotency_key = ?'
    ).get(project['workspace_id'] as string, request.idempotency_key);
    if (existing) {
      if (existing['request_hash'] !== fingerprint) throw new Error('IDEMPOTENCY_CONFLICT');
      database.exec('COMMIT');
      return { job: rowToJob(existing), reused: true };
    }

    const jobId = randomUUID();
    const job: ProductionJob = {
      id: jobId,
      workspace_id: project['workspace_id'] as string,
      project_id: request.project_id,
      ...(request.production_id ? { production_id: request.production_id } : {}),
      engine: request.engine,
      operation: request.operation,
      status: 'queued',
      input: request.input,
      output_artifact_ids: [],
      attempt_count: 0,
      idempotency_key: request.idempotency_key,
      correlation_id: request.correlation_id ?? randomUUID(),
      requested_by: requestedBy,
      created_at: now,
      updated_at: now,
    };
    database.prepare(
      `INSERT INTO production_jobs
       (id,workspace_id,project_id,production_id,engine,operation,status,input_json,
        output_artifact_ids_json,attempt_count,idempotency_key,correlation_id,requested_by,
        created_at,updated_at,request_hash)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).run(job.id, job.workspace_id, job.project_id, job.production_id ?? null, job.engine,
      job.operation, job.status, JSON.stringify(job.input), '[]', 0, job.idempotency_key!,
      job.correlation_id, job.requested_by, now, now, fingerprint);
    insertOutbox(database, job);
    recordProgress(database, job.id, null, 'queued', 'Job accepted and queued', 0);
    database.exec('COMMIT');
    return { job, reused: false };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function claimNextProductionJob(
  database: SqliteDatabase,
  workerId: string,
  leaseDurationMs: number,
  maxAttempts = 3,
): ClaimedProductionJob | null {
  if (!workerId.trim() || leaseDurationMs < 5000 || leaseDurationMs > 10 * 60 * 1000) {
    throw new Error('INVALID_LEASE_CONFIGURATION');
  }
  const now = new Date();
  database.exec('BEGIN IMMEDIATE');
  try {
    const row = database.prepare(
      `SELECT * FROM production_jobs
       WHERE status = 'queued' AND attempt_count < ?
       ORDER BY created_at ASC LIMIT 1`
    ).get(maxAttempts);
    if (!row) {
      database.exec('COMMIT');
      return null;
    }

    const job = rowToJob(row);
    const attemptNumber = job.attempt_count + 1;
    const epochRow = database.prepare(
      'SELECT COALESCE(MAX(lease_epoch), 0) AS latest FROM job_attempts WHERE job_id = ?'
    ).get(job.id);
    const leaseEpoch = Number(epochRow?.['latest'] ?? 0) + 1;
    const attemptId = randomUUID();
    const leaseToken = randomBytes(32).toString('hex');
    const heartbeatAt = now.toISOString();
    const leaseExpiresAt = new Date(now.getTime() + leaseDurationMs).toISOString();

    database.prepare(
      `INSERT INTO job_attempts
       (id,job_id,attempt_number,status,worker_id,lease_token_hash,lease_epoch,
        lease_expires_at,heartbeat_at,created_at)
       VALUES (?,?,?,'claimed',?,?,?,?,?,?)`
    ).run(attemptId, job.id, attemptNumber, workerId, createHash('sha256').update(leaseToken).digest('hex'), leaseEpoch,
      leaseExpiresAt, heartbeatAt, heartbeatAt);
    database.prepare(
      `UPDATE production_jobs SET status = 'claimed', active_attempt_id = ?,
       attempt_count = ?, updated_at = ? WHERE id = ? AND status = 'queued'`
    ).run(attemptId, attemptNumber, heartbeatAt, job.id);
    recordProgress(database, job.id, attemptId, 'claimed', `Claimed by ${workerId}`, 5);
    database.exec('COMMIT');

    const attempt: JobAttempt = {
      id: attemptId,
      job_id: job.id,
      attempt_number: attemptNumber,
      status: 'claimed',
      worker_id: workerId,
      lease_epoch: leaseEpoch,
      lease_expires_at: leaseExpiresAt,
      heartbeat_at: heartbeatAt,
      created_at: heartbeatAt,
    };
    return {
      job: { ...job, status: 'claimed', active_attempt_id: attemptId, attempt_count: attemptNumber, updated_at: heartbeatAt },
      attempt,
      lease_token: leaseToken,
    };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

function activeLease(
  database: SqliteDatabase,
  jobId: string,
  attemptId: string,
  leaseToken: string,
  leaseEpoch: number,
): Record<string, unknown> | undefined {
  return database.prepare(
    `SELECT a.*, j.project_id, j.workspace_id, j.status AS job_status
     FROM job_attempts a JOIN production_jobs j ON j.id = a.job_id
     WHERE a.id = ? AND a.job_id = ? AND j.active_attempt_id = ?
       AND a.lease_token_hash = ? AND a.lease_epoch = ?
       AND a.lease_expires_at > ? AND a.status IN ('claimed', 'processing', 'validating')`
  ).get(attemptId, jobId, attemptId, createHash('sha256').update(leaseToken).digest('hex'), leaseEpoch, new Date().toISOString());
}

export function startProductionAttempt(
  database: SqliteDatabase,
  jobId: string,
  attemptId: string,
  leaseToken: string,
  leaseEpoch: number,
): boolean {
  database.exec('BEGIN IMMEDIATE');
  try {
    if (!activeLease(database, jobId, attemptId, leaseToken, leaseEpoch)) {
      database.exec('ROLLBACK');
      return false;
    }
    const now = new Date().toISOString();
    database.prepare(
      `UPDATE job_attempts SET status = 'processing', started_at = ?
       WHERE id = ? AND lease_token_hash = ? AND lease_epoch = ?`
    ).run(now, attemptId, createHash('sha256').update(leaseToken).digest('hex'), leaseEpoch);
    database.prepare(
      `UPDATE production_jobs SET status = 'processing', updated_at = ?
       WHERE id = ? AND active_attempt_id = ?`
    ).run(now, jobId, attemptId);
    recordProgress(database, jobId, attemptId, 'processing', 'Worker started processing', 10);
    database.exec('COMMIT');
    return true;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function heartbeatProductionAttempt(
  database: SqliteDatabase,
  jobId: string,
  attemptId: string,
  leaseToken: string,
  leaseEpoch: number,
  leaseDurationMs: number,
): boolean {
  if (leaseDurationMs < 5000 || leaseDurationMs > 10 * 60 * 1000) throw new Error('INVALID_LEASE_CONFIGURATION');
  const now = new Date();
  const result = database.prepare(
    `UPDATE job_attempts SET heartbeat_at = ?, lease_expires_at = ?
     WHERE id = ? AND job_id = ? AND lease_token_hash = ? AND lease_epoch = ?
       AND lease_expires_at > ? AND status IN ('claimed', 'processing', 'validating')`
  ).run(now.toISOString(), new Date(now.getTime() + leaseDurationMs).toISOString(),
    attemptId, jobId, createHash('sha256').update(leaseToken).digest('hex'), leaseEpoch, now.toISOString());
  return Number(result.changes) === 1;
}

export function completeProductionAttempt(
  database: SqliteDatabase,
  jobId: string,
  attemptId: string,
  leaseToken: string,
  leaseEpoch: number,
  artifactIds: string[] = [],
  result?: Record<string, unknown>,
): boolean {
  database.exec('BEGIN IMMEDIATE');
  try {
    const lease = activeLease(database, jobId, attemptId, leaseToken, leaseEpoch);
    if (!lease) {
      database.exec('ROLLBACK');
      return false;
    }
    const jobDetails = database.prepare('SELECT engine FROM production_jobs WHERE id = ?').get(jobId);
    if (jobDetails && ['image', 'video', 'voice', 'lipsync', 'editing', 'quality'].includes(jobDetails['engine'] as string) && artifactIds.length === 0) {
      throw new Error('ARTIFACTS_REQUIRED');
    }
    for (const artifactId of artifactIds) {
      const artifact = database.prepare(
        `SELECT id FROM artifacts
         WHERE id = ? AND project_id = ? AND workspace_id = ? AND status = 'ready'`
      ).get(artifactId, lease['project_id'] as string, lease['workspace_id'] as string);
      if (!artifact) throw new Error('ARTIFACT_NOT_READY_OR_NOT_OWNED');
    }

    const now = new Date().toISOString();
    database.prepare(
      `UPDATE job_attempts SET status = 'succeeded', finished_at = ?
       WHERE id = ? AND lease_token_hash = ? AND lease_epoch = ?`
    ).run(now, attemptId, createHash('sha256').update(leaseToken).digest('hex'), leaseEpoch);
    database.prepare(
      `UPDATE production_jobs SET status = 'completed', output_artifact_ids_json = ?,
       result_json = ?, updated_at = ?, completed_at = ? WHERE id = ? AND active_attempt_id = ?`
    ).run(JSON.stringify(artifactIds), result ? JSON.stringify(result) : null, now, now, jobId, attemptId);
    recordProgress(database, jobId, attemptId, 'completed', 'Job completed and output validated', 100);
    database.exec('COMMIT');
    return true;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function failProductionAttempt(
  database: SqliteDatabase,
  jobId: string,
  attemptId: string,
  leaseToken: string,
  leaseEpoch: number,
  failure: {
    failure_class: FailureClass;
    error_code: string;
    safe_error_message: string;
    retryable: boolean;
  },
  maxAttempts = 3,
): boolean {
  database.exec('BEGIN IMMEDIATE');
  try {
    const lease = activeLease(database, jobId, attemptId, leaseToken, leaseEpoch);
    if (!lease) {
      database.exec('ROLLBACK');
      return false;
    }
    const job = database.prepare('SELECT * FROM production_jobs WHERE id = ?').get(jobId);
    if (!job) throw new Error('JOB_NOT_FOUND');
    const attemptCount = Number(job['attempt_count']);
    const shouldRetry = failure.retryable && attemptCount < maxAttempts;
    const now = new Date().toISOString();
    database.prepare(
      `UPDATE job_attempts SET status = 'failed', finished_at = ?, failure_class = ?,
       error_code = ?, safe_error_message = ?
       WHERE id = ? AND lease_token_hash = ? AND lease_epoch = ?`
    ).run(now, failure.failure_class, failure.error_code, failure.safe_error_message,
      attemptId, createHash('sha256').update(leaseToken).digest('hex'), leaseEpoch);
    database.prepare(
      'UPDATE production_jobs SET status = ?, active_attempt_id = NULL, updated_at = ? WHERE id = ? AND active_attempt_id = ?'
    ).run(shouldRetry ? 'queued' : 'failed', now, jobId, attemptId);
    recordProgress(database, jobId, attemptId, shouldRetry ? 'retry_queued' : 'failed',
      failure.safe_error_message, shouldRetry ? 0 : undefined);
    if (shouldRetry) {
      const updated = rowToJob(database.prepare('SELECT * FROM production_jobs WHERE id = ?').get(jobId)!);
      insertOutbox(database, updated);
    }
    database.exec('COMMIT');
    return true;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function cancelQueuedProductionJob(database: SqliteDatabase, jobId: string): boolean {
  const now = new Date().toISOString();
  const result = database.prepare(
    `UPDATE production_jobs SET status = 'cancelled', updated_at = ?
     WHERE id = ? AND status = 'queued'`
  ).run(now, jobId);
  if (Number(result.changes) === 1) {
    recordProgress(database, jobId, null, 'cancelled', 'Cancelled before worker claim');
    return true;
  }
  return false;
}

export function getProductionJob(database: SqliteDatabase, jobId: string): ProductionJob | null {
  const row = database.prepare('SELECT * FROM production_jobs WHERE id = ?').get(jobId);
  return row ? rowToJob(row) : null;
}

export function getJobAttempts(database: SqliteDatabase, jobId: string): JobAttempt[] {
  return database.prepare(
    'SELECT * FROM job_attempts WHERE job_id = ? ORDER BY attempt_number ASC'
  ).all(jobId).map(rowToAttempt);
}

export function listPendingJobOutbox(database: SqliteDatabase, limit = 50): Array<Record<string, unknown>> {
  return database.prepare(
    `SELECT * FROM job_outbox
     WHERE status = 'pending' AND (next_attempt_at IS NULL OR next_attempt_at <= ?)
     ORDER BY created_at ASC LIMIT ?`
  ).all(new Date().toISOString(), Math.max(1, Math.min(200, limit)));
}

export function markJobOutboxDispatched(database: SqliteDatabase, outboxId: string): boolean {
  const result = database.prepare(
    `UPDATE job_outbox SET status = 'dispatched', dispatched_at = ?,
     dispatch_attempts = dispatch_attempts + 1, last_error = NULL
     WHERE id = ? AND status = 'pending'`
  ).run(new Date().toISOString(), outboxId);
  return Number(result.changes) === 1;
}

export function markJobOutboxFailed(
  database: SqliteDatabase,
  outboxId: string,
  error: string,
  retryAt: string,
): boolean {
  const result = database.prepare(
    `UPDATE job_outbox SET dispatch_attempts = dispatch_attempts + 1,
     last_error = ?, next_attempt_at = ? WHERE id = ? AND status = 'pending'`
  ).run(error.slice(0, 500), retryAt, outboxId);
  return Number(result.changes) === 1;
}


export function recoverExpiredProductionLeases(
  database: SqliteDatabase,
  maxAttempts = 3,
): number {
  const now = new Date().toISOString();
  database.exec('BEGIN IMMEDIATE');
  try {
    const expired = database.prepare(
      `SELECT a.id AS attempt_id, a.job_id, a.status AS attempt_status, a.started_at, j.attempt_count
       FROM job_attempts a JOIN production_jobs j ON j.id = a.job_id
       WHERE a.status IN ('claimed', 'processing', 'validating')
         AND a.lease_expires_at <= ?
         AND j.active_attempt_id = a.id
         AND j.status IN ('claimed', 'processing', 'validating')`
    ).all(now);
    for (const row of expired) {
      const safeToRetry = row['attempt_status'] === 'claimed' && !row['started_at'];
      const shouldRetry = safeToRetry && Number(row['attempt_count']) < maxAttempts;
      database.prepare(
        `UPDATE job_attempts SET status = 'lease_expired', finished_at = ?,
         failure_class = 'timeout', error_code = 'WORKER_LEASE_EXPIRED',
         safe_error_message = ?
         WHERE id = ?`
      ).run(now, safeToRetry ? 'Worker lease expired before execution began' : 'Worker lease expired during processing; provider outcome is unknown', row['attempt_id'] as string);
      database.prepare(
        'UPDATE production_jobs SET status = ?, active_attempt_id = NULL, updated_at = ? WHERE id = ?'
      ).run(shouldRetry ? 'queued' : 'failed', now, row['job_id'] as string);
      recordProgress(database, row['job_id'] as string, row['attempt_id'] as string,
        shouldRetry ? 'lease_expired_retry_queued' : 'lease_expired_failed',
        safeToRetry ? 'Worker lease expired before execution began' : 'Worker lease expired during processing; provider outcome is unknown');
      if (shouldRetry) {
        const jobRow = database.prepare('SELECT * FROM production_jobs WHERE id = ?')
          .get(row['job_id'] as string);
        if (jobRow) insertOutbox(database, rowToJob(jobRow));
      }
    }
    database.exec('COMMIT');
    return expired.length;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}


export function claimProductionJobById(
  database: SqliteDatabase,
  jobId: string,
  workerId: string,
  leaseDurationMs: number,
  maxAttempts = 3,
): ClaimedProductionJob | null {
  if (!workerId.trim() || leaseDurationMs < 5000 || leaseDurationMs > 10 * 60 * 1000) {
    throw new Error('INVALID_LEASE_CONFIGURATION');
  }
  const now = new Date();
  database.exec('BEGIN IMMEDIATE');
  try {
    const row = database.prepare(
      `SELECT * FROM production_jobs
       WHERE id = ? AND status = 'queued' AND attempt_count < ?`
    ).get(jobId, maxAttempts);
    if (!row) {
      database.exec('COMMIT');
      return null;
    }
    const job = rowToJob(row);
    const attemptNumber = job.attempt_count + 1;
    const epochRow = database.prepare(
      'SELECT COALESCE(MAX(lease_epoch), 0) AS latest FROM job_attempts WHERE job_id = ?'
    ).get(job.id);
    const leaseEpoch = Number(epochRow?.['latest'] ?? 0) + 1;
    const attemptId = randomUUID();
    const leaseToken = randomBytes(32).toString('hex');
    const heartbeatAt = now.toISOString();
    const leaseExpiresAt = new Date(now.getTime() + leaseDurationMs).toISOString();

    database.prepare(
      `INSERT INTO job_attempts
       (id,job_id,attempt_number,status,worker_id,lease_token_hash,lease_epoch,
        lease_expires_at,heartbeat_at,created_at)
       VALUES (?,?,?,'claimed',?,?,?,?,?,?)`
    ).run(attemptId, job.id, attemptNumber, workerId, createHash('sha256').update(leaseToken).digest('hex'), leaseEpoch,
      leaseExpiresAt, heartbeatAt, heartbeatAt);
    database.prepare(
      `UPDATE production_jobs SET status = 'claimed', active_attempt_id = ?,
       attempt_count = ?, updated_at = ? WHERE id = ? AND status = 'queued'`
    ).run(attemptId, attemptNumber, heartbeatAt, job.id);
    recordProgress(database, job.id, attemptId, 'claimed', `Claimed by ${workerId}`, 5);
    database.exec('COMMIT');

    const attempt: JobAttempt = {
      id: attemptId,
      job_id: job.id,
      attempt_number: attemptNumber,
      status: 'claimed',
      worker_id: workerId,
      lease_epoch: leaseEpoch,
      lease_expires_at: leaseExpiresAt,
      heartbeat_at: heartbeatAt,
      created_at: heartbeatAt,
    };
    return {
      job: { ...job, status: 'claimed', active_attempt_id: attemptId, attempt_count: attemptNumber, updated_at: heartbeatAt },
      attempt,
      lease_token: leaseToken,
    };
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}


export function listProductionJobsForUser(database: SqliteDatabase, userId: string): ProductionJob[] {
  const rows = database.prepare(
    `SELECT j.* FROM production_jobs j
     JOIN workspace_memberships m ON m.workspace_id = j.workspace_id
     JOIN workspaces w ON w.id = j.workspace_id
     WHERE m.user_id = ? AND m.status = 'active' AND w.status = 'active'
     ORDER BY j.created_at DESC LIMIT 200`
  ).all(userId);
  return rows.map(rowToJob);
}
