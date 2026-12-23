import type { FastifyInstance } from 'fastify';
import type { SubmitJobRequest, FailureClass } from '@zula/contracts';
import {
  claimProductionJob,
  completeProductionJobAttempt,
  failProductionJobAttempt,
  getProductionJobAttempts,
  getProductionJobForUser,
  getProductionJobById,
  listProductionJobsForUser,
  heartbeatProductionJobAttempt,
  startProductionJobAttempt,
  submitProductionJob,
} from '../db/store.js';

const FAILURE_CLASSES = [
  'validation', 'configuration', 'authentication', 'rate_limit', 'provider',
  'capacity', 'timeout', 'storage', 'quality', 'internal', 'unknown',
] as const;

export async function productionJobsRouter(app: FastifyInstance): Promise<void> {
  app.get('/', async (req, reply) => {
    if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
    return { jobs: listProductionJobsForUser(req.authPrincipal.user_id) };
  });

  app.post<{ Body: SubmitJobRequest }>('/', {
    schema: {
      body: {
        type: 'object',
        required: ['project_id', 'engine', 'operation', 'input', 'idempotency_key'],
        additionalProperties: false,
        properties: {
          project_id: { type: 'string', minLength: 1 },
          production_id: { type: 'string' },
          engine: { type: 'string', enum: ['story', 'image', 'video', 'voice', 'lipsync', 'editing', 'quality'] },
          operation: { type: 'string', minLength: 1, maxLength: 120 },
          input: { type: 'object', additionalProperties: true },
          idempotency_key: { type: 'string', minLength: 8, maxLength: 200 },
          correlation_id: { type: 'string', maxLength: 200 },
        },
      },
    },
  }, async (req, reply) => {
    if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
    try {
      const result = submitProductionJob(req.body, req.authPrincipal.user_id);
      return reply.code(result.reused ? 200 : 202).send({ job: result.job, reused: result.reused });
    } catch (error) {
      if (error instanceof Error && error.message === 'PROJECT_FORBIDDEN') {
        return reply.code(403).send({ error: 'Project access denied' });
      }
      if (error instanceof Error && error.message === 'IDEMPOTENCY_CONFLICT') {
        return reply.code(409).send({ error: 'Idempotency key was already used for a different request' });
      }
      throw error;
    }
  });

  app.get<{ Params: { id: string } }>('/:id', async (req, reply) => {
    if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
    const job = getProductionJobForUser(req.params.id, req.authPrincipal.user_id);
    return job ?? reply.code(404).send({ error: 'Job not found' });
  });

  app.get<{ Params: { id: string } }>('/:id/attempts', async (req, reply) => {
    if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
    const job = getProductionJobForUser(req.params.id, req.authPrincipal.user_id);
    if (!job) return reply.code(404).send({ error: 'Job not found' });
    return { attempts: getProductionJobAttempts(req.params.id) };
  });

  // The following endpoints are restricted by authMiddleware to ZULA_WORKER_SECRET.
  app.post<{ Params: { id: string }; Body: { worker_id: string; lease_duration_ms: number } }>('/:id/claim', {
    schema: {
      body: {
        type: 'object',
        required: ['worker_id', 'lease_duration_ms'],
        additionalProperties: false,
        properties: {
          worker_id: { type: 'string', minLength: 1, maxLength: 120 },
          lease_duration_ms: { type: 'integer', minimum: 5000, maximum: 600000 },
        },
      },
    },
  }, async (req, reply) => {
    const claim = claimProductionJob(req.params.id, req.body.worker_id, req.body.lease_duration_ms);
    return claim ? reply.code(200).send(claim) : reply.code(409).send({ error: 'Job is not available to claim' });
  });

  app.post<{
    Params: { id: string; attemptId: string };
    Body: { lease_token: string; lease_epoch: number };
  }>('/:id/attempts/:attemptId/start', {
    schema: {
      body: {
        type: 'object', required: ['lease_token', 'lease_epoch'], additionalProperties: false,
        properties: { lease_token: { type: 'string', minLength: 32 }, lease_epoch: { type: 'integer', minimum: 1 } },
      },
    },
  }, async (req, reply) => {
    const accepted = startProductionJobAttempt(
      req.params.id, req.params.attemptId, req.body.lease_token, req.body.lease_epoch,
    );
    return accepted ? reply.code(200).send({ status: 'processing' }) : reply.code(409).send({ error: 'Lease is invalid or expired' });
  });

  app.post<{
    Params: { id: string; attemptId: string };
    Body: { lease_token: string; lease_epoch: number; lease_duration_ms: number };
  }>('/:id/attempts/:attemptId/heartbeat', {
    schema: {
      body: {
        type: 'object', required: ['lease_token', 'lease_epoch', 'lease_duration_ms'], additionalProperties: false,
        properties: {
          lease_token: { type: 'string', minLength: 32 },
          lease_epoch: { type: 'integer', minimum: 1 },
          lease_duration_ms: { type: 'integer', minimum: 5000, maximum: 600000 },
        },
      },
    },
  }, async (req, reply) => {
    const accepted = heartbeatProductionJobAttempt(
      req.params.id, req.params.attemptId, req.body.lease_token, req.body.lease_epoch, req.body.lease_duration_ms,
    );
    return accepted ? reply.code(200).send({ status: 'renewed' }) : reply.code(409).send({ error: 'Lease is invalid or expired' });
  });

  app.post<{
    Params: { id: string; attemptId: string };
    Body: { lease_token: string; lease_epoch: number; artifact_ids?: string[]; result?: Record<string, unknown> };
  }>('/:id/attempts/:attemptId/complete', {
    schema: {
      body: {
        type: 'object',
        required: ['lease_token', 'lease_epoch'],
        additionalProperties: false,
        properties: {
          lease_token: { type: 'string', minLength: 32 },
          lease_epoch: { type: 'integer', minimum: 1 },
          artifact_ids: { type: 'array', maxItems: 100, items: { type: 'string', minLength: 1 } },
          result: { type: 'object', additionalProperties: true },
        },
      },
    },
  }, async (req, reply) => {
    const accepted = completeProductionJobAttempt(
      req.params.id, req.params.attemptId, req.body.lease_token, req.body.lease_epoch,
      req.body.artifact_ids ?? [], req.body.result,
    );
    return accepted ? reply.code(200).send({ status: 'completed' }) : reply.code(409).send({ error: 'Lease is invalid or expired' });
  });

  app.post<{
    Params: { id: string; attemptId: string };
    Body: {
      lease_token: string;
      lease_epoch: number;
      failure_class: FailureClass;
      error_code: string;
      safe_error_message: string;
      retryable: boolean;
    };
  }>('/:id/attempts/:attemptId/fail', {
    schema: {
      body: {
        type: 'object',
        required: ['lease_token', 'lease_epoch', 'failure_class', 'error_code', 'safe_error_message', 'retryable'],
        additionalProperties: false,
        properties: {
          lease_token: { type: 'string', minLength: 32 },
          lease_epoch: { type: 'integer', minimum: 1 },
          failure_class: { type: 'string', enum: [...FAILURE_CLASSES] },
          error_code: { type: 'string', minLength: 1, maxLength: 120 },
          safe_error_message: { type: 'string', minLength: 1, maxLength: 500 },
          retryable: { type: 'boolean' },
        },
      },
    },
  }, async (req, reply) => {
    const accepted = failProductionJobAttempt(
      req.params.id, req.params.attemptId, req.body.lease_token, req.body.lease_epoch,
      {
        failure_class: req.body.failure_class,
        error_code: req.body.error_code,
        safe_error_message: req.body.safe_error_message,
        retryable: req.body.retryable,
      },
    );
    return accepted ? reply.code(200).send({ status: 'recorded' }) : reply.code(409).send({ error: 'Lease is invalid or expired' });
  });
}
