import type { DatabaseSync } from 'node:sqlite';

interface Migration {
  version: number;
  name: string;
  sql: string;
}

const MIGRATIONS: readonly Migration[] = [
  {
    version: 1,
    name: 'creative_production_domain',
    sql: `
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        display_name TEXT NOT NULL,
        email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1)),
        auth_provider TEXT NOT NULL,
        auth_subject TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (auth_provider, auth_subject)
      );

      CREATE TABLE workspaces (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT NOT NULL UNIQUE,
        status TEXT NOT NULL DEFAULT 'active'
          CHECK (status IN ('active', 'suspended', 'archived')),
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE workspace_memberships (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'producer', 'creator', 'reviewer', 'client')),
        status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('invited', 'active', 'suspended')),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE (workspace_id, user_id)
      );

      CREATE TABLE projects (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
        title TEXT NOT NULL,
        description TEXT,
        kind TEXT NOT NULL CHECK (kind IN (
          'film', 'series', 'short_film', 'commercial', 'brand_video',
          'music_video', 'youtube', 'documentary', 'social_campaign',
          'motion_graphics', 'other'
        )),
        status TEXT NOT NULL DEFAULT 'draft'
          CHECK (status IN ('draft', 'active', 'on_hold', 'completed', 'archived')),
        primary_language TEXT NOT NULL DEFAULT 'he',
        languages_json TEXT NOT NULL DEFAULT '["he"]',
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE productions (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        kind TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'planning',
        settings_json TEXT NOT NULL DEFAULT '{}',
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE creative_documents (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        language TEXT NOT NULL DEFAULT 'he',
        current_version_id TEXT,
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE creative_document_versions (
        id TEXT PRIMARY KEY,
        document_id TEXT NOT NULL REFERENCES creative_documents(id) ON DELETE CASCADE,
        version INTEGER NOT NULL CHECK (version > 0),
        content_json TEXT NOT NULL,
        content_text TEXT,
        source TEXT NOT NULL CHECK (source IN ('human', 'ai', 'import')),
        generation_id TEXT,
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        UNIQUE (document_id, version)
      );

      CREATE TABLE artifacts (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        production_id TEXT REFERENCES productions(id) ON DELETE SET NULL,
        kind TEXT NOT NULL CHECK (kind IN ('image', 'video', 'audio', 'subtitle', 'document', 'project_file', 'other')),
        status TEXT NOT NULL DEFAULT 'staged'
          CHECK (status IN ('staged', 'validating', 'ready', 'rejected', 'deleted')),
        storage_key TEXT NOT NULL UNIQUE,
        file_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        byte_size INTEGER NOT NULL CHECK (byte_size >= 0),
        sha256 TEXT NOT NULL,
        duration_ms INTEGER,
        width INTEGER,
        height INTEGER,
        frame_rate REAL,
        language TEXT,
        source_job_id TEXT,
        source_generation_id TEXT,
        metadata_json TEXT NOT NULL DEFAULT '{}',
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL
      );

      CREATE TABLE project_references (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        artifact_id TEXT NOT NULL REFERENCES artifacts(id) ON DELETE CASCADE,
        label TEXT NOT NULL,
        purpose TEXT NOT NULL CHECK (purpose IN ('character_identity', 'location', 'style', 'brand', 'audio', 'other')),
        created_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL
      );

      CREATE TABLE approvals (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        document_version_id TEXT REFERENCES creative_document_versions(id) ON DELETE CASCADE,
        artifact_id TEXT REFERENCES artifacts(id) ON DELETE CASCADE,
        reviewer_id TEXT NOT NULL REFERENCES users(id),
        decision TEXT NOT NULL CHECK (decision IN ('approved', 'rejected', 'changes_requested')),
        comment TEXT,
        created_at TEXT NOT NULL,
        CHECK ((document_version_id IS NOT NULL) <> (artifact_id IS NOT NULL))
      );

      CREATE INDEX idx_memberships_user ON workspace_memberships(user_id, status);
      CREATE INDEX idx_projects_workspace_updated ON projects(workspace_id, updated_at DESC);
      CREATE INDEX idx_productions_project ON productions(project_id, created_at);
      CREATE INDEX idx_documents_project ON creative_documents(project_id, updated_at DESC);
      CREATE INDEX idx_document_versions_document ON creative_document_versions(document_id, version DESC);
      CREATE INDEX idx_artifacts_project_created ON artifacts(project_id, created_at DESC);
      CREATE INDEX idx_approvals_project_created ON approvals(project_id, created_at DESC);
    `,
  },

  {
    version: 2,
    name: 'durable_job_orchestration',
    sql: `
      CREATE TABLE production_jobs (
        id TEXT PRIMARY KEY,
        workspace_id TEXT NOT NULL REFERENCES workspaces(id) ON DELETE RESTRICT,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        production_id TEXT REFERENCES productions(id) ON DELETE SET NULL,
        engine TEXT NOT NULL CHECK (engine IN ('story', 'image', 'video', 'voice', 'lipsync', 'editing', 'quality')),
        operation TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'created'
          CHECK (status IN ('created', 'validated', 'queued', 'claimed', 'processing', 'validating', 'completed', 'failed', 'cancelled', 'needs_revision', 'budget_exceeded')),
        input_json TEXT NOT NULL,
        output_artifact_ids_json TEXT NOT NULL DEFAULT '[]',
        active_attempt_id TEXT,
        attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
        idempotency_key TEXT,
        correlation_id TEXT NOT NULL,
        requested_by TEXT NOT NULL REFERENCES users(id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        completed_at TEXT,
        UNIQUE (workspace_id, idempotency_key)
      );

      CREATE TABLE job_attempts (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
        attempt_number INTEGER NOT NULL CHECK (attempt_number > 0),
        status TEXT NOT NULL CHECK (status IN ('created', 'claimed', 'processing', 'validating', 'succeeded', 'failed', 'cancelled', 'lease_expired')),
        worker_id TEXT,
        lease_token TEXT,
        lease_epoch INTEGER NOT NULL DEFAULT 0 CHECK (lease_epoch >= 0),
        lease_expires_at TEXT,
        heartbeat_at TEXT,
        started_at TEXT,
        finished_at TEXT,
        failure_class TEXT,
        error_code TEXT,
        safe_error_message TEXT,
        provider_request_id TEXT,
        created_at TEXT NOT NULL,
        UNIQUE (job_id, attempt_number)
      );

      CREATE TABLE generations (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
        attempt_id TEXT NOT NULL REFERENCES job_attempts(id) ON DELETE CASCADE,
        provider TEXT NOT NULL,
        model TEXT NOT NULL,
        model_version TEXT,
        operation TEXT NOT NULL,
        parameters_json TEXT NOT NULL DEFAULT '{}',
        provider_request_id TEXT,
        provider_status TEXT NOT NULL CHECK (provider_status IN ('submitted', 'running', 'succeeded', 'failed', 'unknown')),
        started_at TEXT NOT NULL,
        finished_at TEXT,
        input_tokens INTEGER,
        output_tokens INTEGER,
        estimated_cost_minor INTEGER,
        currency TEXT
      );

      CREATE TABLE job_outbox (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
        event_type TEXT NOT NULL,
        payload_json TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'dispatched', 'failed')),
        dispatch_attempts INTEGER NOT NULL DEFAULT 0,
        next_attempt_at TEXT,
        last_error TEXT,
        created_at TEXT NOT NULL,
        dispatched_at TEXT
      );

      CREATE TABLE job_progress_events (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL REFERENCES production_jobs(id) ON DELETE CASCADE,
        attempt_id TEXT REFERENCES job_attempts(id) ON DELETE SET NULL,
        sequence INTEGER NOT NULL CHECK (sequence > 0),
        stage TEXT NOT NULL,
        progress_percent REAL CHECK (progress_percent IS NULL OR (progress_percent >= 0 AND progress_percent <= 100)),
        message TEXT,
        created_at TEXT NOT NULL,
        UNIQUE (job_id, sequence)
      );

      CREATE INDEX idx_production_jobs_status_created ON production_jobs(status, created_at);
      CREATE INDEX idx_production_jobs_project_created ON production_jobs(project_id, created_at DESC);
      CREATE INDEX idx_job_attempts_job_number ON job_attempts(job_id, attempt_number DESC);
      CREATE INDEX idx_job_attempts_lease ON job_attempts(status, lease_expires_at);
      CREATE INDEX idx_generations_job ON generations(job_id, started_at);
      CREATE INDEX idx_job_outbox_pending ON job_outbox(status, next_attempt_at, created_at);
      CREATE INDEX idx_job_progress_sequence ON job_progress_events(job_id, sequence);
    `,
  },

  {
    version: 3,
    name: 'local_identity_and_sessions',
    sql: `
      ALTER TABLE users ADD COLUMN password_salt TEXT;
      ALTER TABLE users ADD COLUMN password_hash TEXT;

      CREATE TABLE auth_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash TEXT NOT NULL UNIQUE,
        csrf_hash TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        revoked_at TEXT,
        created_at TEXT NOT NULL,
        last_seen_at TEXT,
        user_agent TEXT,
        ip_hash TEXT
      );

      CREATE INDEX idx_auth_sessions_user_expiry ON auth_sessions(user_id, expires_at);
      CREATE INDEX idx_auth_sessions_expiry ON auth_sessions(expires_at);
    `,
  },

  {
    version: 4,
    name: 'job_idempotency_request_fingerprint',
    sql: `
      ALTER TABLE production_jobs ADD COLUMN request_hash TEXT;
    `,
  },

  {
    version: 5,
    name: 'production_job_result_payload',
    sql: `
      ALTER TABLE production_jobs ADD COLUMN result_json TEXT;
    `,
  },

  {
    version: 6,
    name: 'hash_worker_lease_tokens',
    sql: `
      ALTER TABLE job_attempts ADD COLUMN lease_token_hash TEXT;
    `,
  },
];

export function runMigrations(database: DatabaseSync): void {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
  `);

  for (const migration of MIGRATIONS) {
    const existing = database.prepare(
      'SELECT version FROM schema_migrations WHERE version = ?'
    ).get(migration.version);
    if (existing) continue;

    database.exec('BEGIN IMMEDIATE');
    try {
      database.exec(migration.sql);
      database.prepare(
        'INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)'
      ).run(migration.version, migration.name, new Date().toISOString());
      database.exec('COMMIT');
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  }
}
