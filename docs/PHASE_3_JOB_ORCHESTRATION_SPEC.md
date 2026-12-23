# ZOULA Phase 3 — Job Orchestration Specification
Status: target contract; implementation and failure-injection tests are required before calling the phase complete.

## Core entities
- Job: durable user intent and requested operation.
- Attempt: one worker execution; immutable once terminal.
- Generation: one provider/model execution, including request identifiers and usage/cost metadata.
- Artifact: validated durable output; not interchangeable with a provider response.
- ProgressEvent: ordered, append-only stage updates.

These entities have separate IDs and lifecycles. A retry creates a new Attempt. It does not reopen a terminal Attempt.

## State machine
created → validated → queued → claimed → processing → validating → completed
Alternative terminal paths: failed, cancelled, needs_revision, budget_exceeded.
A worker may return a claimed job to queued only when it still holds the valid lease and the operation is known safe to retry.

## Claim, lease and fencing
- Worker claims a queued job using a transaction and receives an unguessable lease token plus monotonically increasing lease epoch.
- Lease contains owner, expiry and heartbeat time.
- Worker renews before expiry. API time is authoritative.
- Completion/failure callbacks must present matching job ID, attempt ID, lease token and epoch.
- A stale worker with an expired or superseded lease cannot mutate job state or register artifacts.
- On worker crash, a reconciler detects expired leases and applies the retry policy.
- Lease duration and BullMQ lock duration must be coordinated and tested; do not assume one automatically renews the other.

## Idempotency and provider ambiguity
- Submit endpoint requires idempotency key scoped to workspace and caller. Same key + same request returns the existing job; same key + different request returns conflict.
- Artifact registration is idempotent by attempt/output identity and checksum.
- Provider idempotency keys are used where supported.
- If a provider may have accepted/charged a request but the response is lost, mark provider outcome unknown and reconcile. Do not blindly submit again.
- Retrying a known-safe local failure is different from retrying an ambiguous provider submission.

## Retry policy
- Retry transient capacity, rate-limit and selected network errors with bounded exponential backoff and jitter.
- Do not retry validation, auth, malformed workflow or policy failures.
- Provider timeout after submission is ambiguous until reconciled.
- Max attempts and total wall-clock budget are server-side configuration.
- Preserve each attempt's error class and provider request ID.

## Cancellation
- Queued job: remove from dispatch queue and transition to cancelled transactionally.
- Claimed/processing job: request cooperative cancellation; worker/provider adapter must acknowledge. Do not report cancelled while external generation continues unless cancellation semantics are explicitly marked best-effort.
- Completed/failed jobs are immutable; create a new job for revisions.

## Budget and cost safety
- Reserve estimated budget before provider execution.
- Settle measured cost after provider response.
- Release unused reservation on known pre-execution failure.
- Preserve partial cost for failures that consumed provider/GPU resources.
- Enforce hard server-side caps for tokens, frames, duration, image count, GPU time, retries and storage.
- Record currency and cost source; estimated cost must be labelled estimated.

## Dispatch consistency
Preferred initial design: transactional outbox.
1. Persist Job and Outbox event in one DB transaction.
2. Dispatcher publishes outbox event to BullMQ.
3. Mark event dispatched only after successful enqueue.
4. Reconciler re-publishes undispatched events using deterministic BullMQ job IDs.
5. Worker claims durable Job/Attempt before doing work.
This avoids a DB-created-but-never-enqueued job after API process death.

## Observability
Propagate correlation_id, job_id, attempt_id, generation_id and provider_request_id through API, queue, worker, engine and artifact metadata. Emit structured events for state changes. Never log API keys, tokens, raw private media URLs or sensitive prompts by default.

## Required tests
- duplicate submit / idempotency conflict;
- API crash between DB commit and queue publication;
- dispatcher replay and duplicate queue message;
- concurrent worker claim;
- lease heartbeat and expiry;
- stale worker completion rejected after new epoch;
- retry creates new Attempt and retains history;
- provider ambiguous timeout does not blindly retry;
- cancellation at queued, claimed and processing stages;
- artifact registration idempotency and checksum mismatch;
- budget reserve, settle, release and overrun;
- worker restart, Redis restart and API restart;
- progress sequence ordering and client reconnection behavior.
