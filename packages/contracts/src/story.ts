// ZOULA Story Engine contracts — projects, series, characters, scenes, scripts

export type ProjectType = 'film' | 'series' | 'short' | 'commercial' | 'music_video' | 'documentary';
export type ProjectStatus = 'development' | 'pre_production' | 'production' | 'post_production' | 'completed' | 'archived';
export type Language = 'he' | 'en' | 'ar' | string;

// ---- Project --------------------------------------------------------

export interface Project {
  id: string;
  title: string;
  type: ProjectType;
  status: ProjectStatus;
  language: Language;
  genre?: string;
  logline?: string;
  bible?: string;           // Series Bible markdown
  created_at: string;
  updated_at: string;
}

export interface CreateProjectRequest {
  title: string;
  type: ProjectType;
  language?: Language;
  genre?: string;
  logline?: string;
}

// ---- Series / Season / Episode hierarchy ----------------------------

export interface Series {
  id: string;
  project_id: string;
  title: string;
  total_seasons: number;
  created_at: string;
}

export interface Episode {
  id: string;
  project_id: string;
  series_id?: string;
  season_number?: number;
  episode_number: number;
  title: string;
  logline?: string;
  status: 'outline' | 'draft' | 'final' | 'locked';
  created_at: string;
  updated_at: string;
}

export interface CreateEpisodeRequest {
  project_id: string;
  series_id?: string;
  season_number?: number;
  episode_number: number;
  title: string;
  logline?: string;
}

// ---- Character ------------------------------------------------------

export type CharacterRole = 'protagonist' | 'antagonist' | 'supporting' | 'background';

export interface Character {
  id: string;
  project_id: string;
  name: string;
  role: CharacterRole;
  age?: number;
  description?: string;    // Personality, backstory
  appearance?: string;     // Visual description for image generation
  voice_description?: string;
  reference_images?: string[];  // URLs
  created_at: string;
  updated_at: string;
}

export interface CreateCharacterRequest {
  project_id: string;
  name: string;
  role: CharacterRole;
  age?: number;
  description?: string;
  appearance?: string;
  voice_description?: string;
}

// ---- Scene ----------------------------------------------------------

export type SceneStatus = 'outline' | 'draft' | 'approved' | 'produced' | 'completed';

export interface Scene {
  id: string;
  project_id: string;
  episode_id?: string;
  scene_number: number;
  title?: string;
  location?: string;
  time_of_day?: 'day' | 'night' | 'dawn' | 'dusk' | 'interior' | 'exterior';
  description?: string;
  character_ids?: string[];  // Characters in this scene
  status: SceneStatus;
  created_at: string;
  updated_at: string;
}

export interface CreateSceneRequest {
  project_id: string;
  episode_id?: string;
  scene_number: number;
  title?: string;
  location?: string;
  time_of_day?: Scene['time_of_day'];
  description?: string;
  character_ids?: string[];
}

// ---- Script ---------------------------------------------------------

export interface Script {
  id: string;
  project_id: string;
  episode_id?: string;
  scene_id?: string;
  version: number;
  content: string;          // Full screenplay text (Fountain or plain)
  notes?: string;
  status: 'draft' | 'review' | 'approved' | 'final';
  created_at: string;
  updated_at: string;
}

export interface CreateScriptRequest {
  project_id: string;
  episode_id?: string;
  scene_id?: string;
  content: string;
  notes?: string;
}

// ---- Generation attempt tracking ------------------------------------

export type AttemptStatus = 'created' | 'validated' | 'queued' | 'claimed' | 'processing' | 'validating' | 'completed' | 'failed' | 'cancelled' | 'budget_exceeded';

export interface JobAttempt {
  id: string;
  job_id: string;
  attempt_number: number;
  parent_attempt_id?: string;
  status: AttemptStatus;
  lease_token?: string;
  lease_expires_at?: string;
  heartbeat_at?: string;
  worker_id?: string;
  output?: Record<string, unknown>;
  error?: string;
  created_at: string;
  updated_at: string;
}

// ---- Shot (Director's Shot Plan) ------------------------------------

export type ShotType =
  | 'extreme_wide' | 'wide' | 'medium_wide' | 'medium' | 'medium_close_up'
  | 'close_up' | 'extreme_close_up' | 'over_the_shoulder' | 'insert' | 'aerial' | 'pov';

export type CameraMovement =
  | 'static' | 'pan' | 'tilt' | 'dolly' | 'track' | 'crane' | 'handheld' | 'drone' | 'zoom';

export interface Shot {
  id: string;
  project_id: string;
  scene_id?: string;
  episode_id?: string;
  shot_number: number;
  slug: string;
  shot_type: ShotType;
  camera_movement: CameraMovement;
  lens_mm?: number;
  duration_seconds?: number;
  action: string;
  dialogue?: string;
  sound_notes?: string;
  vfx_notes?: string;
  generation_job_id?: string;
  frame_url?: string;
  status: 'draft' | 'approved' | 'generated' | 'locked';
  created_at: string;
  updated_at: string;
}

export interface CreateShotRequest {
  project_id: string;
  scene_id?: string;
  episode_id?: string;
  shot_number: number;
  slug?: string;
  shot_type: ShotType;
  camera_movement?: CameraMovement;
  lens_mm?: number;
  duration_seconds?: number;
  action: string;
  dialogue?: string;
  sound_notes?: string;
  vfx_notes?: string;
}

// ---- Timeline (OTIO-compatible export) ------------------------------

export interface TimelineClip {
  id: string;
  shot_id: string;
  track: 'video' | 'audio' | 'fx';
  start_frame: number;
  end_frame: number;
  fps: number;
  asset_url?: string;
}
