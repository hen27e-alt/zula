import type { EngineId } from './engines.js';

export type JobStatus = 'pending' | 'running' | 'done' | 'failed' | 'cancelled';

export interface Job {
  id: string;
  engine: EngineId;
  status: JobStatus;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateJobRequest {
  engine: EngineId;
  input: Record<string, unknown>;
  priority?: 'low' | 'normal' | 'high';
}

export interface JobListResponse {
  jobs: Job[];
  total: number;
}
