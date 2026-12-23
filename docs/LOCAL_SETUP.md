# ZOULA — Local Setup and First Owner Bootstrap

## 1. Prepare secrets
From the repository root, copy .env.example to .env. Generate three independent random values (do not reuse one value):

- ZULA_API_SECRET
- ZULA_WORKER_SECRET
- ZULA_BOOTSTRAP_TOKEN

For example, with OpenSSL:
```bash
openssl rand -hex 32
```

Keep all values private. Never commit .env.

## 2. Configure a text provider
Set ZOULA_PROVIDER to openai or gemini and configure the matching server-side key:
- OPENAI_API_KEY
- GEMINI_API_KEY

The Story Engine reports provider capabilities as unavailable when the selected provider key is missing.

## 3. Start the local stack
```bash
docker compose up -d --build
docker compose ps
```

Open http://localhost:5200. The first-run screen asks for:
- display name;
- workspace name;
- email;
- password (at least 12 characters);
- the ZULA_BOOTSTRAP_TOKEN value from .env.

Bootstrap creates the first local owner and workspace. It can succeed only while the users table is empty.

## 4. Remove the bootstrap token
After the owner has been created, remove ZULA_BOOTSTRAP_TOKEN from .env and restart the API service:
```bash
docker compose up -d --force-recreate api
```

The owner can then sign in using the email and password. The browser receives an HttpOnly session cookie and a CSRF cookie. Mutating browser requests are sent through the same-origin API client, which adds the CSRF header.

## 5. Check services
```bash
docker compose logs -f api worker story-engine
```

The dashboard health response only proves that the API is reachable. It does not prove that a provider, ComfyUI, GPU, video workflow or Lip-Sync backend is working.

## Current implementation boundary
- Project creation and versioned creative-document APIs are available to authenticated workspace members with the appropriate role.
- Story Studio submits production jobs through the durable outbox and worker lease path. Structured story outputs are validated and saved as project documents.
- Image/video production still requires artifact registration and validation before the new production-job path can mark a media job complete.
- Voice, Lip-Sync, Editing and Quality remain placeholders. A real Lip-Sync backend has not yet been selected.
- The older Studio campaign/member routes remain legacy and are not ready for untrusted multi-user/client workspaces.
