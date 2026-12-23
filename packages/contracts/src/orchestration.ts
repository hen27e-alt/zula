import type { EngineId } from './engines.js';
import type { Id, ISODateTime } from './production.js';

export type ProductionJobStatus =
  | 'created'
  | 'validated'
  | 'queued'
  | 'claimed'
  | 'processing'
  | 'validating'
  | 'completed'
  | 'failed'
  | 'cancelled'
  | 'needs_revision'
  | 'budget_exceeded';

export type AttemptStatus =
  | 'created'
  | 'claimed'
  | 'processing'
  | 'validating'
  | 'succeeded'
  | 'failed'
  | 'cancelled'
  | 'lease_expired';

export type FailureClass =
  | 'validation'
  | 'configuration'
  | 'authentication'
  | 'rate_limit'
  | 'provider'
  | 'capacity'
  | 'timeout'
  | 'storage'
  | 'quality'
  | 'internal'
  | 'unknown';

export interface ProductionJob {
  id: Id;
  workspace_id: Id;
  project_id: Id;
  production_id?: Id;
  engine: EngineId;
  operation: string;
  status: ProductionJobStatus;
  input: Record<string, unknown>;
  output_artifact_ids: Id[];
  result?: Record<string, unknown>;
  active_attempt_id?: Id;
  attempt_count: number;
  idempotency_key?: string;
  correlation_id: string;
  requested_by: Id;
  created_at: ISODateTime;
  updated_at: ISODateTime;
  completed_at?: ISODateTime;
}

export interface JobAttempt {
  id: Id;
  job_id: Id;
  attempt_number: number;
  status: AttemptStatus;
  worker_id?: string;
  lease_token?: string;
  lease_epoch: number;
  lease_expires_at?: ISODateTime;
  heartbeat_at?: ISODateTime;
  started_at?: ISODateTime;
  finished_at?: ISODateTime;
  failure_class?: FailureClass;
  error_code?: string;
  safe_error_message?: string;
  provider_request_id?: string;
  created_at: ISODateTime;
}

export interface GenerationRecord {
  id: Id;
  job_id: Id;
  attempt_id: Id;
  provider: string;
  model: string;
  model_version?: string;
  operation: string;
  parameters: Record<string, unknown>;
  provider_request_id?: string;
  provider_status: 'submitted' | 'running' | 'succeeded' | 'failed' | 'unknown';
  started_at: ISODateTime;
  finished_at?: ISODateTime;
  input_tokens?: number;
  output_tokens?: number;
  estimated_cost_minor?: number;
  currency?: string;
}

export interface JobProgressEvent {
  id: Id;
  job_id: Id;
  attempt_id?: Id;
  sequence: number;
  stage: string;
  progress_percent?: number;
  message?: string;
  created_at: ISODateTime;
}

export interface SubmitJobRequest {
  project_id: Id;
  production_id?: Id;
  engine: EngineId;
  operation: string;
  input: Record<string, unknown>;
  idempotency_key: string;
  correlation_id?: string;
}

export interface ClaimJobRequest {
  worker_id: string;
  lease_duration_ms: number;
}

export interface CompleteAttemptRequest {
  lease_token: string;
  lease_epoch: number;
  artifact_ids: Id[];
  generation_id?: Id;
}

export interface FailAttemptRequest {
  lease_token: string;
  lease_epoch: number;
  failure_class: FailureClass;
  error_code: string;
  safe_error_message: string;
  retryable: boolean;
}

/** Only these transitions are legal; the server is authoritative. */
export const JOB_TRANSITIONS: Readonly<Record<ProductionJobStatus, readonly ProductionJobStatus[]>> = {
  created: ['validated', 'failed', 'cancelled'],
  validated: ['queued', 'failed', 'cancelled', 'budget_exceeded'],
  queued: ['claimed', 'cancelled', 'failed'],
  claimed: ['processing', 'queued', 'failed', 'cancelled'],
  processing: ['validating', 'queued', 'failed', 'cancelled', 'budget_exceeded'],
  validating: ['completed', 'needs_revision', 'failed'],
  completed: [],
  failed: [],
  cancelled: [],
  needs_revision: [],
  budget_exceeded: [],
};

export function canTransitionJob(from: ProductionJobStatus, to: ProductionJobStatus): boolean {
  return JOB_TRANSITIONS[from].includes(to);
}
