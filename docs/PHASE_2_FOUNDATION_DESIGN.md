# ZOULA Phase 2 — Foundation Design
Status: design baseline; implementation must be delivered in reviewed, tested slices.
Branch: build/zoula-quality-first

## Goals
Establish stable domain boundaries and security contracts before expanding the UI or adding creative engines. Preserve the current local-first deployment model while keeping the domain portable to a future hosted deployment.

## Domain model
- User: authenticated human identity. Never inferred from an email field or a client-supplied ID.
- Workspace: security and collaboration boundary.
- Membership: user-to-workspace relationship with role and status.
- Project: creative source of truth, owned by a workspace.
- Production: a concrete execution context for a project (film, series, commercial, music video, YouTube, social campaign, motion graphics).
- CreativeDocument: versioned script, treatment, brief, bible, character sheet, shot list, storyboard or other authored material.
- Asset: media or document metadata with storage key, checksum, MIME type, size, provenance and ownership.
- Version: immutable revision of a CreativeDocument or Asset.
- Approval: review decision on a specific immutable version.
- Job: requested unit of work.
- Attempt: one execution attempt of a Job.
- Generation: provider/model execution record.
- Artifact: validated output produced by a Generation or manual upload.

Project is not a Job. A Job is not an Artifact. A provider response is not a validated deliverable.

## Identity and authorization
1. Authentication must produce a server-verified principal (user ID, session ID, auth method).
2. Browser UI must use a secure session flow: HttpOnly, Secure (in production), SameSite cookies, CSRF protection for state-changing requests, explicit CORS allowlist, session expiry and revocation.
3. Service-to-service authentication remains separate from user authentication. NEXUS and internal Workers receive distinct service identities and scoped permissions.
4. Every project, production, document, asset, approval and job lookup must enforce workspace membership and resource ownership in the API. Never trust a workspace_id/user_id supplied in request JSON without verifying membership.
5. Default-deny. Missing auth configuration in production must prevent startup. No Origin-based authentication.
6. Audit security-relevant actions: sign-in/out, membership changes, permission denials, asset access, approvals, deletion, secret rotation and administrative actions.
7. Initial local bootstrap may create one owner through an explicit one-time setup flow. Do not ship a default password or reusable bootstrap secret.

## Persistence decision
Keep SQLite for the first local-first foundation iteration, subject to:
- explicit schema migrations (not only CREATE TABLE IF NOT EXISTS);
- foreign keys, unique constraints, indexes and transaction boundaries;
- WAL and busy-timeout configuration;
- tested backup and restore;
- one authoritative DB file mounted consistently by API and any process that truly requires direct DB access.
Redis/BullMQ is dispatch infrastructure, not the source of truth for project state or completed artifacts.
Do not introduce Firebase or a second DB until measured multi-user/concurrency requirements justify a documented migration.

## Media storage
Store media bytes outside SQLite. Store only metadata and stable storage keys in the DB. Define a StorageProvider interface with local filesystem implementation first. Resolve every storage key under a configured root; reject traversal, symlink escapes and arbitrary absolute paths. Use temporary staging, checksum verification, atomic promotion, immutable versions and ownership checks. Future S3-compatible storage can implement the same interface.

## API contract policy
- Runtime schemas validate every request and response boundary.
- IDs are opaque strings; clients cannot choose privileged ownership IDs.
- Pagination is cursor-based for potentially large collections.
- All mutation endpoints require authenticated principal and authorization.
- Error envelope is stable: code, message, request_id, optional safe details.
- Correlation ID flows API → queue → worker → engine → artifact.
- OpenAPI is generated from the same runtime schemas where practical.

## Migration plan
1. Add migrations framework and baseline schema without deleting current tables.
2. Introduce workspaces, users, memberships and projects with explicit foreign keys.
3. Add owner/workspace columns and a one-time migration for existing local data. Migration must be idempotent and produce a report; do not silently assign records to an arbitrary user.
4. Add auth/session routes and tests.
5. Add authorization helpers and apply them route-by-route.
6. Add storage provider and artifact registration.
7. Add backup/restore and migration rollback/forward documentation.

## Phase 2 acceptance tests
- New DB migrates from empty to latest.
- Existing DB migrates without losing jobs, campaigns, members, tasks or assets.
- Migration rerun is safe.
- Missing/invalid session is denied; expired/revoked session is denied.
- Cross-workspace reads and writes are denied for every resource type.
- CSRF and disallowed Origin cases are denied.
- Service token cannot impersonate a user; user session cannot call service-only routes.
- Path traversal, absolute path and symlink escape storage tests are denied.
- Backup restored into a clean environment returns equivalent domain data.
