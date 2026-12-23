import type { FastifyInstance } from 'fastify';
import type { CreateCreativeDocumentRequest, CreateCreativeDocumentVersionRequest, CreateCreativeProjectRequest } from '@zula/contracts';
import {
  createCreativeDocument,
  createCreativeProject,
  getCreativeProjectForUser,
  listCreativeDocumentsForUser,
  createCreativeDocumentVersion,
  listCreativeDocumentVersions,
  listCreativeProjectsForUser,
} from '../db/store.js';

const PROJECT_KINDS = [
  'film', 'series', 'short_film', 'commercial', 'brand_video', 'music_video',
  'youtube', 'documentary', 'social_campaign', 'motion_graphics', 'other',
] as const;

const DOCUMENT_KINDS = [
  'brief', 'logline', 'synopsis', 'treatment', 'outline', 'beat_sheet',
  'series_bible', 'character_bible', 'location_bible', 'timeline',
  'screenplay', 'scene', 'dialogue', 'shot_list', 'storyboard',
  'brand_kit', 'production_notes',
] as const;

export async function projectsRouter(app: FastifyInstance): Promise<void> {
  app.get('/', async (req, reply) => {
    if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
    return { projects: listCreativeProjectsForUser(req.authPrincipal.user_id) };
  });

  app.post<{ Body: CreateCreativeProjectRequest }>('/', {
    schema: {
      body: {
        type: 'object',
        required: ['workspace_id', 'title', 'kind'],
        additionalProperties: false,
        properties: {
          workspace_id: { type: 'string', minLength: 1, maxLength: 128 },
          title: { type: 'string', minLength: 1, maxLength: 200 },
          description: { type: 'string', maxLength: 12000 },
          kind: { type: 'string', enum: [...PROJECT_KINDS] },
          primary_language: { type: 'string', minLength: 2, maxLength: 20 },
          languages: { type: 'array', maxItems: 20, items: { type: 'string', minLength: 2, maxLength: 20 } },
        },
      },
    },
  }, async (req, reply) => {
    if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
    try {
      const project = createCreativeProject(req.body, req.authPrincipal.user_id);
      return reply.code(201).send(project);
    } catch (error) {
      if (error instanceof Error && error.message === 'WORKSPACE_FORBIDDEN') {
        return reply.code(403).send({ error: 'Workspace access denied' });
      }
      throw error;
    }
  });

  app.get<{ Params: { id: string } }>('/:id', async (req, reply) => {
    if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
    const project = getCreativeProjectForUser(req.params.id, req.authPrincipal.user_id);
    return project ?? reply.code(404).send({ error: 'Project not found' });
  });

  app.get<{ Params: { id: string } }>('/:id/documents', async (req, reply) => {
    if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
    try {
      return { documents: listCreativeDocumentsForUser(req.params.id, req.authPrincipal.user_id) };
    } catch {
      return reply.code(404).send({ error: 'Project not found' });
    }
  });

  app.post<{ Params: { id: string }; Body: CreateCreativeDocumentRequest }>('/:id/documents', {
    schema: {
      params: { type: 'object', required: ['id'], properties: { id: { type: 'string', minLength: 1 } } },
      body: {
        type: 'object',
        required: ['kind', 'title', 'content'],
        additionalProperties: false,
        properties: {
          kind: { type: 'string', enum: [...DOCUMENT_KINDS] },
          title: { type: 'string', minLength: 1, maxLength: 200 },
          language: { type: 'string', minLength: 2, maxLength: 20 },
          content: { type: 'object', additionalProperties: true },
          content_text: { type: 'string', maxLength: 100000 },
          source: { type: 'string', enum: ['human', 'ai', 'import'] },
        },
      },
    },
  }, async (req, reply) => {
    if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
    try {
      return reply.code(201).send(
        createCreativeDocument(req.params.id, req.authPrincipal.user_id, req.body),
      );
    } catch (error) {
      if (error instanceof Error && error.message === 'PROJECT_FORBIDDEN') return reply.code(403).send({ error: 'Project edit access denied' });
      return reply.code(404).send({ error: 'Project not found' });
    }
  });

  app.get<{ Params: { id: string; documentId: string } }>(
    '/:id/documents/:documentId/versions',
    async (req, reply) => {
      if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
      try {
        return {
          versions: listCreativeDocumentVersions(
            req.params.id,
            req.params.documentId,
            req.authPrincipal.user_id,
          ),
        };
      } catch (error) {
        if (error instanceof Error && error.message === 'PROJECT_FORBIDDEN') return reply.code(403).send({ error: 'Project edit access denied' });
        return reply.code(404).send({ error: 'Document not found' });
      }
    },
  );

  app.post<{ Params: { id: string; documentId: string }; Body: CreateCreativeDocumentVersionRequest }>(
    '/:id/documents/:documentId/versions',
    {
      schema: {
        params: {
          type: 'object',
          required: ['id', 'documentId'],
          properties: {
            id: { type: 'string', minLength: 1 },
            documentId: { type: 'string', minLength: 1 },
          },
        },
        body: {
          type: 'object',
          required: ['content'],
          additionalProperties: false,
          properties: {
            content: { type: 'object', additionalProperties: true },
            content_text: { type: 'string', maxLength: 100000 },
            source: { type: 'string', enum: ['human', 'ai', 'import'] },
            generation_id: { type: 'string', maxLength: 128 },
          },
        },
      },
    },
    async (req, reply) => {
      if (!req.authPrincipal) return reply.code(401).send({ error: 'Authentication required' });
      try {
        return reply.code(201).send(
          createCreativeDocumentVersion(
            req.params.id,
            req.params.documentId,
            req.authPrincipal.user_id,
            req.body,
          ),
        );
      } catch {
        return reply.code(404).send({ error: 'Document not found' });
      }
    },
  );

}
