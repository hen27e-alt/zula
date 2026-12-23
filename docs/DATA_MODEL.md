# ZOULA — Data Model

## Job

```typescript
interface Job {
  id: string;
  engine: 'story' | 'image' | 'video' | 'voice' | 'lipsync' | 'editing' | 'quality';
  status: 'pending' | 'running' | 'done' | 'failed' | 'cancelled';
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  created_at: string;
  updated_at: string;
}
```

## Persistence

SQLite stores jobs, studio members, campaigns, production tasks and assets. The default database path is `./data/zula.db`; production should mount a persistent data volume. Redis/BullMQ stores dispatch state and is not the source of truth for completed results.

## Creative generation

Story engine inputs contain:
- `task`: story, scene, character or dialogue.
- `brief`: required creative brief.
- `language`: Hebrew by default.
- `genre`, `tone`, `context`: optional creative constraints.

Image/video engine inputs contain a workflow task, typed `params`, optional managed input images, quality and production context.

## Studio entities

Campaigns, members, production tasks and assets are persisted separately from engine jobs. Their identifiers can be referenced from job context and output metadata.


## Versioned creative domain

Versioned migrations now add:
- `users`, `auth_sessions`, `workspaces`, `workspace_memberships`;
- `projects`, `productions`;
- `creative_documents`, `creative_document_versions`;
- `artifacts`, `project_references`, `approvals`.

Creative documents are stable identities. Their content is stored in immutable numbered versions. The document's current_version_id pointer is updated transactionally when a new version is appended.

## Production orchestration

The newer production job model is separate from the legacy Job table:
- `production_jobs`: user intent, workspace/project ownership, idempotency fingerprint, status and validated result payload.
- `job_attempts`: immutable execution attempts, worker ID, lease token, fencing epoch, heartbeat, expiry and failure details.
- `generations`: provider/model execution metadata and usage fields.
- `job_outbox`: durable dispatch events, retry metadata and dispatch state.
- `job_progress_events`: append-only progress events with per-job sequence numbers.

A completed production job is not equivalent to a successful provider HTTP response. Media-engine completion requires registered ready artifacts owned by the same project/workspace. Structured story outputs can be persisted as creative document versions.

## Artifact storage

Media bytes are not stored in SQLite. The local artifact storage provider uses immutable storage keys, SHA-256 metadata, atomic create-only writes and path/symlink escape checks. The full authenticated upload/download and media-engine registration flow is still pending.
