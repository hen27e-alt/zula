export type EngineId =
  | 'story'
  | 'image'
  | 'video'
  | 'voice'
  | 'lipsync'
  | 'editing'
  | 'quality';

export interface EngineCapabilities {
  engine: EngineId;
  version: string;
  features: string[];
  languages: string[];
}
