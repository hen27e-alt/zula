export type HealthStatus = 'ok' | 'degraded' | 'down';

export interface HealthResponse {
  status: HealthStatus;
  version: string;
  engine: string;
  uptime: number;
  checked_at: string;
}
