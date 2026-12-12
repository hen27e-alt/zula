import { DatabaseSync } from 'node:sqlite';
import { v4 as uuidv4 } from 'uuid';
import type {
  Job, CreateJobRequest,
  Campaign, CreateCampaignRequest, CampaignStatus,
  StudioMember, CreateMemberRequest,
  ProductionTask, CreateTaskRequest,
  StudioAsset,
  FilmProject, CreateFilmProjectRequest, FilmStatus,
  FilmCharacter, CreateCharacterRequest,
  ScreenplayScene, CreateSceneRequest, SceneLine, TimeOfDay,
  StoryboardFrame, CreateStoryboardFrameRequest,
  CameraAngle, CameraMovement, ShotType, FilmGenre, CharacterRole,
} from '@zula/contracts';

const DB_PATH = process.env['ZULA_DB_PATH'] ?? ':memory:';

let _db: DatabaseSync | null = null;

function db(): DatabaseSync {
  if (!_db) {
    _db = new DatabaseSync(DB_PATH);
    _db.exec(`
      CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        engine TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',
        input TEXT NOT NULL,
        output TEXT,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS members (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        role TEXT NOT NULL,
        email TEXT,
        avatar TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS campaigns (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        client TEXT NOT NULL,
        brand TEXT,
        status TEXT NOT NULL DEFAULT 'brief',
        brief TEXT,
        budget REAL,
        currency TEXT DEFAULT 'ILS',
        deadline TEXT,
        owner_id TEXT,
        team_ids TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        campaign_id TEXT NOT NULL,
        title TEXT NOT NULL,
        description TEXT,
        status TEXT NOT NULL DEFAULT 'todo',
        assigned_to TEXT,
        role_required TEXT,
        due_date TEXT,
        engine TEXT,
        job_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS assets (
        id TEXT PRIMARY KEY,
        campaign_id TEXT,
        task_id TEXT,
        kind TEXT NOT NULL,
        name TEXT NOT NULL,
        url TEXT,
        job_id TEXT,
        engine TEXT,
        meta TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS film_projects (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        genre TEXT NOT NULL DEFAULT 'drama',
        logline TEXT NOT NULL,
        synopsis TEXT,
        theme TEXT,
        target_duration_min REAL,
        status TEXT NOT NULL DEFAULT 'concept',
        director TEXT,
        producer TEXT,
        language TEXT NOT NULL DEFAULT 'he',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS film_characters (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'supporting',
        age INTEGER,
        description TEXT NOT NULL,
        appearance TEXT NOT NULL,
        personality TEXT NOT NULL,
        backstory TEXT,
        voice_profile TEXT,
        reference_images TEXT NOT NULL DEFAULT '[]',
        comfy_lora TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS screenplay_scenes (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        act_number INTEGER NOT NULL DEFAULT 1,
        scene_number INTEGER NOT NULL,
        location TEXT NOT NULL,
        interior_exterior TEXT NOT NULL DEFAULT 'INT',
        time_of_day TEXT NOT NULL DEFAULT 'morning',
        action TEXT NOT NULL,
        dialogue TEXT NOT NULL DEFAULT '[]',
        characters_present TEXT NOT NULL DEFAULT '[]',
        notes TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS storyboard_frames (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        scene_id TEXT NOT NULL,
        shot_number INTEGER NOT NULL,
        shot_type TEXT NOT NULL DEFAULT 'action',
        camera_angle TEXT NOT NULL DEFAULT 'medium',
        camera_movement TEXT NOT NULL DEFAULT 'static',
        lens TEXT,
        duration_seconds REAL,
        description TEXT NOT NULL,
        action TEXT NOT NULL,
        dialogue TEXT,
        comfy_prompt TEXT,
        comfy_negative_prompt TEXT,
        image_url TEXT,
        job_id TEXT,
        created_at TEXT NOT NULL
      );
    `);
  }
  return _db;
}

function rowToJob(row: Record<string, unknown>): Job {
  return {
    id: row['id'] as string,
    engine: row['engine'] as Job['engine'],
    status: row['status'] as Job['status'],
    input: JSON.parse(row['input'] as string) as Record<string, unknown>,
    output: row['output'] ? JSON.parse(row['output'] as string) as Record<string, unknown> : undefined,
    error: row['error'] as string | undefined,
    created_at: row['created_at'] as string,
    updated_at: row['updated_at'] as string,
  };
}

export function createJob(req: CreateJobRequest): Job {
  const now = new Date().toISOString();
  const job: Job = {
    id: uuidv4(),
    engine: req.engine,
    status: 'pending',
    input: req.input,
    created_at: now,
    updated_at: now,
  };
  db().prepare(
    `INSERT INTO jobs (id, engine, status, input, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(job.id, job.engine, job.status, JSON.stringify(job.input), job.created_at, job.updated_at);
  return job;
}

export function getJob(id: string): Job | null {
  const row = db().prepare('SELECT * FROM jobs WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  return row ? rowToJob(row) : null;
}

export function listJobs(): { jobs: Job[]; total: number } {
  const rows = db().prepare('SELECT * FROM jobs ORDER BY created_at DESC').all() as Record<string, unknown>[];
  const jobs = rows.map(rowToJob);
  return { jobs, total: jobs.length };
}

export function updateJobStatus(
  id: string,
  status: Job['status'],
  output?: Record<string, unknown>,
  error?: string
): Job | null {
  const now = new Date().toISOString();
  db().prepare(
    `UPDATE jobs SET status=?, output=?, error=?, updated_at=? WHERE id=?`
  ).run(status, output ? JSON.stringify(output) : null, error ?? null, now, id);
  return getJob(id);
}

export function deleteJob(id: string): boolean {
  const result = db().prepare('DELETE FROM jobs WHERE id = ?').run(id);
  return (result as { changes: number }).changes > 0;
}

export function closeDb(): void {
  _db?.close();
  _db = null;
}

// ---- Members --------------------------------------------------------

function rowToMember(r: Record<string, unknown>): StudioMember {
  return {
    id: r['id'] as string,
    name: r['name'] as string,
    role: r['role'] as StudioMember['role'],
    email: r['email'] as string | undefined,
    avatar: r['avatar'] as string | undefined,
    created_at: r['created_at'] as string,
  };
}

export function createMember(req: CreateMemberRequest): StudioMember {
  const now = new Date().toISOString();
  const m: StudioMember = { id: uuidv4(), ...req, created_at: now };
  db().prepare(
    `INSERT INTO members (id,name,role,email,avatar,created_at) VALUES (?,?,?,?,?,?)`
  ).run(m.id, m.name, m.role, m.email ?? null, m.avatar ?? null, m.created_at);
  return m;
}

export function listMembers(): StudioMember[] {
  return (db().prepare('SELECT * FROM members ORDER BY name').all() as Record<string, unknown>[]).map(rowToMember);
}

export function getMember(id: string): StudioMember | null {
  const r = db().prepare('SELECT * FROM members WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToMember(r) : null;
}

export function deleteMember(id: string): boolean {
  return ((db().prepare('DELETE FROM members WHERE id=?').run(id)) as { changes: number }).changes > 0;
}

// ---- Campaigns ------------------------------------------------------

function rowToCampaign(r: Record<string, unknown>): Campaign {
  return {
    id: r['id'] as string,
    title: r['title'] as string,
    client: r['client'] as string,
    brand: r['brand'] as string | undefined,
    status: r['status'] as CampaignStatus,
    brief: r['brief'] as string | undefined,
    budget: r['budget'] as number | undefined,
    currency: r['currency'] as string | undefined,
    deadline: r['deadline'] as string | undefined,
    owner_id: r['owner_id'] as string | undefined,
    team_ids: JSON.parse(r['team_ids'] as string) as string[],
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createCampaign(req: CreateCampaignRequest): Campaign {
  const now = new Date().toISOString();
  const c: Campaign = {
    id: uuidv4(), status: 'brief', team_ids: [],
    created_at: now, updated_at: now, ...req,
  };
  db().prepare(
    `INSERT INTO campaigns (id,title,client,brand,status,brief,budget,currency,deadline,owner_id,team_ids,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(c.id,c.title,c.client,c.brand??null,c.status,c.brief??null,c.budget??null,c.currency??'ILS',c.deadline??null,c.owner_id??null,JSON.stringify(c.team_ids),c.created_at,c.updated_at);
  return c;
}

export function listCampaigns(): Campaign[] {
  return (db().prepare('SELECT * FROM campaigns ORDER BY created_at DESC').all() as Record<string, unknown>[]).map(rowToCampaign);
}

export function getCampaign(id: string): Campaign | null {
  const r = db().prepare('SELECT * FROM campaigns WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToCampaign(r) : null;
}

export function updateCampaignStatus(id: string, status: CampaignStatus): Campaign | null {
  const now = new Date().toISOString();
  db().prepare('UPDATE campaigns SET status=?,updated_at=? WHERE id=?').run(status, now, id);
  return getCampaign(id);
}

export function deleteCampaign(id: string): boolean {
  return ((db().prepare('DELETE FROM campaigns WHERE id=?').run(id)) as { changes: number }).changes > 0;
}

// ---- Tasks ----------------------------------------------------------

function rowToTask(r: Record<string, unknown>): ProductionTask {
  return {
    id: r['id'] as string,
    campaign_id: r['campaign_id'] as string,
    title: r['title'] as string,
    description: r['description'] as string | undefined,
    status: r['status'] as ProductionTask['status'],
    assigned_to: r['assigned_to'] as string | undefined,
    role_required: r['role_required'] as ProductionTask['role_required'],
    due_date: r['due_date'] as string | undefined,
    engine: r['engine'] as string | undefined,
    job_id: r['job_id'] as string | undefined,
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createTask(req: CreateTaskRequest): ProductionTask {
  const now = new Date().toISOString();
  const t: ProductionTask = { id: uuidv4(), status: 'todo', created_at: now, updated_at: now, ...req };
  db().prepare(
    `INSERT INTO tasks (id,campaign_id,title,description,status,assigned_to,role_required,due_date,engine,job_id,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(t.id,t.campaign_id,t.title,t.description??null,t.status,t.assigned_to??null,t.role_required??null,t.due_date??null,t.engine??null,t.job_id??null,t.created_at,t.updated_at);
  return t;
}

export function listTasksByCampaign(campaign_id: string): ProductionTask[] {
  return (db().prepare('SELECT * FROM tasks WHERE campaign_id=? ORDER BY created_at').all(campaign_id) as Record<string, unknown>[]).map(rowToTask);
}

export function updateTaskStatus(id: string, status: ProductionTask['status']): ProductionTask | null {
  const now = new Date().toISOString();
  db().prepare('UPDATE tasks SET status=?,updated_at=? WHERE id=?').run(status, now, id);
  const r = db().prepare('SELECT * FROM tasks WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToTask(r) : null;
}

export function deleteTask(id: string): boolean {
  return ((db().prepare('DELETE FROM tasks WHERE id=?').run(id)) as { changes: number }).changes > 0;
}

// ---- Assets ---------------------------------------------------------

function rowToAsset(r: Record<string, unknown>): StudioAsset {
  return {
    id: r['id'] as string,
    campaign_id: r['campaign_id'] as string | undefined,
    task_id: r['task_id'] as string | undefined,
    kind: r['kind'] as StudioAsset['kind'],
    name: r['name'] as string,
    url: r['url'] as string | undefined,
    job_id: r['job_id'] as string | undefined,
    engine: r['engine'] as string | undefined,
    meta: r['meta'] ? JSON.parse(r['meta'] as string) as Record<string, unknown> : undefined,
    created_at: r['created_at'] as string,
  };
}

export function createAsset(a: Omit<StudioAsset, 'id' | 'created_at'>): StudioAsset {
  const now = new Date().toISOString();
  const asset: StudioAsset = { id: uuidv4(), ...a, created_at: now };
  db().prepare(
    `INSERT INTO assets (id,campaign_id,task_id,kind,name,url,job_id,engine,meta,created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  ).run(asset.id,asset.campaign_id??null,asset.task_id??null,asset.kind,asset.name,asset.url??null,asset.job_id??null,asset.engine??null,asset.meta?JSON.stringify(asset.meta):null,asset.created_at);
  return asset;
}

export function listAssets(campaign_id?: string): StudioAsset[] {
  const rows = campaign_id
    ? db().prepare('SELECT * FROM assets WHERE campaign_id=? ORDER BY created_at DESC').all(campaign_id) as Record<string, unknown>[]
    : db().prepare('SELECT * FROM assets ORDER BY created_at DESC').all() as Record<string, unknown>[];
  return rows.map(rowToAsset);
}

export function deleteAsset(id: string): boolean {
  return ((db().prepare('DELETE FROM assets WHERE id=?').run(id)) as { changes: number }).changes > 0;
}

// ---- Film Projects --------------------------------------------------

function rowToFilmProject(r: Record<string, unknown>): FilmProject {
  return {
    id: r['id'] as string,
    title: r['title'] as string,
    genre: r['genre'] as FilmGenre,
    logline: r['logline'] as string,
    synopsis: r['synopsis'] as string | undefined,
    theme: r['theme'] as string | undefined,
    target_duration_min: r['target_duration_min'] as number | undefined,
    status: r['status'] as FilmStatus,
    director: r['director'] as string | undefined,
    producer: r['producer'] as string | undefined,
    language: r['language'] as string,
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createFilmProject(req: CreateFilmProjectRequest): FilmProject {
  const now = new Date().toISOString();
  const p: FilmProject = {
    id: uuidv4(), status: 'concept', language: 'he',
    created_at: now, updated_at: now, ...req,
  };
  db().prepare(
    `INSERT INTO film_projects (id,title,genre,logline,synopsis,theme,target_duration_min,status,director,producer,language,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(p.id,p.title,p.genre,p.logline,p.synopsis??null,p.theme??null,p.target_duration_min??null,p.status,p.director??null,p.producer??null,p.language,p.created_at,p.updated_at);
  return p;
}

export function listFilmProjects(): FilmProject[] {
  return (db().prepare('SELECT * FROM film_projects ORDER BY created_at DESC').all() as Record<string, unknown>[]).map(rowToFilmProject);
}

export function getFilmProject(id: string): FilmProject | null {
  const r = db().prepare('SELECT * FROM film_projects WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToFilmProject(r) : null;
}

export function updateFilmProject(id: string, patch: Partial<Pick<FilmProject,'title'|'synopsis'|'theme'|'status'|'director'|'producer'>>): FilmProject | null {
  const now = new Date().toISOString();
  const fields = Object.entries(patch).filter(([,v]) => v !== undefined).map(([k]) => `${k}=?`).join(',');
  if (!fields) return getFilmProject(id);
  const values = Object.values(patch).filter(v => v !== undefined);
  db().prepare(`UPDATE film_projects SET ${fields},updated_at=? WHERE id=?`).run(...values, now, id);
  return getFilmProject(id);
}

export function deleteFilmProject(id: string): boolean {
  return ((db().prepare('DELETE FROM film_projects WHERE id=?').run(id)) as { changes: number }).changes > 0;
}

// ---- Film Characters ------------------------------------------------

function rowToCharacter(r: Record<string, unknown>): FilmCharacter {
  return {
    id: r['id'] as string,
    project_id: r['project_id'] as string,
    name: r['name'] as string,
    role: r['role'] as CharacterRole,
    age: r['age'] as number | undefined,
    description: r['description'] as string,
    appearance: r['appearance'] as string,
    personality: r['personality'] as string,
    backstory: r['backstory'] as string | undefined,
    voice_profile: r['voice_profile'] as string | undefined,
    reference_images: JSON.parse(r['reference_images'] as string) as string[],
    comfy_lora: r['comfy_lora'] as string | undefined,
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createCharacter(req: CreateCharacterRequest): FilmCharacter {
  const now = new Date().toISOString();
  const c: FilmCharacter = { id: uuidv4(), reference_images: [], created_at: now, updated_at: now, ...req };
  db().prepare(
    `INSERT INTO film_characters (id,project_id,name,role,age,description,appearance,personality,backstory,voice_profile,reference_images,comfy_lora,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(c.id,c.project_id,c.name,c.role,c.age??null,c.description,c.appearance,c.personality,c.backstory??null,c.voice_profile??null,JSON.stringify(c.reference_images),c.comfy_lora??null,c.created_at,c.updated_at);
  return c;
}

export function listCharacters(project_id: string): FilmCharacter[] {
  return (db().prepare('SELECT * FROM film_characters WHERE project_id=? ORDER BY role,name').all(project_id) as Record<string, unknown>[]).map(rowToCharacter);
}

export function getCharacter(id: string): FilmCharacter | null {
  const r = db().prepare('SELECT * FROM film_characters WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToCharacter(r) : null;
}

export function updateCharacter(id: string, patch: Partial<Pick<FilmCharacter,'description'|'appearance'|'personality'|'backstory'|'voice_profile'|'comfy_lora'|'reference_images'>>): FilmCharacter | null {
  const now = new Date().toISOString();
  const entries = Object.entries(patch).filter(([,v]) => v !== undefined);
  if (!entries.length) return getCharacter(id);
  const fields = entries.map(([k]) => `${k}=?`).join(',');
  const values = entries.map(([k,v]) => k === 'reference_images' ? JSON.stringify(v) : v as string | number | null);
  db().prepare(`UPDATE film_characters SET ${fields},updated_at=? WHERE id=?`).run(...values, now, id);
  return getCharacter(id);
}

export function deleteCharacter(id: string): boolean {
  return ((db().prepare('DELETE FROM film_characters WHERE id=?').run(id)) as { changes: number }).changes > 0;
}

// ---- Screenplay Scenes ----------------------------------------------

function rowToScene(r: Record<string, unknown>): ScreenplayScene {
  return {
    id: r['id'] as string,
    project_id: r['project_id'] as string,
    act_number: r['act_number'] as 1 | 2 | 3,
    scene_number: r['scene_number'] as number,
    location: r['location'] as string,
    interior_exterior: r['interior_exterior'] as 'INT' | 'EXT' | 'INT/EXT',
    time_of_day: r['time_of_day'] as TimeOfDay,
    action: r['action'] as string,
    dialogue: JSON.parse(r['dialogue'] as string) as SceneLine[],
    characters_present: JSON.parse(r['characters_present'] as string) as string[],
    notes: r['notes'] as string | undefined,
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createScene(req: CreateSceneRequest): ScreenplayScene {
  const now = new Date().toISOString();
  const s: ScreenplayScene = {
    id: uuidv4(),
    interior_exterior: 'INT',
    time_of_day: 'morning',
    dialogue: [],
    characters_present: [],
    created_at: now,
    updated_at: now,
    ...req,
  };
  db().prepare(
    `INSERT INTO screenplay_scenes (id,project_id,act_number,scene_number,location,interior_exterior,time_of_day,action,dialogue,characters_present,notes,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(s.id,s.project_id,s.act_number,s.scene_number,s.location,s.interior_exterior,s.time_of_day,s.action,JSON.stringify(s.dialogue),JSON.stringify(s.characters_present),s.notes??null,s.created_at,s.updated_at);
  return s;
}

export function listScenes(project_id: string): ScreenplayScene[] {
  return (db().prepare('SELECT * FROM screenplay_scenes WHERE project_id=? ORDER BY act_number,scene_number').all(project_id) as Record<string, unknown>[]).map(rowToScene);
}

export function getScene(id: string): ScreenplayScene | null {
  const r = db().prepare('SELECT * FROM screenplay_scenes WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToScene(r) : null;
}

export function updateScene(id: string, patch: Partial<Pick<ScreenplayScene,'action'|'dialogue'|'notes'|'characters_present'>>): ScreenplayScene | null {
  const now = new Date().toISOString();
  const entries = Object.entries(patch).filter(([,v]) => v !== undefined);
  if (!entries.length) return getScene(id);
  const fields = entries.map(([k]) => `${k}=?`).join(',');
  const values = entries.map(([k,v]) => ['dialogue','characters_present'].includes(k) ? JSON.stringify(v) : v as string | number | null);
  db().prepare(`UPDATE screenplay_scenes SET ${fields},updated_at=? WHERE id=?`).run(...values, now, id);
  return getScene(id);
}

export function deleteScene(id: string): boolean {
  return ((db().prepare('DELETE FROM screenplay_scenes WHERE id=?').run(id)) as { changes: number }).changes > 0;
}

// ---- Storyboard Frames ----------------------------------------------

function rowToFrame(r: Record<string, unknown>): StoryboardFrame {
  return {
    id: r['id'] as string,
    project_id: r['project_id'] as string,
    scene_id: r['scene_id'] as string,
    shot_number: r['shot_number'] as number,
    shot_type: r['shot_type'] as ShotType,
    camera_angle: r['camera_angle'] as CameraAngle,
    camera_movement: r['camera_movement'] as CameraMovement,
    lens: r['lens'] as string | undefined,
    duration_seconds: r['duration_seconds'] as number | undefined,
    description: r['description'] as string,
    action: r['action'] as string,
    dialogue: r['dialogue'] as string | undefined,
    comfy_prompt: r['comfy_prompt'] as string | undefined,
    comfy_negative_prompt: r['comfy_negative_prompt'] as string | undefined,
    image_url: r['image_url'] as string | undefined,
    job_id: r['job_id'] as string | undefined,
    created_at: r['created_at'] as string,
  };
}

export function createStoryboardFrame(req: CreateStoryboardFrameRequest): StoryboardFrame {
  const now = new Date().toISOString();
  const f: StoryboardFrame = {
    id: uuidv4(),
    shot_type: 'action',
    camera_angle: 'medium',
    camera_movement: 'static',
    created_at: now,
    ...req,
  };
  db().prepare(
    `INSERT INTO storyboard_frames (id,project_id,scene_id,shot_number,shot_type,camera_angle,camera_movement,lens,duration_seconds,description,action,dialogue,comfy_prompt,comfy_negative_prompt,image_url,job_id,created_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(f.id,f.project_id,f.scene_id,f.shot_number,f.shot_type,f.camera_angle,f.camera_movement,f.lens??null,f.duration_seconds??null,f.description,f.action,f.dialogue??null,f.comfy_prompt??null,f.comfy_negative_prompt??null,f.image_url??null,f.job_id??null,f.created_at);
  return f;
}

export function listStoryboardFrames(project_id: string, scene_id?: string): StoryboardFrame[] {
  const rows = scene_id
    ? db().prepare('SELECT * FROM storyboard_frames WHERE project_id=? AND scene_id=? ORDER BY shot_number').all(project_id, scene_id) as Record<string, unknown>[]
    : db().prepare('SELECT * FROM storyboard_frames WHERE project_id=? ORDER BY scene_id,shot_number').all(project_id) as Record<string, unknown>[];
  return rows.map(rowToFrame);
}

export function getStoryboardFrame(id: string): StoryboardFrame | null {
  const r = db().prepare('SELECT * FROM storyboard_frames WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToFrame(r) : null;
}

export function updateStoryboardFrame(id: string, patch: Partial<Pick<StoryboardFrame,'comfy_prompt'|'comfy_negative_prompt'|'image_url'|'job_id'|'description'|'action'>>): StoryboardFrame | null {
  const entries = Object.entries(patch).filter(([,v]) => v !== undefined);
  if (!entries.length) return getStoryboardFrame(id);
  const fields = entries.map(([k]) => `${k}=?`).join(',');
  const values = entries.map(([,v]) => v);
  db().prepare(`UPDATE storyboard_frames SET ${fields} WHERE id=?`).run(...values, id);
  return getStoryboardFrame(id);
}

export function deleteStoryboardFrame(id: string): boolean {
  return ((db().prepare('DELETE FROM storyboard_frames WHERE id=?').run(id)) as { changes: number }).changes > 0;
}
