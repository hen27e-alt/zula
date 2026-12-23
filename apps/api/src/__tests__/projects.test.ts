import { createHash } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  principal: {
    user_id: 'user-1',
    email: 'owner@example.test',
    display_name: 'Owner',
    session_id: 'session-1',
    workspace_memberships: [{ workspace_id: 'workspace-1', workspace_name: 'Workspace', role: 'owner' }],
  },
  createCreativeProject: vi.fn(),
  listCreativeProjectsForUser: vi.fn(),
  getCreativeProjectForUser: vi.fn(),
  createCreativeDocument: vi.fn(),
  createCreativeDocumentVersion: vi.fn(),
  listCreativeDocumentVersions: vi.fn(),
  listCreativeDocumentsForUser: vi.fn(),
}));

vi.mock('../db/store.js', () => ({
  closeDb: vi.fn(),
  getAuthPrincipalByTokenHash: vi.fn(() => mocks.principal),
  getSessionCsrfHash: vi.fn(() => createHash('sha256').update('csrf-token').digest('hex')),
  createCreativeProject: mocks.createCreativeProject,
  listCreativeProjectsForUser: mocks.listCreativeProjectsForUser,
  getCreativeProjectForUser: mocks.getCreativeProjectForUser,
  createCreativeDocument: mocks.createCreativeDocument,
  createCreativeDocumentVersion: mocks.createCreativeDocumentVersion,
  listCreativeDocumentVersions: mocks.listCreativeDocumentVersions,
  listCreativeDocumentsForUser: mocks.listCreativeDocumentsForUser,
}));

vi.mock('../queue.js', () => ({
  closeQueue: vi.fn(async () => {}),
  enqueueJob: vi.fn(async () => {}),
  cancelQueuedJob: vi.fn(async () => true),
}));

import { buildApp } from '../app.js';

let app: Awaited<ReturnType<typeof buildApp>>;

const sessionHeaders = {
  cookie: 'zoula_session=session-token; zoula_csrf=csrf-token',
  'x-csrf-token': 'csrf-token',
};

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'test');
  app = await buildApp();
  await app.ready();
});

afterAll(async () => {
  await app.close();
  vi.unstubAllEnvs();
});

beforeEach(() => {
  mocks.createCreativeProject.mockReset();
  mocks.listCreativeProjectsForUser.mockReset();
  mocks.getCreativeProjectForUser.mockReset();
  mocks.createCreativeDocument.mockReset();
  mocks.createCreativeDocumentVersion.mockReset();
  mocks.listCreativeDocumentVersions.mockReset();
  mocks.listCreativeDocumentsForUser.mockReset();
});

describe('authenticated creative project APIs', () => {
  it('lists only projects visible to the authenticated workspace member', async () => {
    mocks.listCreativeProjectsForUser.mockReturnValue([{ id: 'project-1', title: 'Project' }]);
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/projects',
      headers: sessionHeaders,
    });
    expect(response.statusCode).toBe(200);
    expect(mocks.listCreativeProjectsForUser).toHaveBeenCalledWith('user-1');
  });

  it('creates a project in a workspace the current user can access', async () => {
    mocks.createCreativeProject.mockReturnValue({ id: 'project-1', title: 'Short film' });
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/projects',
      headers: sessionHeaders,
      payload: {
        workspace_id: 'workspace-1',
        title: 'Short film',
        kind: 'short_film',
        primary_language: 'he',
      },
    });
    expect(response.statusCode).toBe(201);
    expect(mocks.createCreativeProject).toHaveBeenCalledWith(
      expect.objectContaining({ workspace_id: 'workspace-1', kind: 'short_film' }),
      'user-1',
    );
  });

  it("does not expose a project outside the user's workspace membership", async () => {
    mocks.getCreativeProjectForUser.mockReturnValue(null);
    const response = await app.inject({
      method: 'GET',
      url: '/api/v1/projects/private-project',
      headers: sessionHeaders,
    });
    expect(response.statusCode).toBe(404);
  });

  it('persists creative documents as versioned project records', async () => {
    mocks.createCreativeDocument.mockReturnValue({
      document: { id: 'doc-1', project_id: 'project-1', title: 'Logline' },
      version: { id: 'version-1', version: 1, content: { logline: 'A test logline' } },
    });
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/projects/project-1/documents',
      headers: sessionHeaders,
      payload: {
        kind: 'logline',
        title: 'Logline',
        language: 'he',
        content: { logline: 'A test logline' },
        source: 'ai',
      },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json().version.version).toBe(1);
    expect(mocks.createCreativeDocument).toHaveBeenCalledWith(
      'project-1',
      'user-1',
      expect.objectContaining({ kind: 'logline' }),
    );
  });

  it('appends an immutable creative document revision', async () => {
    mocks.createCreativeDocumentVersion.mockReturnValue({
      id: 'version-2',
      document_id: 'doc-1',
      version: 2,
      content: { logline: 'A revised logline' },
    });
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/projects/project-1/documents/doc-1/versions',
      headers: sessionHeaders,
      payload: {
        content: { logline: 'A revised logline' },
        content_text: 'A revised logline',
        source: 'ai',
      },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json().version).toBe(2);
    expect(mocks.createCreativeDocumentVersion).toHaveBeenCalledWith(
      'project-1',
      'doc-1',
      'user-1',
      expect.objectContaining({ source: 'ai' }),
    );
  });

  it('rejects mutations without a valid CSRF token', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/api/v1/projects',
      headers: { cookie: 'zoula_session=session-token; zoula_csrf=csrf-token' },
      payload: {
        workspace_id: 'workspace-1',
        title: 'Short film',
        kind: 'short_film',
      },
    });
    expect(response.statusCode).toBe(403);
  });
});
