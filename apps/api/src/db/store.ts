import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import type {
  Job, CreateJobRequest,
  Campaign, CreateCampaignRequest, CampaignStatus,
  StudioMember, CreateMemberRequest,
  ProductionTask, CreateTaskRequest,
  StudioAsset,
  Project, CreateProjectRequest, ProjectStatus,
  Character, CreateCharacterRequest,
  Scene, CreateSceneRequest, SceneStatus,
  Script, CreateScriptRequest,
  Episode, CreateEpisodeRequest,
  JobAttempt, AttemptStatus,
  Shot, CreateShotRequest, ShotType, CameraMovement,
} from '@zula/contracts';

const DB_PATH = process.env['ZULA_DB_PATH'] ?? './data/zula.db';

let _db: DatabaseSync | null = null;

function db(): DatabaseSync {
  if (!_db) {
    if (DB_PATH !== ':memory:') mkdirSync(dirname(resolve(DB_PATH)), { recursive: true });
    _db = new DatabaseSync(DB_PATH);
    _db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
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
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'series',
        status TEXT NOT NULL DEFAULT 'development',
        language TEXT NOT NULL DEFAULT 'he',
        genre TEXT,
        logline TEXT,
        bible TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS characters (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'supporting',
        age INTEGER,
        description TEXT,
        appearance TEXT,
        voice_description TEXT,
        reference_images TEXT NOT NULL DEFAULT '[]',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS scenes (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        episode_id TEXT,
        scene_number INTEGER NOT NULL,
        title TEXT,
        location TEXT,
        time_of_day TEXT,
        description TEXT,
        character_ids TEXT NOT NULL DEFAULT '[]',
        status TEXT NOT NULL DEFAULT 'outline',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS scripts (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        episode_id TEXT,
        scene_id TEXT,
        version INTEGER NOT NULL DEFAULT 1,
        content TEXT NOT NULL,
        notes TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS episodes (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        series_id TEXT,
        season_number INTEGER,
        episode_number INTEGER NOT NULL,
        title TEXT NOT NULL,
        logline TEXT,
        status TEXT NOT NULL DEFAULT 'outline',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS job_attempts (
        id TEXT PRIMARY KEY,
        job_id TEXT NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
        attempt_number INTEGER NOT NULL,
        parent_attempt_id TEXT,
        status TEXT NOT NULL DEFAULT 'created',
        lease_token TEXT,
        lease_expires_at TEXT,
        heartbeat_at TEXT,
        worker_id TEXT,
        output TEXT,
        error TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_characters_project ON characters(project_id);
      CREATE INDEX IF NOT EXISTS idx_scenes_project ON scenes(project_id);
      CREATE INDEX IF NOT EXISTS idx_scenes_episode ON scenes(episode_id);
      CREATE INDEX IF NOT EXISTS idx_scripts_project ON scripts(project_id);
      CREATE INDEX IF NOT EXISTS idx_episodes_project ON episodes(project_id);
      CREATE INDEX IF NOT EXISTS idx_attempts_job ON job_attempts(job_id);
      CREATE TABLE IF NOT EXISTS shots (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
        scene_id TEXT,
        episode_id TEXT,
        shot_number INTEGER NOT NULL,
        slug TEXT NOT NULL DEFAULT '',
        shot_type TEXT NOT NULL DEFAULT 'medium',
        camera_movement TEXT NOT NULL DEFAULT 'static',
        lens_mm INTEGER,
        duration_seconds REAL,
        action TEXT NOT NULL,
        dialogue TEXT,
        sound_notes TEXT,
        vfx_notes TEXT,
        generation_job_id TEXT,
        frame_url TEXT,
        status TEXT NOT NULL DEFAULT 'draft',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_shots_project ON shots(project_id);
      CREATE INDEX IF NOT EXISTS idx_shots_scene ON shots(scene_id);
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
    `UPDATE jobs SET status=?, output=COALESCE(?, output), error=COALESCE(?, error), updated_at=? WHERE id=?`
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

// ---- Projects -------------------------------------------------------

function rowToProject(r: Record<string, unknown>): Project {
  return {
    id: r['id'] as string,
    title: r['title'] as string,
    type: r['type'] as Project['type'],
    status: r['status'] as ProjectStatus,
    language: r['language'] as string,
    genre: r['genre'] as string | undefined,
    logline: r['logline'] as string | undefined,
    bible: r['bible'] as string | undefined,
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createProject(req: CreateProjectRequest): Project {
  const now = new Date().toISOString();
  const p: Project = {
    id: uuidv4(), status: 'development', language: req.language ?? 'he',
    created_at: now, updated_at: now, ...req,
  };
  db().prepare(
    `INSERT INTO projects (id,title,type,status,language,genre,logline,bible,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  ).run(p.id, p.title, p.type, p.status, p.language, p.genre ?? null, p.logline ?? null, p.bible ?? null, p.created_at, p.updated_at);
  return p;
}

export function listProjects(): Project[] {
  return (db().prepare('SELECT * FROM projects ORDER BY created_at DESC').all() as Record<string, unknown>[]).map(rowToProject);
}

export function getProject(id: string): Project | null {
  const r = db().prepare('SELECT * FROM projects WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToProject(r) : null;
}

export function updateProject(id: string, fields: Partial<Pick<Project, 'title' | 'status' | 'logline' | 'bible' | 'genre'>>): Project | null {
  const now = new Date().toISOString();
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  for (const [k, v] of Object.entries(fields)) {
    sets.push(`${k}=?`);
    vals.push(v ?? null);
  }
  if (sets.length === 0) return getProject(id);
  sets.push('updated_at=?');
  vals.push(now, id);
  db().prepare(`UPDATE projects SET ${sets.join(',')} WHERE id=?`).run(...vals);
  return getProject(id);
}

export function deleteProject(id: string): boolean {
  return ((db().prepare('DELETE FROM projects WHERE id=?').run(id)) as { changes: number }).changes > 0;
}

// ---- Characters -----------------------------------------------------

function rowToCharacter(r: Record<string, unknown>): Character {
  return {
    id: r['id'] as string,
    project_id: r['project_id'] as string,
    name: r['name'] as string,
    role: r['role'] as Character['role'],
    age: r['age'] as number | undefined,
    description: r['description'] as string | undefined,
    appearance: r['appearance'] as string | undefined,
    voice_description: r['voice_description'] as string | undefined,
    reference_images: JSON.parse(r['reference_images'] as string) as string[],
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createCharacter(req: CreateCharacterRequest): Character {
  const now = new Date().toISOString();
  const c: Character = { id: uuidv4(), reference_images: [], created_at: now, updated_at: now, ...req };
  db().prepare(
    `INSERT INTO characters (id,project_id,name,role,age,description,appearance,voice_description,reference_images,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`
  ).run(c.id, c.project_id, c.name, c.role, c.age ?? null, c.description ?? null, c.appearance ?? null, c.voice_description ?? null, JSON.stringify(c.reference_images), c.created_at, c.updated_at);
  return c;
}

export function listCharacters(project_id: string): Character[] {
  return (db().prepare('SELECT * FROM characters WHERE project_id=? ORDER BY name').all(project_id) as Record<string, unknown>[]).map(rowToCharacter);
}

export function getCharacter(id: string): Character | null {
  const r = db().prepare('SELECT * FROM characters WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToCharacter(r) : null;
}

export function updateCharacter(id: string, fields: Partial<Omit<Character, 'id' | 'project_id' | 'created_at' | 'updated_at'>>): Character | null {
  const now = new Date().toISOString();
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  for (const [k, v] of Object.entries(fields)) {
    sets.push(`${k}=?`);
    vals.push(k === 'reference_images' ? JSON.stringify(v) : (v as string | number | null ?? null));
  }
  if (sets.length === 0) return getCharacter(id);
  sets.push('updated_at=?');
  vals.push(now, id);
  db().prepare(`UPDATE characters SET ${sets.join(',')} WHERE id=?`).run(...vals);
  return getCharacter(id);
}

export function deleteCharacter(id: string): boolean {
  return ((db().prepare('DELETE FROM characters WHERE id=?').run(id)) as { changes: number }).changes > 0;
}

// ---- Scenes ---------------------------------------------------------

function rowToScene(r: Record<string, unknown>): Scene {
  return {
    id: r['id'] as string,
    project_id: r['project_id'] as string,
    episode_id: r['episode_id'] as string | undefined,
    scene_number: r['scene_number'] as number,
    title: r['title'] as string | undefined,
    location: r['location'] as string | undefined,
    time_of_day: r['time_of_day'] as Scene['time_of_day'],
    description: r['description'] as string | undefined,
    character_ids: JSON.parse(r['character_ids'] as string) as string[],
    status: r['status'] as SceneStatus,
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createScene(req: CreateSceneRequest): Scene {
  const now = new Date().toISOString();
  const s: Scene = { id: uuidv4(), status: 'outline', character_ids: [], created_at: now, updated_at: now, ...req };
  db().prepare(
    `INSERT INTO scenes (id,project_id,episode_id,scene_number,title,location,time_of_day,description,character_ids,status,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
  ).run(s.id, s.project_id, s.episode_id ?? null, s.scene_number, s.title ?? null, s.location ?? null, s.time_of_day ?? null, s.description ?? null, JSON.stringify(s.character_ids), s.status, s.created_at, s.updated_at);
  return s;
}

export function listScenes(project_id: string, episode_id?: string): Scene[] {
  const rows = episode_id
    ? db().prepare('SELECT * FROM scenes WHERE project_id=? AND episode_id=? ORDER BY scene_number').all(project_id, episode_id) as Record<string, unknown>[]
    : db().prepare('SELECT * FROM scenes WHERE project_id=? ORDER BY scene_number').all(project_id) as Record<string, unknown>[];
  return rows.map(rowToScene);
}

export function getScene(id: string): Scene | null {
  const r = db().prepare('SELECT * FROM scenes WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToScene(r) : null;
}

export function updateScene(id: string, fields: Partial<Omit<Scene, 'id' | 'project_id' | 'created_at' | 'updated_at'>>): Scene | null {
  const now = new Date().toISOString();
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  for (const [k, v] of Object.entries(fields)) {
    sets.push(`${k}=?`);
    vals.push(k === 'character_ids' ? JSON.stringify(v) : (v as string | number | null ?? null));
  }
  if (sets.length === 0) return getScene(id);
  sets.push('updated_at=?');
  vals.push(now, id);
  db().prepare(`UPDATE scenes SET ${sets.join(',')} WHERE id=?`).run(...vals);
  return getScene(id);
}

export function deleteScene(id: string): boolean {
  return ((db().prepare('DELETE FROM scenes WHERE id=?').run(id)) as { changes: number }).changes > 0;
}

// ---- Scripts --------------------------------------------------------

function rowToScript(r: Record<string, unknown>): Script {
  return {
    id: r['id'] as string,
    project_id: r['project_id'] as string,
    episode_id: r['episode_id'] as string | undefined,
    scene_id: r['scene_id'] as string | undefined,
    version: r['version'] as number,
    content: r['content'] as string,
    notes: r['notes'] as string | undefined,
    status: r['status'] as Script['status'],
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createScript(req: CreateScriptRequest): Script {
  const now = new Date().toISOString();
  const existing = db().prepare(
    'SELECT COUNT(*) as cnt FROM scripts WHERE project_id=? AND scene_id IS ?'
  ).get(req.project_id, req.scene_id ?? null) as { cnt: number };
  const version = (existing.cnt ?? 0) + 1;
  const s: Script = { id: uuidv4(), version, status: 'draft', created_at: now, updated_at: now, ...req };
  db().prepare(
    `INSERT INTO scripts (id,project_id,episode_id,scene_id,version,content,notes,status,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  ).run(s.id, s.project_id, s.episode_id ?? null, s.scene_id ?? null, s.version, s.content, s.notes ?? null, s.status, s.created_at, s.updated_at);
  return s;
}

export function listScripts(project_id: string, scene_id?: string): Script[] {
  const rows = scene_id
    ? db().prepare('SELECT * FROM scripts WHERE project_id=? AND scene_id=? ORDER BY version DESC').all(project_id, scene_id) as Record<string, unknown>[]
    : db().prepare('SELECT * FROM scripts WHERE project_id=? ORDER BY created_at DESC').all(project_id) as Record<string, unknown>[];
  return rows.map(rowToScript);
}

export function getScript(id: string): Script | null {
  const r = db().prepare('SELECT * FROM scripts WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToScript(r) : null;
}

export function approveScript(id: string): Script | null {
  const now = new Date().toISOString();
  db().prepare("UPDATE scripts SET status='approved',updated_at=? WHERE id=?").run(now, id);
  return getScript(id);
}

// ---- Episodes -------------------------------------------------------

function rowToEpisode(r: Record<string, unknown>): Episode {
  return {
    id: r['id'] as string,
    project_id: r['project_id'] as string,
    series_id: r['series_id'] as string | undefined,
    season_number: r['season_number'] as number | undefined,
    episode_number: r['episode_number'] as number,
    title: r['title'] as string,
    logline: r['logline'] as string | undefined,
    status: r['status'] as Episode['status'],
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createEpisode(req: CreateEpisodeRequest): Episode {
  const now = new Date().toISOString();
  const e: Episode = { id: uuidv4(), status: 'outline', created_at: now, updated_at: now, ...req };
  db().prepare(
    `INSERT INTO episodes (id,project_id,series_id,season_number,episode_number,title,logline,status,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?)`
  ).run(e.id, e.project_id, e.series_id ?? null, e.season_number ?? null, e.episode_number, e.title, e.logline ?? null, e.status, e.created_at, e.updated_at);
  return e;
}

export function listEpisodes(project_id: string): Episode[] {
  return (db().prepare('SELECT * FROM episodes WHERE project_id=? ORDER BY season_number,episode_number').all(project_id) as Record<string, unknown>[]).map(rowToEpisode);
}

export function getEpisode(id: string): Episode | null {
  const r = db().prepare('SELECT * FROM episodes WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToEpisode(r) : null;
}

// ---- Job Attempts ---------------------------------------------------

function rowToAttempt(r: Record<string, unknown>): JobAttempt {
  return {
    id: r['id'] as string,
    job_id: r['job_id'] as string,
    attempt_number: r['attempt_number'] as number,
    parent_attempt_id: r['parent_attempt_id'] as string | undefined,
    status: r['status'] as AttemptStatus,
    lease_token: r['lease_token'] as string | undefined,
    lease_expires_at: r['lease_expires_at'] as string | undefined,
    heartbeat_at: r['heartbeat_at'] as string | undefined,
    worker_id: r['worker_id'] as string | undefined,
    output: r['output'] ? JSON.parse(r['output'] as string) as Record<string, unknown> : undefined,
    error: r['error'] as string | undefined,
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createAttempt(job_id: string, parent_attempt_id?: string): JobAttempt {
  const now = new Date().toISOString();
  const existing = db().prepare('SELECT COUNT(*) as cnt FROM job_attempts WHERE job_id=?').get(job_id) as { cnt: number };
  const attempt_number = (existing.cnt ?? 0) + 1;
  const a: JobAttempt = {
    id: uuidv4(), job_id, attempt_number, parent_attempt_id,
    status: 'created', created_at: now, updated_at: now,
  };
  db().prepare(
    `INSERT INTO job_attempts (id,job_id,attempt_number,parent_attempt_id,status,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?)`
  ).run(a.id, a.job_id, a.attempt_number, a.parent_attempt_id ?? null, a.status, a.created_at, a.updated_at);
  return a;
}

export function getAttempt(id: string): JobAttempt | null {
  const r = db().prepare('SELECT * FROM job_attempts WHERE id=?').get(id) as Record<string, unknown> | undefined;
  return r ? rowToAttempt(r) : null;
}

export function listAttempts(job_id: string): JobAttempt[] {
  return (db().prepare('SELECT * FROM job_attempts WHERE job_id=? ORDER BY attempt_number').all(job_id) as Record<string, unknown>[]).map(rowToAttempt);
}

export function claimAttempt(id: string, worker_id: string, lease_ttl_seconds = 120): JobAttempt | null {
  const now = new Date();
  const lease_expires_at = new Date(now.getTime() + lease_ttl_seconds * 1000).toISOString();
  const lease_token = uuidv4();
  db().prepare(
    `UPDATE job_attempts SET status='claimed',worker_id=?,lease_token=?,lease_expires_at=?,heartbeat_at=?,updated_at=?
     WHERE id=? AND status='queued'`
  ).run(worker_id, lease_token, lease_expires_at, now.toISOString(), now.toISOString(), id);
  return getAttempt(id);
}

export function heartbeatAttempt(id: string, lease_token: string, lease_ttl_seconds = 120): boolean {
  const now = new Date();
  const lease_expires_at = new Date(now.getTime() + lease_ttl_seconds * 1000).toISOString();
  const result = db().prepare(
    `UPDATE job_attempts SET heartbeat_at=?,lease_expires_at=?,updated_at=?
     WHERE id=? AND lease_token=? AND lease_expires_at > ?`
  ).run(now.toISOString(), lease_expires_at, now.toISOString(), id, lease_token, now.toISOString());
  return (result as { changes: number }).changes > 0;
}

export function completeAttempt(id: string, lease_token: string, output: Record<string, unknown>): JobAttempt | null {
  const now = new Date().toISOString();
  const result = db().prepare(
    `UPDATE job_attempts SET status='completed',output=?,updated_at=? WHERE id=? AND lease_token=?`
  ).run(JSON.stringify(output), now, id, lease_token);
  if ((result as { changes: number }).changes === 0) return null;
  return getAttempt(id);
}

export function failAttempt(id: string, error: string): void {
  const now = new Date().toISOString();
  db().prepare(`UPDATE job_attempts SET status='failed',error=?,updated_at=? WHERE id=?`).run(error, now, id);
}

export function expireStaleAttempts(): number {
  const now = new Date().toISOString();
  const result = db().prepare(
    `UPDATE job_attempts SET status='failed',error='lease_expired',updated_at=?
     WHERE status IN ('claimed','processing') AND lease_expires_at < ?`
  ).run(now, now);
  return (result as { changes: number }).changes;
}

// ---- Shots ----------------------------------------------------------

function rowToShot(r: Record<string, unknown>): Shot {
  return {
    id: r['id'] as string,
    project_id: r['project_id'] as string,
    scene_id: r['scene_id'] as string | undefined,
    episode_id: r['episode_id'] as string | undefined,
    shot_number: r['shot_number'] as number,
    slug: r['slug'] as string,
    shot_type: r['shot_type'] as ShotType,
    camera_movement: r['camera_movement'] as CameraMovement,
    lens_mm: r['lens_mm'] as number | undefined,
    duration_seconds: r['duration_seconds'] as number | undefined,
    action: r['action'] as string,
    dialogue: r['dialogue'] as string | undefined,
    sound_notes: r['sound_notes'] as string | undefined,
    vfx_notes: r['vfx_notes'] as string | undefined,
    generation_job_id: r['generation_job_id'] as string | undefined,
    frame_url: r['frame_url'] as string | undefined,
    status: r['status'] as Shot['status'],
    created_at: r['created_at'] as string,
    updated_at: r['updated_at'] as string,
  };
}

export function createShot(req: CreateShotRequest): Shot {
  const now = new Date().toISOString();
  const id = uuidv4();
  db().prepare(`INSERT INTO shots (id,project_id,scene_id,episode_id,shot_number,slug,shot_type,camera_movement,lens_mm,duration_seconds,action,dialogue,sound_notes,vfx_notes,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, req.project_id, req.scene_id ?? null, req.episode_id ?? null, req.shot_number, req.slug ?? `${req.shot_number}`, req.shot_type, req.camera_movement ?? 'static', req.lens_mm ?? null, req.duration_seconds ?? null, req.action, req.dialogue ?? null, req.sound_notes ?? null, req.vfx_notes ?? null, 'draft', now, now);
  return getShot(id)!;
}

export function listShots(project_id: string): Shot[] {
  const rows = db().prepare(`SELECT * FROM shots WHERE project_id=? ORDER BY shot_number ASC`).all(project_id);
  return (rows as Record<string, unknown>[]).map(rowToShot);
}

export function getShot(id: string): Shot | null {
  const row = db().prepare(`SELECT * FROM shots WHERE id=?`).get(id);
  return row ? rowToShot(row as Record<string, unknown>) : null;
}

export function updateShot(id: string, fields: Partial<Pick<Shot, 'shot_type' | 'camera_movement' | 'action' | 'dialogue' | 'status' | 'frame_url' | 'generation_job_id' | 'sound_notes' | 'vfx_notes' | 'lens_mm' | 'duration_seconds' | 'slug'>>): Shot | null {
  const now = new Date().toISOString();
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined) { sets.push(`${k}=?`); vals.push(v as string | number | null ?? null); }
  }
  if (!sets.length) return getShot(id);
  sets.push('updated_at=?'); vals.push(now); vals.push(id);
  db().prepare(`UPDATE shots SET ${sets.join(',')} WHERE id=?`).run(...vals as never[]);
  return getShot(id);
}

export function deleteShot(id: string): boolean {
  const result = db().prepare(`DELETE FROM shots WHERE id=?`).run(id);
  return (result as { changes: number }).changes > 0;
}
