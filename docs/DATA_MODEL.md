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
