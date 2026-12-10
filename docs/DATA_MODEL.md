# ZULA — Data Model

## TypeScript Types (packages/contracts)

### Job
```typescript
interface Job {
  id: string;               // UUID v4
  engine: EngineId;         // "story"|"image"|"video"|"voice"|"lipsync"|"editing"|"quality"
  status: JobStatus;        // "pending"|"running"|"done"|"failed"
  input: Record<string, unknown>;   // engine-specific input
  output?: Record<string, unknown>; // engine-specific result
  error?: string;           // failure message
  created_at: string;       // ISO 8601
  updated_at: string;       // ISO 8601
}
```

### EngineId
```typescript
type EngineId = "story" | "image" | "video" | "voice" | "lipsync" | "editing" | "quality"
```

### HealthResponse
```typescript
interface HealthResponse {
  status: "ok" | "degraded" | "down";
  version: string;
  engine: string;
  uptime: number;      // seconds
  checked_at: string;  // ISO 8601
}
```

---

## Story Engine Input/Output (Python)

### Generate Request
```json
{
  "task": "story",
  "brief": "סיפור על מלך שאיבד את ממלכתו",
  "language": "Hebrew",
  "max_tokens": 3000
}
```

### Generate Response
```json
{
  "id": "gen_abc123",
  "task": "story",
  "language": "he",
  "content": "...",
  "usage": { "prompt_tokens": 50, "completion_tokens": 800 }
}
```

---

## Storage

Currently: in-memory Map (for prototype).  
Production: PostgreSQL or SQLite for jobs, Redis for queue state.
