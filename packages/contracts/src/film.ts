// ZULA Film Studio — film production domain contracts

export type FilmGenre =
  | 'drama' | 'comedy' | 'thriller' | 'horror' | 'romance'
  | 'action' | 'sci_fi' | 'fantasy' | 'documentary'
  | 'animation' | 'musical' | 'mystery' | 'adventure';

export type FilmStatus =
  | 'concept' | 'development' | 'pre_production'
  | 'production' | 'post_production' | 'completed' | 'archived';

export type CharacterRole = 'protagonist' | 'antagonist' | 'supporting' | 'extra';

export type CameraAngle =
  | 'extreme_wide' | 'wide' | 'medium' | 'close_up' | 'extreme_close_up'
  | 'overhead' | 'low_angle' | 'high_angle' | 'dutch_angle' | 'pov';

export type CameraMovement =
  | 'static' | 'pan_left' | 'pan_right' | 'tilt_up' | 'tilt_down'
  | 'dolly_in' | 'dolly_out' | 'tracking' | 'crane' | 'handheld' | 'drone';

export type ShotType = 'establishing' | 'reaction' | 'action' | 'dialogue' | 'insert' | 'cutaway';

export type TimeOfDay = 'dawn' | 'morning' | 'afternoon' | 'golden_hour' | 'dusk' | 'night' | 'midnight';

// ---- Entities --------------------------------------------------------

export interface FilmProject {
  id: string;
  title: string;
  genre: FilmGenre;
  logline: string;
  synopsis?: string;
  theme?: string;
  target_duration_min?: number;
  status: FilmStatus;
  director?: string;
  producer?: string;
  language: string;
  created_at: string;
  updated_at: string;
}

export interface FilmCharacter {
  id: string;
  project_id: string;
  name: string;
  role: CharacterRole;
  age?: number;
  description: string;
  appearance: string;
  personality: string;
  backstory?: string;
  voice_profile?: string;
  reference_images: string[];
  comfy_lora?: string;
  created_at: string;
  updated_at: string;
}

export interface ScreenplayScene {
  id: string;
  project_id: string;
  act_number: 1 | 2 | 3;
  scene_number: number;
  location: string;
  interior_exterior: 'INT' | 'EXT' | 'INT/EXT';
  time_of_day: TimeOfDay;
  action: string;
  dialogue: SceneLine[];
  characters_present: string[];
  notes?: string;
  created_at: string;
  updated_at: string;
}

export interface SceneLine {
  character: string;
  line: string;
  direction?: string;
}

export interface StoryboardFrame {
  id: string;
  project_id: string;
  scene_id: string;
  shot_number: number;
  shot_type: ShotType;
  camera_angle: CameraAngle;
  camera_movement: CameraMovement;
  lens?: string;
  duration_seconds?: number;
  description: string;
  action: string;
  dialogue?: string;
  comfy_prompt?: string;
  comfy_negative_prompt?: string;
  image_url?: string;
  job_id?: string;
  created_at: string;
}

export interface FilmAgent {
  id: string;
  department: 'executive' | 'screenwriting' | 'directing' | 'cinematography' | 'art' | 'vfx' | 'editing' | 'audio' | 'color';
  name: string;
  role: string;
  model: string;
  system_prompt: string;
}

// ---- Requests --------------------------------------------------------

export interface CreateFilmProjectRequest {
  title: string;
  genre: FilmGenre;
  logline: string;
  synopsis?: string;
  theme?: string;
  target_duration_min?: number;
  language?: string;
}

export interface CreateCharacterRequest {
  project_id: string;
  name: string;
  role: CharacterRole;
  age?: number;
  description: string;
  appearance: string;
  personality: string;
  backstory?: string;
  voice_profile?: string;
}

export interface CreateSceneRequest {
  project_id: string;
  act_number: 1 | 2 | 3;
  scene_number: number;
  location: string;
  interior_exterior?: 'INT' | 'EXT' | 'INT/EXT';
  time_of_day?: TimeOfDay;
  action: string;
  dialogue?: SceneLine[];
  characters_present?: string[];
  notes?: string;
}

export interface CreateStoryboardFrameRequest {
  project_id: string;
  scene_id: string;
  shot_number: number;
  shot_type?: ShotType;
  camera_angle?: CameraAngle;
  camera_movement?: CameraMovement;
  lens?: string;
  duration_seconds?: number;
  description: string;
  action: string;
  dialogue?: string;
  comfy_prompt?: string;
  comfy_negative_prompt?: string;
}

// ---- AI Agent Requests -----------------------------------------------

export interface AgentScreenplayRequest {
  project_id?: string;
  concept: string;
  genre: FilmGenre;
  target_duration_min?: number;
  language?: string;
  style_notes?: string;
}

export interface AgentCharacterRequest {
  project_id?: string;
  screenplay_summary?: string;
  character_names?: string[];
  genre?: FilmGenre;
}

export interface AgentSceneBreakdownRequest {
  project_id: string;
  screenplay_text: string;
}

export interface AgentStoryboardRequest {
  scene_id: string;
  scene_text: string;
  style?: string;
  characters?: string[];
}

export interface AgentPromptsRequest {
  frame_id?: string;
  description: string;
  characters?: string[];
  style?: string;
  camera_angle?: CameraAngle;
}

export interface AgentResponse {
  agent: string;
  model: string;
  result: unknown;
  tokens_used?: number;
  duration_ms: number;
}
