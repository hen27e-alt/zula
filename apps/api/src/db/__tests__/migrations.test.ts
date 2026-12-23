import { afterEach, describe, expect, it } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
import { runMigrations } from '../migrations.js';

describe('creative domain migrations', () => {
  let database: InstanceType<typeof DatabaseSync> | undefined;

  afterEach(() => {
    database?.close();
    database = undefined;
  });

  it('creates the domain schema and records the migration', () => {
    database = new DatabaseSync(':memory:');
    database.exec('PRAGMA foreign_keys = ON');

    runMigrations(database);

    const migration = database.prepare(
      'SELECT version, name FROM schema_migrations WHERE version = 1'
    ).get() as { version: number; name: string } | undefined;
    expect(migration).toEqual({ version: 1, name: 'creative_production_domain' });

    const tables = database.prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table'"
    ).all() as Array<{ name: string }>;
    const names = new Set(tables.map((table) => table.name));
    expect(names.has('users')).toBe(true);
    expect(names.has('workspaces')).toBe(true);
    expect(names.has('projects')).toBe(true);
    expect(names.has('creative_documents')).toBe(true);
    expect(names.has('creative_document_versions')).toBe(true);
    expect(names.has('artifacts')).toBe(true);
    expect(names.has('approvals')).toBe(true);
    expect(names.has('production_jobs')).toBe(true);
    expect(names.has('job_attempts')).toBe(true);
    expect(names.has('generations')).toBe(true);
    expect(names.has('job_outbox')).toBe(true);
    expect(names.has('job_progress_events')).toBe(true);
    expect(names.has('auth_sessions')).toBe(true);
  });

  it('is safe to run more than once', () => {
    database = new DatabaseSync(':memory:');
    runMigrations(database);
    runMigrations(database);

    const rows = database.prepare('SELECT version FROM schema_migrations').all();
    expect(rows).toHaveLength(3);
  });

  it('enforces workspace membership uniqueness and foreign keys', () => {
    database = new DatabaseSync(':memory:');
    database.exec('PRAGMA foreign_keys = ON');
    runMigrations(database);

    const now = new Date().toISOString();
    database.prepare(
      'INSERT INTO users (id,email,display_name,auth_provider,auth_subject,created_at,updated_at) VALUES (?,?,?,?,?,?,?)'
    ).run('u1', 'owner@example.test', 'Owner', 'test', 'subject-1', now, now);
    database.prepare(
      'INSERT INTO workspaces (id,name,slug,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?)'
    ).run('w1', 'Workspace', 'workspace', 'u1', now, now);
    database.prepare(
      'INSERT INTO workspace_memberships (id,workspace_id,user_id,role,created_at,updated_at) VALUES (?,?,?,?,?,?)'
    ).run('m1', 'w1', 'u1', 'owner', now, now);

    expect(() => database!.prepare(
      'INSERT INTO workspace_memberships (id,workspace_id,user_id,role,created_at,updated_at) VALUES (?,?,?,?,?,?)'
    ).run('m2', 'w1', 'u1', 'admin', now, now)).toThrow();

    expect(() => database!.prepare(
      'INSERT INTO workspaces (id,name,slug,created_by,created_at,updated_at) VALUES (?,?,?,?,?,?)'
    ).run('w2', 'Invalid', 'invalid', 'missing-user', now, now)).toThrow();
  });
});
