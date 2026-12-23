import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { runMigrations } from './migrations.js';
import {
  createProductionJob as createOrchestrationJob,
  claimProductionJobById as claimOrchestrationJob,
  startProductionAttempt as startOrchestrationAttempt,
  heartbeatProductionAttempt as heartbeatOrchestrationAttempt,
  completeProductionAttempt as completeOrchestrationAttempt,
  failProductionAttempt as failOrchestrationAttempt,
  getProductionJob as getOrchestrationJob,
  getJobAttempts as getOrchestrationAttempts,
  listProductionJobsForUser as listOrchestrationJobsForUser,
  recoverExpiredProductionLeases as recoverOrchestrationLeases,
  listPendingJobOutbox as listOrchestrationOutbox,
  markJobOutboxDispatched as markOrchestrationOutboxDispatched,
  markJobOutboxFailed as markOrchestrationOutboxFailed,
} from './orchestration-repository.js';
import type {
  Job, CreateJobRequest,
  Campaign, CreateCampaignRequest, CampaignStatus,
  StudioMember, CreateMemberRequest,
  ProductionTask, CreateTaskRequest,
  StudioAsset,
  CreativeProject, CreateCreativeProjectRequest,
  CreativeDocument, CreativeDocumentVersion, CreateCreativeDocumentRequest, CreateCreativeDocumentVersionRequest,
  SubmitJobRequest, FailureClass,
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
    `);
    runMigrations(_db);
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


// ---- Local identity and sessions ------------------------------------

export interface LocalUserCredentials {
  id: string;
  email: string;
  display_name: string;
  password_salt: string;
  password_hash: string;
}

export interface AuthPrincipal {
  user_id: string;
  email: string;
  display_name: string;
  session_id: string;
  workspace_memberships: Array<{ workspace_id: string; workspace_name: string; role: string }>;
}

export function countUsers(): number {
  const row = db().prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
  return Number(row.count);
}

export function createLocalOwner(input: LocalUserCredentials, workspaceName: string): AuthPrincipal {
  const database = db();
  const now = new Date().toISOString();
  const workspaceId = uuidv4();
  const membershipId = uuidv4();

  database.exec('BEGIN IMMEDIATE');
  try {
    const count = database.prepare('SELECT COUNT(*) AS count FROM users').get() as { count: number };
    if (Number(count.count) > 0) throw new Error('OWNER_ALREADY_INITIALIZED');

    database.prepare(
      `INSERT INTO users
       (id,email,display_name,email_verified,auth_provider,auth_subject,password_salt,password_hash,created_at,updated_at)
       VALUES (?,?,?,0,'local',?,?,?,?,?)`
    ).run(input.id, input.email.toLowerCase(), input.display_name, input.email.toLowerCase(),
      input.password_salt, input.password_hash, now, now);

    database.prepare(
      'INSERT INTO workspaces (id,name,slug,status,created_by,created_at,updated_at) VALUES (?,?,?,\'active\',?,?,?)'
    ).run(workspaceId, workspaceName, `owner-${input.id.slice(0, 8)}`, input.id, now, now);

    database.prepare(
      'INSERT INTO workspace_memberships (id,workspace_id,user_id,role,status,created_at,updated_at) VALUES (?,?,?,\'owner\',\'active\',?,?)'
    ).run(membershipId, workspaceId, input.id, now, now);

    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }

  return {
    user_id: input.id,
    email: input.email.toLowerCase(),
    display_name: input.display_name,
    session_id: '',
    workspace_memberships: [{ workspace_id: workspaceId, workspace_name: workspaceName, role: 'owner' }],
  };
}

export function findLocalUserByEmail(email: string): (LocalUserCredentials & { email_verified: boolean }) | null {
  const row = db().prepare(
    `SELECT id,email,display_name,password_salt,password_hash,email_verified
     FROM users WHERE email = ? COLLATE NOCASE AND auth_provider = 'local'`
  ).get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;
  if (!row || typeof row['password_salt'] !== 'string' || typeof row['password_hash'] !== 'string') return null;
  return {
    id: row['id'] as string,
    email: row['email'] as string,
    display_name: row['display_name'] as string,
    password_salt: row['password_salt'],
    password_hash: row['password_hash'],
    email_verified: Number(row['email_verified']) === 1,
  };
}

export function createAuthSession(input: {
  id: string;
  user_id: string;
  token_hash: string;
  csrf_hash: string;
  expires_at: string;
  user_agent?: string;
}): void {
  db().prepare(
    `INSERT INTO auth_sessions
     (id,user_id,token_hash,csrf_hash,expires_at,created_at,user_agent)
     VALUES (?,?,?,?,?,?,?)`
  ).run(input.id, input.user_id, input.token_hash, input.csrf_hash,
    input.expires_at, new Date().toISOString(), input.user_agent ?? null);
}

export function getAuthPrincipalByTokenHash(tokenHash: string): AuthPrincipal | null {
  const row = db().prepare(
    `SELECT s.id AS session_id, u.id AS user_id, u.email, u.display_name
     FROM auth_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?`
  ).get(tokenHash, new Date().toISOString()) as Record<string, unknown> | undefined;
  if (!row) return null;

  const memberships = db().prepare(
    `SELECT m.workspace_id, w.name AS workspace_name, m.role
     FROM workspace_memberships m JOIN workspaces w ON w.id = m.workspace_id
     WHERE m.user_id = ? AND m.status = 'active' AND w.status = 'active'
     ORDER BY w.name`
  ).all(row['user_id'] as string) as Array<Record<string, unknown>>;

  db().prepare('UPDATE auth_sessions SET last_seen_at = ? WHERE id = ?')
    .run(new Date().toISOString(), row['session_id'] as string);

  return {
    user_id: row['user_id'] as string,
    email: row['email'] as string,
    display_name: row['display_name'] as string,
    session_id: row['session_id'] as string,
    workspace_memberships: memberships.map((item) => ({
      workspace_id: item['workspace_id'] as string,
      workspace_name: item['workspace_name'] as string,
      role: item['role'] as string,
    })),
  };
}

export function getSessionCsrfHash(sessionId: string): string | null {
  const row = db().prepare(
    'SELECT csrf_hash FROM auth_sessions WHERE id = ? AND revoked_at IS NULL AND expires_at > ?'
  ).get(sessionId, new Date().toISOString()) as { csrf_hash: string } | undefined;
  return row?.csrf_hash ?? null;
}

export function revokeAuthSession(sessionId: string): void {
  db().prepare('UPDATE auth_sessions SET revoked_at = ? WHERE id = ? AND revoked_at IS NULL')
    .run(new Date().toISOString(), sessionId);
}


// ---- Creative projects and versioned documents ----------------------

function rowToCreativeProject(row: Record<string, unknown>): CreativeProject {
  return {
    id: row['id'] as string,
    workspace_id: row['workspace_id'] as string,
    title: row['title'] as string,
    description: row['description'] as string | undefined,
    kind: row['kind'] as CreativeProject['kind'],
    status: row['status'] as CreativeProject['status'],
    primary_language: row['primary_language'] as string,
    languages: JSON.parse(row['languages_json'] as string) as string[],
    created_by: row['created_by'] as string,
    created_at: row['created_at'] as string,
    updated_at: row['updated_at'] as string,
  };
}

function canCreateInWorkspace(userId: string, workspaceId: string): boolean {
  const row = db().prepare(
    `SELECT 1 AS allowed FROM workspace_memberships m
     JOIN workspaces w ON w.id = m.workspace_id
     WHERE m.user_id = ? AND m.workspace_id = ?
       AND m.status = 'active' AND w.status = 'active'
       AND m.role IN ('owner', 'admin', 'producer', 'creator')`
  ).get(userId, workspaceId);
  return Boolean(row);
}

export function createCreativeProject(
  request: CreateCreativeProjectRequest,
  createdBy: string,
): CreativeProject {
  if (!canCreateInWorkspace(createdBy, request.workspace_id)) {
    throw new Error('WORKSPACE_FORBIDDEN');
  }
  const now = new Date().toISOString();
  const project: CreativeProject = {
    id: uuidv4(),
    workspace_id: request.workspace_id,
    title: request.title.trim(),
    ...(request.description ? { description: request.description.trim() } : {}),
    kind: request.kind,
    status: 'draft',
    primary_language: request.primary_language ?? 'he',
    languages: request.languages?.length ? request.languages : [request.primary_language ?? 'he'],
    created_by: createdBy,
    created_at: now,
    updated_at: now,
  };
  db().prepare(
    `INSERT INTO projects
     (id,workspace_id,title,description,kind,status,primary_language,languages_json,created_by,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`
  ).run(project.id, project.workspace_id, project.title, project.description ?? null,
    project.kind, project.status, project.primary_language, JSON.stringify(project.languages),
    project.created_by, project.created_at, project.updated_at);
  return project;
}

export function listCreativeProjectsForUser(userId: string): CreativeProject[] {
  const rows = db().prepare(
    `SELECT p.* FROM projects p
     JOIN workspace_memberships m ON m.workspace_id = p.workspace_id
     JOIN workspaces w ON w.id = p.workspace_id
     WHERE m.user_id = ? AND m.status = 'active' AND w.status = 'active'
     ORDER BY p.updated_at DESC`
  ).all(userId) as Array<Record<string, unknown>>;
  return rows.map(rowToCreativeProject);
}

export function getCreativeProjectForUser(projectId: string, userId: string): CreativeProject | null {
  const row = db().prepare(
    `SELECT p.* FROM projects p
     JOIN workspace_memberships m ON m.workspace_id = p.workspace_id
     JOIN workspaces w ON w.id = p.workspace_id
     WHERE p.id = ? AND m.user_id = ? AND m.status = 'active' AND w.status = 'active'`
  ).get(projectId, userId) as Record<string, unknown> | undefined;
  return row ? rowToCreativeProject(row) : null;
}

function rowToCreativeDocument(row: Record<string, unknown>): CreativeDocument {
  return {
    id: row['id'] as string,
    project_id: row['project_id'] as string,
    kind: row['kind'] as CreativeDocument['kind'],
    title: row['title'] as string,
    language: row['language'] as string,
    current_version_id: row['current_version_id'] as string | undefined,
    created_by: row['created_by'] as string,
    created_at: row['created_at'] as string,
    updated_at: row['updated_at'] as string,
  };
}

function rowToCreativeDocumentVersion(row: Record<string, unknown>): CreativeDocumentVersion {
  return {
    id: row['id'] as string,
    document_id: row['document_id'] as string,
    version: Number(row['version']),
    content: JSON.parse(row['content_json'] as string) as Record<string, unknown>,
    content_text: row['content_text'] as string | undefined,
    source: row['source'] as CreativeDocumentVersion['source'],
    generation_id: row['generation_id'] as string | undefined,
    created_by: row['created_by'] as string,
    created_at: row['created_at'] as string,
  };
}

export function createCreativeDocument(
  projectId: string,
  userId: string,
  request: CreateCreativeDocumentRequest,
): { document: CreativeDocument; version: CreativeDocumentVersion } {
  const project = getCreativeProjectForUser(projectId, userId);
  if (!project) throw new Error('PROJECT_NOT_FOUND');
  if (!canCreateInWorkspace(userId, project.workspace_id)) throw new Error('PROJECT_FORBIDDEN');
  const now = new Date().toISOString();
  const documentId = uuidv4();
  const versionId = uuidv4();
  const document: CreativeDocument = {
    id: documentId,
    project_id: projectId,
    kind: request.kind,
    title: request.title.trim(),
    language: request.language ?? 'he',
    current_version_id: versionId,
    created_by: userId,
    created_at: now,
    updated_at: now,
  };
  const version: CreativeDocumentVersion = {
    id: versionId,
    document_id: documentId,
    version: 1,
    content: request.content,
    ...(request.content_text ? { content_text: request.content_text } : {}),
    source: request.source ?? 'human',
    created_by: userId,
    created_at: now,
  };

  const database = db();
  database.exec('BEGIN IMMEDIATE');
  try {
    database.prepare(
      `INSERT INTO creative_documents
       (id,project_id,kind,title,language,current_version_id,created_by,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?)`
    ).run(document.id, document.project_id, document.kind, document.title, document.language,
      document.current_version_id ?? null, document.created_by, document.created_at, document.updated_at);
    database.prepare(
      `INSERT INTO creative_document_versions
       (id,document_id,version,content_json,content_text,source,created_by,created_at)
       VALUES (?,?,?,?,?,?,?,?)`
    ).run(version.id, version.document_id, version.version, JSON.stringify(version.content),
      version.content_text ?? null, version.source, version.created_by, version.created_at);
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
  return { document, version };
}

export function listCreativeDocumentsForUser(
  projectId: string,
  userId: string,
): Array<{ document: CreativeDocument; current_version: CreativeDocumentVersion | null }> {
  if (!getCreativeProjectForUser(projectId, userId)) throw new Error('PROJECT_NOT_FOUND');
  const rows = db().prepare(
    `SELECT d.*, v.id AS v_id, v.document_id AS v_document_id, v.version AS v_version,
            v.content_json AS v_content_json, v.content_text AS v_content_text,
            v.source AS v_source, v.generation_id AS v_generation_id,
            v.created_by AS v_created_by, v.created_at AS v_created_at
     FROM creative_documents d
     LEFT JOIN creative_document_versions v ON v.id = d.current_version_id
     WHERE d.project_id = ? ORDER BY d.updated_at DESC`
  ).all(projectId) as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    document: rowToCreativeDocument(row),
    current_version: row['v_id'] ? rowToCreativeDocumentVersion({
      id: row['v_id'],
      document_id: row['v_document_id'],
      version: row['v_version'],
      content_json: row['v_content_json'],
      content_text: row['v_content_text'],
      source: row['v_source'],
      generation_id: row['v_generation_id'],
      created_by: row['v_created_by'],
      created_at: row['v_created_at'],
    }) : null,
  }));
}


export function createCreativeDocumentVersion(
  projectId: string,
  documentId: string,
  userId: string,
  request: CreateCreativeDocumentVersionRequest,
): CreativeDocumentVersion {
  const project = getCreativeProjectForUser(projectId, userId);
  if (!project) throw new Error('PROJECT_NOT_FOUND');
  if (!canCreateInWorkspace(userId, project.workspace_id)) throw new Error('PROJECT_FORBIDDEN');
  const database = db();
  const document = database.prepare(
    'SELECT id FROM creative_documents WHERE id = ? AND project_id = ?'
  ).get(documentId, projectId);
  if (!document) throw new Error('DOCUMENT_NOT_FOUND');

  const now = new Date().toISOString();
  const versionId = uuidv4();
  database.exec('BEGIN IMMEDIATE');
  try {
    const row = database.prepare(
      'SELECT COALESCE(MAX(version), 0) AS latest FROM creative_document_versions WHERE document_id = ?'
    ).get(documentId) as { latest: number };
    const version: CreativeDocumentVersion = {
      id: versionId,
      document_id: documentId,
      version: Number(row.latest) + 1,
      content: request.content,
      ...(request.content_text ? { content_text: request.content_text } : {}),
      source: request.source ?? 'human',
      ...(request.generation_id ? { generation_id: request.generation_id } : {}),
      created_by: userId,
      created_at: now,
    };
    database.prepare(
      `INSERT INTO creative_document_versions
       (id,document_id,version,content_json,content_text,source,generation_id,created_by,created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`
    ).run(version.id, version.document_id, version.version, JSON.stringify(version.content),
      version.content_text ?? null, version.source, version.generation_id ?? null, version.created_by, version.created_at);
    database.prepare(
      'UPDATE creative_documents SET current_version_id = ?, updated_at = ? WHERE id = ?'
    ).run(version.id, now, documentId);
    database.exec('COMMIT');
    return version;
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

export function listCreativeDocumentVersions(
  projectId: string,
  documentId: string,
  userId: string,
): CreativeDocumentVersion[] {
  if (!getCreativeProjectForUser(projectId, userId)) throw new Error('PROJECT_NOT_FOUND');
  const document = db().prepare(
    'SELECT id FROM creative_documents WHERE id = ? AND project_id = ?'
  ).get(documentId, projectId);
  if (!document) throw new Error('DOCUMENT_NOT_FOUND');
  const rows = db().prepare(
    'SELECT * FROM creative_document_versions WHERE document_id = ? ORDER BY version DESC'
  ).all(documentId) as Array<Record<string, unknown>>;
  return rows.map(rowToCreativeDocumentVersion);
}


export function submitProductionJob(request: SubmitJobRequest, requestedBy: string) {
  return createOrchestrationJob(db(), request, requestedBy);
}

export function claimProductionJob(jobId: string, workerId: string, leaseDurationMs: number) {
  return claimOrchestrationJob(db(), jobId, workerId, leaseDurationMs);
}

export function startProductionJobAttempt(jobId: string, attemptId: string, token: string, epoch: number) {
  return startOrchestrationAttempt(db(), jobId, attemptId, token, epoch);
}

export function heartbeatProductionJobAttempt(
  jobId: string, attemptId: string, token: string, epoch: number, leaseDurationMs: number,
) {
  return heartbeatOrchestrationAttempt(db(), jobId, attemptId, token, epoch, leaseDurationMs);
}

export function completeProductionJobAttempt(
  jobId: string, attemptId: string, token: string, epoch: number,
  artifactIds: string[], result?: Record<string, unknown>,
) {
  return completeOrchestrationAttempt(db(), jobId, attemptId, token, epoch, artifactIds, result);
}

export function failProductionJobAttempt(
  jobId: string, attemptId: string, token: string, epoch: number,
  failure: { failure_class: FailureClass; error_code: string; safe_error_message: string; retryable: boolean },
) {
  return failOrchestrationAttempt(db(), jobId, attemptId, token, epoch, failure);
}

export function getProductionJobById(jobId: string) {
  return getOrchestrationJob(db(), jobId);
}

export function getProductionJobForUser(jobId: string, userId: string) {
  const row = db().prepare(
    `SELECT j.* FROM production_jobs j
     JOIN workspace_memberships m ON m.workspace_id = j.workspace_id
     JOIN workspaces w ON w.id = j.workspace_id
     WHERE j.id = ? AND m.user_id = ? AND m.status = 'active' AND w.status = 'active'`
  ).get(jobId, userId) as Record<string, unknown> | undefined;
  if (!row) return null;
  return getOrchestrationJob(db(), jobId);
}

export function getProductionJobAttempts(jobId: string) {
  return getOrchestrationAttempts(db(), jobId);
}

export function recoverExpiredProductionJobLeases(maxAttempts = 3) {
  return recoverOrchestrationLeases(db(), maxAttempts);
}

export function listPendingProductionOutbox(limit = 50) {
  return listOrchestrationOutbox(db(), limit);
}

export function markProductionOutboxDispatched(id: string) {
  return markOrchestrationOutboxDispatched(db(), id);
}

export function markProductionOutboxFailed(id: string, error: string, retryAt: string) {
  return markOrchestrationOutboxFailed(db(), id, error, retryAt);
}

export function listProductionJobsForUser(userId: string) {
  return listOrchestrationJobsForUser(db(), userId);
}
