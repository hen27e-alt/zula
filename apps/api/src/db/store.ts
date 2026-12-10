import { DatabaseSync } from 'node:sqlite';
import { v4 as uuidv4 } from 'uuid';
import type { Job, CreateJobRequest } from '@zula/contracts';

const DB_PATH = process.env['ZULA_DB_PATH'] ?? ':memory:';

let _db: DatabaseSync | null = null;

function db(): DatabaseSync {
  if (!_db) {
    _db = new DatabaseSync(DB_PATH);
    _db.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        engine TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        input TEXT NOT NULL,
        output TEXT,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);
  }
  return _db;
}

function rowToJob(row: Record<string, unknown>): Job {
  return {
    id: row['id'] as string,
    engine: row['engine'] as Job['engine'],
    status: row['status'] as Job['status'],
    input: JSON.parse(row['input'] as string) as Record<string, unknown>,
    output: row['output'] ? JSON.parse(row['output'] as string) as Record<string, unknown> : undefined,
    error: row['error'] as string | undefined,
    created_at: row['created_at'] as string,
    updated_at: row['updated_at'] as string,
  };
}

export function createJob(req: CreateJobRequest): Job {
  const now = new Date().toISOString();
  const job: Job = {
    id: uuidv4(),
    engine: req.engine,
    status: 'pending',
    input: req.input,
    created_at: now,
    updated_at: now,
  };
  db().prepare(
    `INSERT INTO jobs (id, engine, status, input, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(job.id, job.engine, job.status, JSON.stringify(job.input), job.created_at, job.updated_at);
  return job;
}

export function getJob(id: string): Job | null {
  const row = db().prepare('SELECT * FROM jobs WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? rowToJob(row) : null;
}

export function listJobs(): { jobs: Job[]; total: number } {
  const rows = db().prepare('SELECT * FROM jobs ORDER BY created_at DESC').all() as Record<string, unknown>[];
  const jobs = rows.map(rowToJob);
  return { jobs, total: jobs.length };
}

export function updateJobStatus(
  id: string,
  status: Job['status'],
  output?: Record<string, unknown>,
  error?: string
): Job | null {
  const now = new Date().toISOString();
  db().prepare(
    `UPDATE jobs SET status=?, output=?, error=?, updated_at=? WHERE id=?`
  ).run(status, output ? JSON.stringify(output) : null, error ?? null, now, id);
  return getJob(id);
}

export function deleteJob(id: string): boolean {
  const result = db().prepare('DELETE FROM jobs WHERE id = ?').run(id);
  return (result as { changes: number }).changes > 0;
}

export function closeDb(): void {
  _db?.close();
  _db = null;
}
