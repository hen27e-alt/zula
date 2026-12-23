/** Stable domain contracts for ZOULA's production foundation. */
export type Id = string;
export type ISODateTime = string;

export type ProductionKind =
  | 'film'
  | 'series'
  | 'short_film'
  | 'commercial'
  | 'brand_video'
  | 'music_video'
  | 'youtube'
  | 'documentary'
  | 'social_campaign'
  | 'motion_graphics'
  | 'other';

export type WorkspaceRole = 'owner' | 'admin' | 'producer' | 'creator' | 'reviewer' | 'client';
export type WorkspaceStatus = 'active' | 'suspended' | 'archived';
export type ProjectStatus = 'draft' | 'active' | 'on_hold' | 'completed' | 'archived';

export interface UserIdentity {
  id: Id;
  display_name: string;
  email: string;
  email_verified: boolean;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface Workspace {
  id: Id;
  name: string;
  slug: string;
  status: WorkspaceStatus;
  created_by: Id;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface WorkspaceMembership {
  id: Id;
  workspace_id: Id;
  user_id: Id;
  role: WorkspaceRole;
  status: 'invited' | 'active' | 'suspended';
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface CreativeProject {
  id: Id;
  workspace_id: Id;
  title: string;
  description?: string;
  kind: ProductionKind;
  status: ProjectStatus;
  primary_language: string;
  languages: string[];
  created_by: Id;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export type CreativeDocumentKind =
  | 'brief'
  | 'logline'
  | 'synopsis'
  | 'treatment'
  | 'outline'
  | 'beat_sheet'
  | 'series_bible'
  | 'character_bible'
  | 'location_bible'
  | 'timeline'
  | 'screenplay'
  | 'scene'
  | 'dialogue'
  | 'shot_list'
  | 'storyboard'
  | 'brand_kit'
  | 'production_notes';

export interface CreativeDocument {
  id: Id;
  project_id: Id;
  kind: CreativeDocumentKind;
  title: string;
  language: string;
  current_version_id?: Id;
  created_by: Id;
  created_at: ISODateTime;
  updated_at: ISODateTime;
}

export interface CreativeDocumentVersion {
  id: Id;
  document_id: Id;
  version: number;
  content: Record<string, unknown>;
  content_text?: string;
  source: 'human' | 'ai' | 'import';
  generation_id?: Id;
  created_by: Id;
  created_at: ISODateTime;
}

export type ArtifactKind = 'image' | 'video' | 'audio' | 'subtitle' | 'document' | 'project_file' | 'other';
export type ArtifactStatus = 'staged' | 'validating' | 'ready' | 'rejected' | 'deleted';

export interface ProductionArtifact {
  id: Id;
  workspace_id: Id;
  project_id: Id;
  production_id?: Id;
  kind: ArtifactKind;
  status: ArtifactStatus;
  storage_key: string;
  file_name: string;
  mime_type: string;
  byte_size: number;
  sha256: string;
  duration_ms?: number;
  width?: number;
  height?: number;
  frame_rate?: number;
  language?: string;
  source_job_id?: Id;
  source_generation_id?: Id;
  metadata: Record<string, unknown>;
  created_by: Id;
  created_at: ISODateTime;
}

export interface ProjectReference {
  id: Id;
  project_id: Id;
  artifact_id: Id;
  label: string;
  purpose: 'character_identity' | 'location' | 'style' | 'brand' | 'audio' | 'other';
  created_by: Id;
  created_at: ISODateTime;
}


export interface CreateCreativeProjectRequest {
  workspace_id: Id;
  title: string;
  description?: string;
  kind: ProductionKind;
  primary_language?: string;
  languages?: string[];
}

export interface CreateCreativeDocumentRequest {
  kind: CreativeDocumentKind;
  title: string;
  language?: string;
  content: Record<string, unknown>;
  content_text?: string;
  source?: 'human' | 'ai' | 'import';
}


export interface CreateCreativeDocumentVersionRequest {
  content: Record<string, unknown>;
  content_text?: string;
  source?: 'human' | 'ai' | 'import';
  generation_id?: Id;
}
