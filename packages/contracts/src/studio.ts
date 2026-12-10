// ZULA Studio — advertising agency domain contracts

export type StudioRole =
  | 'account_manager'
  | 'creative_director'
  | 'art_director'
  | 'copywriter'
  | 'director'
  | 'producer'
  | 'dop'               // Director of Photography
  | 'editor'
  | 'motion_designer'
  | 'sound_designer'
  | 'production_coordinator'
  | 'talent'
  | 'client';

export const ROLE_LABELS: Record<StudioRole, string> = {
  account_manager: 'מנהל לקוח',
  creative_director: 'מנהל קריאייטיב',
  art_director: 'מנהל אמנותי',
  copywriter: 'קופירייטר',
  director: 'במאי',
  producer: 'מפיק',
  dop: 'צלם',
  editor: 'עורך',
  motion_designer: 'מעצב מוגן',
  sound_designer: 'מעצב קול',
  production_coordinator: 'רכז הפקה',
  talent: 'שחקן / דוגמן',
  client: 'לקוח',
};

export type CampaignStatus =
  | 'brief'
  | 'concept'
  | 'pre_production'
  | 'production'
  | 'post_production'
  | 'review'
  | 'approved'
  | 'delivered'
  | 'archived';

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  brief: 'בריף',
  concept: 'קונספט',
  pre_production: 'טרום-הפקה',
  production: 'הפקה',
  post_production: 'פוסט-פרודקשן',
  review: 'אישור',
  approved: 'מאושר',
  delivered: 'נמסר',
  archived: 'ארכיון',
};

export type AssetKind = 'script' | 'image' | 'video' | 'audio' | 'document' | 'reference';

export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'done' | 'blocked';

// ---- entities -------------------------------------------------------

export interface StudioMember {
  id: string;
  name: string;
  role: StudioRole;
  email?: string;
  avatar?: string;
  created_at: string;
}

export interface Campaign {
  id: string;
  title: string;
  client: string;
  brand?: string;
  status: CampaignStatus;
  brief?: string;
  budget?: number;
  currency?: string;
  deadline?: string;
  owner_id?: string;
  team_ids: string[];
  created_at: string;
  updated_at: string;
}

export interface ProductionTask {
  id: string;
  campaign_id: string;
  title: string;
  description?: string;
  status: TaskStatus;
  assigned_to?: string;
  role_required?: StudioRole;
  due_date?: string;
  engine?: string;
  job_id?: string;
  created_at: string;
  updated_at: string;
}

export interface StudioAsset {
  id: string;
  campaign_id?: string;
  task_id?: string;
  kind: AssetKind;
  name: string;
  url?: string;
  job_id?: string;
  engine?: string;
  meta?: Record<string, unknown>;
  created_at: string;
}

// ---- request/response -----------------------------------------------

export interface CreateCampaignRequest {
  title: string;
  client: string;
  brand?: string;
  brief?: string;
  budget?: number;
  currency?: string;
  deadline?: string;
  owner_id?: string;
}

export interface CreateTaskRequest {
  campaign_id: string;
  title: string;
  description?: string;
  assigned_to?: string;
  role_required?: StudioRole;
  due_date?: string;
  engine?: string;
}

export interface CreateMemberRequest {
  name: string;
  role: StudioRole;
  email?: string;
}
