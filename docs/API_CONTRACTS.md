# ZULA — API Contracts

Base URL: `http://127.0.0.1:4100`

All endpoints except `/health` require:
```
Authorization: Bearer <ZULA_API_SECRET>
```

---

## Health

### GET /health
No auth required.

**Response 200:**
```json
{
  "status": "ok",
  "version": "0.1.0",
  "service": "zula-api",
  "uptime": 123,
  "checked_at": "2026-12-10T12:00:00.000Z"
}
```

---

## Engines

### GET /api/v1/engines
Returns list of engine IDs.

**Response 200:**
```json
{ "engines": ["story","image","video","voice","lipsync","editing","quality"] }
```

### GET /api/v1/engines/:id/capabilities

**Response 200:**
```json
{
  "engine": "story",
  "version": "0.1.0",
  "features": ["generate-script","outline","dialogue","scene-breakdown"],
  "languages": ["he","en"]
}
```

**Response 404:** `{ "error": "Engine not found" }`

---

## Jobs

### GET /api/v1/jobs
**Response 200:**
```json
{ "jobs": [...], "total": 3 }
```

### POST /api/v1/jobs
**Body:**
```json
{
  "engine": "story",
  "input": { "brief": "סיפור על מלך שאיבד את ממלכתו" },
  "priority": "normal"
}
```

**Response 202:**
```json
{
  "id": "uuid",
  "engine": "story",
  "status": "pending",
  "input": { "brief": "..." },
  "created_at": "...",
  "updated_at": "..."
}
```

### GET /api/v1/jobs/:id
**Response 200:** Job object  
**Response 404:** `{ "error": "Job not found" }`

### DELETE /api/v1/jobs/:id
**Response 204:** No content  
**Response 404:** `{ "error": "Job not found" }`

---

## Engine Statuses

| API status | UI label | Color |
|-----------|---------|-------|
| ok | פעיל | green |
| degraded | מופחת | yellow |
| down | מנותק | red |
